/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
import { Inject, Injectable } from '@nestjs/common';
import { DataSource, In, type Repository } from 'typeorm';
import { DI } from '@/di-symbols.js';
import { IdService } from '@/core/IdService.js';
import { DriveFileEntityService } from '@/core/entities/DriveFileEntityService.js';
import { ApiError } from '@/server/api/error.js';
import { MiUser } from '@/models/User.js';
import { MiUserProfile } from '@/models/UserProfile.js';
import { MiDriveFile } from '@/models/DriveFile.js';
import { MoonCalendar } from '@/models/moon-archive/MoonCalendar.js';
import { MoonSession } from '@/models/moon-archive/MoonSession.js';
import { MoonCharacter } from '@/models/moon-archive/MoonCharacter.js';
import { MoonCushion, type MoonCushionAccessMode } from '@/models/moon-archive/MoonCushion.js';
import { MoonCushionLink, type MoonCushionTargetType } from '@/models/moon-archive/MoonCushionLink.js';
import type { MiLocalUser } from '@/models/User.js';
import {
	canViewMoonArchiveVisibility,
	resolveEffectiveVisibility,
} from './moon-archive-formatter.js';
import type {
	MoonPackedCoverFile,
	MoonPackedSessionOwner,
} from './MoonArchiveService.js';

export const MOON_CUSHION_LIMITS = {
	maxCushionsPerUser: 500,
	maxCushionsPerTarget: 20,
	maxLinksPerCushion: 20,
	maxMediaFilesPerCushion: 10,
	maxBodyLength: 40000,
	maxTitleLength: 128,
	maxCautionLength: 256,
	maxHintLength: 256,
	maxMaskedPreviewLength: 1000,
	maxPasswordLength: 128,
} as const;

export const MOON_CUSHION_ALLOWED_MEDIA_TYPES = new Set([
	'image/webp',
	'image/png',
	'image/jpeg',
	'image/avif',
	'image/gif',
	'video/mp4',
	'video/webm',
	'video/quicktime',
]);

export type MoonCushionLinkedSession = {
	id: string;
	scenarioTitle: string;
	system: string;
	entryType: 'memo' | 'trpg';
};

export type MoonCushionLinkedCharacter = {
	id: string;
	name: string;
	system: string;
	themeColor: string | null;
	avatarUrl: string | null;
};

export type MoonPackedCushionSummary = {
	id: string;
	userId: string;
	owner: MoonPackedSessionOwner | null;
	accessMode: MoonCushionAccessMode;
	title: string;
	cautionText: string | null;
	passwordHint: string | null;
	hasPassword: boolean;
	maskedPreview: string | null;
	mediaCount: number;
	linkedSessions: MoonCushionLinkedSession[];
	linkedCharacters: MoonCushionLinkedCharacter[];
	createdAt: string;
	updatedAt: string;
};

export type MoonPackedCushionDetail = MoonPackedCushionSummary & {
	unlocked: boolean;
	bodyMarkdown: string | null;
	mediaFileIds: string[];
	mediaFiles: MoonPackedCoverFile[];
};

export type MoonPublicCushionOgpData = {
	id: string;
	accessMode: MoonCushionAccessMode;
	title: string;
	cautionText: string | null;
	maskedPreview: string | null;
	owner: {
		id: string;
		username: string;
		name: string | null;
		avatarUrl: string | null;
	};
	profile: MiUserProfile | null;
};

export async function hashCushionPassword(plain: string): Promise<string> {
	const salt = randomBytes(16);
	const derived = await scryptAsync(plain.trim(), salt, 32) as Buffer;
	return `scrypt:${salt.toString('hex')}:${derived.toString('hex')}`;
}

export async function verifyCushionPassword(plain: string, stored: string | null | undefined): Promise<boolean> {
	if (!stored || !stored.startsWith('scrypt:')) return false;
	const parts = stored.split(':');
	if (parts.length !== 3) return false;
	const [, saltHex, hashHex] = parts;
	try {
		const salt = Buffer.from(saltHex, 'hex');
		const expected = Buffer.from(hashHex, 'hex');
		const actual = await scryptAsync(plain.trim(), salt, expected.length) as Buffer;
		if (actual.length !== expected.length) return false;
		return timingSafeEqual(actual, expected);
	} catch {
		return false;
	}
}

export function buildMaskedPreviewFromBody(body: string): string | null {
	const hasInlineSpoiler = /\|\|[\s\S]+?\|\|/.test(body) || /\$\[blur\s+[^\]]+\]/.test(body);
	if (!hasInlineSpoiler) return null;
	const masked = body
		.replace(/\[media:[a-zA-Z0-9_-]+\]/g, '')
		.replace(/\[video\]\([^)]+\)/g, '')
		.replace(/^\s*https?:\/\/(?:(?:www\.|m\.|sp\.)?(?:youtube\.com|youtu\.be|nicovideo\.jp|nico\.ms))\/\S*\s*$/gim, '')
		.replace(/\|\|([\s\S]+?)\|\|/g, (_m, inner: string) => {
			const cleanLen = Array.from(inner.trim()).length;
			const count = Math.min(Math.max(cleanLen, 3), 24);
			return '○'.repeat(count);
		})
		.replace(/\$\[blur\s+([^\]]+)\]/g, (_m, inner: string) => {
			const cleanLen = Array.from(inner.trim()).length;
			const count = Math.min(Math.max(cleanLen, 3), 24);
			return '○'.repeat(count);
		})
		.replace(/\n{3,}/g, '\n\n')
		.trim()
		.slice(0, MOON_CUSHION_LIMITS.maxMaskedPreviewLength);
	return masked || null;
}

@Injectable()
export class MoonCushionService {
	private cushionRepo: Repository<MoonCushion>;
	private linkRepo: Repository<MoonCushionLink>;
	private sessionRepo: Repository<MoonSession>;
	private calendarRepo: Repository<MoonCalendar>;
	private characterRepo: Repository<MoonCharacter>;

	constructor(
		@Inject(DI.db) private db: DataSource,
		private idService: IdService,
		private driveFileEntityService: DriveFileEntityService,
	) {
		this.cushionRepo = this.db.getRepository(MoonCushion);
		this.linkRepo = this.db.getRepository(MoonCushionLink);
		this.sessionRepo = this.db.getRepository(MoonSession);
		this.calendarRepo = this.db.getRepository(MoonCalendar);
		this.characterRepo = this.db.getRepository(MoonCharacter);
	}

	private fail(code: string, message: string, id: string, httpStatusCode = 400): never {
		throw new ApiError({
			message,
			code,
			id,
			httpStatusCode,
		});
	}

	private packMediaFile(f: MiDriveFile): MoonPackedCoverFile {
		return {
			id: f.id,
			url: this.driveFileEntityService.getPublicUrl(f),
			thumbnailUrl: this.driveFileEntityService.getThumbnailUrl(f),
			name: f.name,
			type: f.type,
			size: f.size,
			blurhash: f.blurhash ?? null,
			isSensitive: f.isSensitive,
		};
	}

	private async assertOwnedMediaFileIds(userId: string, fileIds?: string[]): Promise<string[]> {
		if (!fileIds || fileIds.length === 0) return [];
		const unique = [...new Set(fileIds.filter(Boolean))].slice(0, MOON_CUSHION_LIMITS.maxMediaFilesPerCushion);
		if (unique.length === 0) return [];
		const found = await this.db.getRepository(MiDriveFile).findBy({ id: In(unique), userId });
		const foundMap = new Map(found.map(f => [f.id, f]));
		const result: string[] = [];
		for (const fid of unique) {
			const file = foundMap.get(fid);
			if (!file) {
				this.fail('NO_SUCH_FILE', 'Drive file not found or not owned by user.', '2a494390-70a9-45ad-9e24-2d8a6423a701');
			}
			if (!MOON_CUSHION_ALLOWED_MEDIA_TYPES.has(file.type)) {
				this.fail('UNSUPPORTED_MEDIA_TYPE', 'Only image or video files are allowed.', '2a494390-70a9-45ad-9e24-2d8a6423a702');
			}
			result.push(file.id);
		}
		return result;
	}

	private async validateTargetLinks(
		userId: string,
		sessionIds: string[] | undefined,
		characterIds: string[] | undefined,
		excludeCushionId?: string,
	): Promise<{ sessionIds: string[]; characterIds: string[] }> {
		const uniqSessions = [...new Set((sessionIds ?? []).filter(Boolean))].slice(0, MOON_CUSHION_LIMITS.maxLinksPerCushion);
		const remaining = Math.max(0, MOON_CUSHION_LIMITS.maxLinksPerCushion - uniqSessions.length);
		const uniqChars = [...new Set((characterIds ?? []).filter(Boolean))].slice(0, remaining);

		const [ownedSessions, ownedChars] = await Promise.all([
			uniqSessions.length > 0 ? this.sessionRepo.find({ where: { id: In(uniqSessions), userId }, select: { id: true } }) : Promise.resolve([]),
			uniqChars.length > 0 ? this.characterRepo.find({ where: { id: In(uniqChars), userId }, select: { id: true } }) : Promise.resolve([]),
		]);
		const validSessionIds = ownedSessions.map(s => s.id);
		const validCharIds = ownedChars.map(c => c.id);

		// Enforce max 20 cushions per linked session / character
		for (const sid of validSessionIds) {
			const qb = this.linkRepo.createQueryBuilder('l')
				.where('l."targetType" = :t', { t: 'session' })
				.andWhere('l."targetId" = :id', { id: sid });
			if (excludeCushionId) qb.andWhere('l."cushionId" != :cid', { cid: excludeCushionId });
			const count = await qb.getCount();
			if (count >= MOON_CUSHION_LIMITS.maxCushionsPerTarget) {
				this.fail('TARGET_CUSHION_LIMIT_EXCEEDED', 'A session can have at most 20 linked cushion memos.', '2a494390-70a9-45ad-9e24-2d8a6423a703');
			}
		}

		for (const cid of validCharIds) {
			const qb = this.linkRepo.createQueryBuilder('l')
				.where('l."targetType" = :t', { t: 'character' })
				.andWhere('l."targetId" = :id', { id: cid });
			if (excludeCushionId) qb.andWhere('l."cushionId" != :cid', { cid: excludeCushionId });
			const count = await qb.getCount();
			if (count >= MOON_CUSHION_LIMITS.maxCushionsPerTarget) {
				this.fail('TARGET_CUSHION_LIMIT_EXCEEDED', 'A character can have at most 20 linked cushion memos.', '2a494390-70a9-45ad-9e24-2d8a6423a704');
			}
		}

		return { sessionIds: validSessionIds, characterIds: validCharIds };
	}

	private async packSummaries(
		cushions: MoonCushion[],
		viewer: MiLocalUser | null,
	): Promise<MoonPackedCushionSummary[]> {
		const visible = cushions.filter(c => c.accessMode !== 'private' || viewer?.id === c.userId);
		if (visible.length === 0) return [];

		const cushionIds = visible.map(c => c.id);
		const ownerIds = [...new Set(visible.map(c => c.userId))];

		const [owners, links] = await Promise.all([
			ownerIds.length > 0 ? this.db.getRepository(MiUser).find({
				where: { id: In(ownerIds) },
				select: { id: true, username: true, name: true },
			}) : Promise.resolve([]),
			this.linkRepo.find({ where: { cushionId: In(cushionIds) } }),
		]);

		const sessionIds = [...new Set(links.filter(l => l.targetType === 'session').map(l => l.targetId))];
		const charIds = [...new Set(links.filter(l => l.targetType === 'character').map(l => l.targetId))];

		const [sessions, chars] = await Promise.all([
			sessionIds.length > 0 ? this.sessionRepo.findBy({ id: In(sessionIds) }) : Promise.resolve([]),
			charIds.length > 0 ? this.characterRepo.findBy({ id: In(charIds) }) : Promise.resolve([]),
		]);

		const calIds = [...new Set(sessions.map(s => s.calendarId).filter((x): x is string => x != null))];
		const charThumbIds = [...new Set(chars.map(c => c.iconFileId ?? c.avatarFileId).filter((x): x is string => x != null))];

		const [calendars, thumbFiles] = await Promise.all([
			calIds.length > 0 ? this.calendarRepo.findBy({ id: In(calIds) }) : Promise.resolve([]),
			charThumbIds.length > 0 ? this.db.getRepository(MiDriveFile).findBy({ id: In(charThumbIds) }) : Promise.resolve([]),
		]);

		const ownerMap = new Map<string, MoonPackedSessionOwner>(owners.map(u => [u.id, {
			id: u.id,
			username: u.username,
			name: u.name,
		}]));
		const calMap = new Map(calendars.map(c => [c.id, c]));
		const thumbMap = new Map(thumbFiles.map(f => [
			f.id,
			this.driveFileEntityService.getThumbnailUrl(f) ?? this.driveFileEntityService.getPublicUrl(f),
		]));

		const visibleSessionMap = new Map<string, MoonCushionLinkedSession>();
		for (const s of sessions) {
			const cal = s.calendarId ? calMap.get(s.calendarId) : null;
			const effVis = resolveEffectiveVisibility(s.visibility, cal?.visibility ?? null);
			if (!canViewMoonArchiveVisibility(effVis, s.userId, viewer)) continue;
			visibleSessionMap.set(s.id, {
				id: s.id,
				scenarioTitle: s.scenarioTitle,
				system: s.system,
				entryType: s.entryType ?? 'trpg',
			});
		}

		const visibleCharMap = new Map<string, MoonCushionLinkedCharacter>();
		for (const ch of chars) {
			if (!canViewMoonArchiveVisibility(ch.visibility, ch.userId, viewer)) continue;
			const thumbId = ch.iconFileId ?? ch.avatarFileId;
			visibleCharMap.set(ch.id, {
				id: ch.id,
				name: ch.name,
				system: ch.system,
				themeColor: ch.themeColor,
				avatarUrl: thumbId ? (thumbMap.get(thumbId) ?? null) : null,
			});
		}

		const sessionsByCushion = new Map<string, MoonCushionLinkedSession[]>();
		const charsByCushion = new Map<string, MoonCushionLinkedCharacter[]>();
		for (const l of links) {
			if (l.targetType === 'session') {
				const s = visibleSessionMap.get(l.targetId);
				if (!s) continue;
				const arr = sessionsByCushion.get(l.cushionId) ?? [];
				arr.push(s);
				sessionsByCushion.set(l.cushionId, arr);
			} else if (l.targetType === 'character') {
				const ch = visibleCharMap.get(l.targetId);
				if (!ch) continue;
				const arr = charsByCushion.get(l.cushionId) ?? [];
				arr.push(ch);
				charsByCushion.set(l.cushionId, arr);
			}
		}

		return visible.map(c => ({
			id: c.id,
			userId: c.userId,
			owner: ownerMap.get(c.userId) ?? null,
			accessMode: c.accessMode,
			title: c.title,
			cautionText: c.cautionText,
			passwordHint: c.passwordHint,
			hasPassword: c.accessMode === 'password' && Boolean(c.passwordHash),
			maskedPreview: c.maskedPreview,
			mediaCount: (c.mediaFileIds ?? []).length,
			linkedSessions: sessionsByCushion.get(c.id) ?? [],
			linkedCharacters: charsByCushion.get(c.id) ?? [],
			createdAt: c.createdAt.toISOString(),
			updatedAt: c.updatedAt.toISOString(),
		}));
	}

	public async listCushions(opts: {
		ownerId?: string;
		viewer: MiLocalUser | null;
		targetType?: MoonCushionTargetType;
		targetId?: string;
		accessMode?: MoonCushionAccessMode;
		query?: string;
		limit?: number;
	}): Promise<MoonPackedCushionSummary[]> {
		const limit = Math.min(Math.max(opts.limit ?? 100, 1), 200);
		let filterIds: string[] | null = null;

		if (opts.targetType && opts.targetId) {
			// Verify viewer has permission to view the target session or character BEFORE querying links!
			if (opts.targetType === 'session') {
				const session = await this.sessionRepo.findOneBy({ id: opts.targetId });
				if (!session) return [];
				const cal = session.calendarId ? await this.calendarRepo.findOneBy({ id: session.calendarId }) : null;
				const effVis = resolveEffectiveVisibility(session.visibility, cal?.visibility ?? null);
				if (!canViewMoonArchiveVisibility(effVis, session.userId, opts.viewer)) return [];
			} else if (opts.targetType === 'character') {
				const ch = await this.characterRepo.findOneBy({ id: opts.targetId });
				if (!ch || !canViewMoonArchiveVisibility(ch.visibility, ch.userId, opts.viewer)) return [];
			}

			const links = await this.linkRepo.find({
				where: { targetType: opts.targetType, targetId: opts.targetId },
				order: { createdAt: 'DESC' },
			});
			filterIds = links.map(l => l.cushionId);
			if (filterIds.length === 0) return [];
		}

		const qb = this.cushionRepo.createQueryBuilder('c')
			.orderBy('c."createdAt"', 'DESC')
			.take(limit);

		if (opts.ownerId) {
			qb.andWhere('c."userId" = :ownerId', { ownerId: opts.ownerId });
		}
		if (filterIds) {
			qb.andWhere('c.id IN (:...filterIds)', { filterIds });
		}
		if (!opts.viewer || (opts.ownerId && opts.viewer.id !== opts.ownerId)) {
			qb.andWhere('c."accessMode" != :priv', { priv: 'private' });
		} else if (!opts.ownerId) {
			qb.andWhere('(c."accessMode" != :priv OR c."userId" = :viewerId)', { priv: 'private', viewerId: opts.viewer.id });
		}
		if (opts.accessMode) {
			qb.andWhere('c."accessMode" = :am', { am: opts.accessMode });
		}
		if (opts.query?.trim()) {
			const q = `%${opts.query.trim().toLowerCase().replace(/[\\%_]/g, '\\$&')}%`;
			// Note: NEVER search inside bodyMarkdown for non-owners to prevent blind oracle leaks!
			if (opts.viewer && opts.ownerId && opts.viewer.id === opts.ownerId) {
				qb.andWhere('(LOWER(c.title) LIKE :q OR LOWER(COALESCE(c."cautionText", \'\')) LIKE :q OR LOWER(COALESCE(c."maskedPreview", \'\')) LIKE :q OR LOWER(c."bodyMarkdown") LIKE :q)', { q });
			} else {
				qb.andWhere('(LOWER(c.title) LIKE :q OR LOWER(COALESCE(c."cautionText", \'\')) LIKE :q OR LOWER(COALESCE(c."maskedPreview", \'\')) LIKE :q)', { q });
			}
		}

		const rows = await qb.getMany();
		return await this.packSummaries(rows, opts.viewer);
	}

	public async showCushion(opts: {
		id: string;
		viewer: MiLocalUser | null;
		password?: string;
	}): Promise<MoonPackedCushionDetail> {
		const c = await this.cushionRepo.findOneBy({ id: opts.id });
		if (!c) {
			this.fail('NO_SUCH_CUSHION', 'No such cushion memo.', '2a494390-70a9-45ad-9e24-2d8a6423a710', 404);
		}
		const isOwner = opts.viewer?.id === c.userId;
		if (c.accessMode === 'private' && !isOwner) {
			this.fail('NO_SUCH_CUSHION', 'No such cushion memo.', '2a494390-70a9-45ad-9e24-2d8a6423a710', 404);
		}

		let unlocked = true;
		if (c.accessMode === 'password' && !isOwner) {
			if (opts.password !== undefined && opts.password.length > 0) {
				if (!(await verifyCushionPassword(opts.password, c.passwordHash))) {
					this.fail('WRONG_CUSHION_PASSWORD', 'Incorrect password.', '2a494390-70a9-45ad-9e24-2d8a6423a711', 403);
				}
				unlocked = true;
			} else {
				unlocked = false;
			}
		}

		const summary = (await this.packSummaries([c], opts.viewer))[0];
		if (!unlocked) {
			return {
				...summary,
				unlocked: false,
				bodyMarkdown: null,
				mediaFileIds: [],
				mediaFiles: [],
			};
		}

		const mediaIds = c.mediaFileIds ?? [];
		const driveFiles = mediaIds.length > 0
			? await this.db.getRepository(MiDriveFile).findBy({ id: In(mediaIds) })
			: [];
		const fileMap = new Map(driveFiles.map(f => [f.id, this.packMediaFile(f)]));
		const mediaFiles = mediaIds
			.map(fid => fileMap.get(fid))
			.filter((f): f is MoonPackedCoverFile => f != null);

		return {
			...summary,
			unlocked: true,
			bodyMarkdown: c.bodyMarkdown,
			mediaFileIds: mediaFiles.map(f => f.id),
			mediaFiles,
		};
	}

	public async createCushion(me: MiLocalUser, input: {
		accessMode?: MoonCushionAccessMode;
		title: string;
		cautionText?: string | null;
		password?: string | null;
		passwordHint?: string | null;
		maskedPreview?: string | null;
		bodyMarkdown: string;
		mediaFileIds?: string[];
		sessionIds?: string[];
		characterIds?: string[];
	}): Promise<MoonPackedCushionDetail> {
		const title = input.title.trim().slice(0, MOON_CUSHION_LIMITS.maxTitleLength);
		if (!title) {
			this.fail('INVALID_CUSHION_TITLE', 'Title is required.', '2a494390-70a9-45ad-9e24-2d8a6423a720');
		}
		const bodyMarkdown = (input.bodyMarkdown ?? '').slice(0, MOON_CUSHION_LIMITS.maxBodyLength);
		const accessMode: MoonCushionAccessMode = input.accessMode ?? 'public';

		let passwordHash: string | null = null;
		if (accessMode === 'password') {
			const pw = (input.password ?? '').trim().slice(0, MOON_CUSHION_LIMITS.maxPasswordLength);
			if (!pw) {
				this.fail('CUSHION_PASSWORD_REQUIRED', 'Password is required for password-protected mode.', '2a494390-70a9-45ad-9e24-2d8a6423a721');
			}
			passwordHash = await hashCushionPassword(pw);
		}

		const existingCount = await this.cushionRepo.countBy({ userId: me.id });
		if (existingCount >= MOON_CUSHION_LIMITS.maxCushionsPerUser) {
			this.fail('CUSHION_LIMIT_EXCEEDED', 'Cushion memo limit exceeded.', '2a494390-70a9-45ad-9e24-2d8a6423a722');
		}

		const [mediaFileIds, links] = await Promise.all([
			this.assertOwnedMediaFileIds(me.id, input.mediaFileIds),
			this.validateTargetLinks(me.id, input.sessionIds, input.characterIds),
		]);

		const customMask = input.maskedPreview !== undefined
			? (input.maskedPreview?.trim().slice(0, MOON_CUSHION_LIMITS.maxMaskedPreviewLength) || null)
			: buildMaskedPreviewFromBody(bodyMarkdown);

		const now = new Date();
		const cushionId = this.idService.gen();
		const entity = Object.assign(new MoonCushion(), {
			id: cushionId,
			userId: me.id,
			accessMode,
			title,
			cautionText: input.cautionText?.trim().slice(0, MOON_CUSHION_LIMITS.maxCautionLength) || null,
			passwordHint: accessMode === 'password'
				? (input.passwordHint?.trim().slice(0, MOON_CUSHION_LIMITS.maxHintLength) || null)
				: null,
			passwordHash,
			maskedPreview: customMask,
			bodyMarkdown,
			mediaFileIds,
			createdAt: now,
			updatedAt: now,
		});

		await this.db.transaction(async manager => {
			await manager.insert(MoonCushion, entity);
			const linkRows: MoonCushionLink[] = [
				...links.sessionIds.map(sid => Object.assign(new MoonCushionLink(), {
					cushionId,
					targetType: 'session' as const,
					targetId: sid,
					createdAt: now,
				})),
				...links.characterIds.map(cid => Object.assign(new MoonCushionLink(), {
					cushionId,
					targetType: 'character' as const,
					targetId: cid,
					createdAt: now,
				})),
			];
			if (linkRows.length > 0) {
				await manager.insert(MoonCushionLink, linkRows);
			}
		});

		return await this.showCushion({ id: cushionId, viewer: me });
	}

	public async updateCushion(me: MiLocalUser, input: {
		id: string;
		accessMode?: MoonCushionAccessMode;
		title?: string;
		cautionText?: string | null;
		password?: string | null;
		passwordHint?: string | null;
		maskedPreview?: string | null;
		bodyMarkdown?: string;
		mediaFileIds?: string[];
		sessionIds?: string[];
		characterIds?: string[];
	}): Promise<MoonPackedCushionDetail> {
		const c = await this.cushionRepo.findOneBy({ id: input.id, userId: me.id });
		if (!c) {
			this.fail('NO_SUCH_CUSHION', 'No such cushion memo.', '2a494390-70a9-45ad-9e24-2d8a6423a710', 404);
		}

		if (input.title !== undefined) {
			const title = input.title.trim().slice(0, MOON_CUSHION_LIMITS.maxTitleLength);
			if (!title) this.fail('INVALID_CUSHION_TITLE', 'Title is required.', '2a494390-70a9-45ad-9e24-2d8a6423a720');
			c.title = title;
		}
		if (input.cautionText !== undefined) {
			c.cautionText = input.cautionText?.trim().slice(0, MOON_CUSHION_LIMITS.maxCautionLength) || null;
		}
		if (input.bodyMarkdown !== undefined) {
			c.bodyMarkdown = input.bodyMarkdown.slice(0, MOON_CUSHION_LIMITS.maxBodyLength);
		}
		if (input.maskedPreview !== undefined) {
			c.maskedPreview = input.maskedPreview?.trim().slice(0, MOON_CUSHION_LIMITS.maxMaskedPreviewLength) || null;
		}

		const nextMode = input.accessMode ?? c.accessMode;
		c.accessMode = nextMode;
		if (nextMode === 'password') {
			const pw = (input.password ?? '').trim().slice(0, MOON_CUSHION_LIMITS.maxPasswordLength);
			if (pw) {
				c.passwordHash = await hashCushionPassword(pw);
			} else if (!c.passwordHash) {
				this.fail('CUSHION_PASSWORD_REQUIRED', 'Password is required for password-protected mode.', '2a494390-70a9-45ad-9e24-2d8a6423a721');
			}
			if (input.passwordHint !== undefined) {
				c.passwordHint = input.passwordHint?.trim().slice(0, MOON_CUSHION_LIMITS.maxHintLength) || null;
			}
		} else {
			c.passwordHash = null;
			c.passwordHint = null;
		}

		if (input.mediaFileIds !== undefined) {
			c.mediaFileIds = await this.assertOwnedMediaFileIds(me.id, input.mediaFileIds);
		}

		let nextLinks: { sessionIds: string[]; characterIds: string[] } | null = null;
		if (input.sessionIds !== undefined || input.characterIds !== undefined) {
			const existingLinks = await this.linkRepo.findBy({ cushionId: c.id });
			const currentSessions = existingLinks.filter(l => l.targetType === 'session').map(l => l.targetId);
			const currentChars = existingLinks.filter(l => l.targetType === 'character').map(l => l.targetId);
			nextLinks = await this.validateTargetLinks(
				me.id,
				input.sessionIds !== undefined ? input.sessionIds : currentSessions,
				input.characterIds !== undefined ? input.characterIds : currentChars,
				c.id,
			);
		}

		c.updatedAt = new Date();

		await this.db.transaction(async manager => {
			await manager.save(MoonCushion, c);
			if (nextLinks) {
				await manager.delete(MoonCushionLink, { cushionId: c.id });
				const now = new Date();
				const linkRows: MoonCushionLink[] = [
					...nextLinks.sessionIds.map(sid => Object.assign(new MoonCushionLink(), {
						cushionId: c.id,
						targetType: 'session' as const,
						targetId: sid,
						createdAt: now,
					})),
					...nextLinks.characterIds.map(cid => Object.assign(new MoonCushionLink(), {
						cushionId: c.id,
						targetType: 'character' as const,
						targetId: cid,
						createdAt: now,
					})),
				];
				if (linkRows.length > 0) {
					await manager.insert(MoonCushionLink, linkRows);
				}
			}
		});

		return await this.showCushion({ id: c.id, viewer: me });
	}

	public async deleteCushion(me: MiLocalUser, id: string): Promise<void> {
		const res = await this.cushionRepo.delete({ id, userId: me.id });
		if (!res.affected) {
			this.fail('NO_SUCH_CUSHION', 'No such cushion memo.', '2a494390-70a9-45ad-9e24-2d8a6423a710', 404);
		}
	}

	public async getPublicCushionOgpData(id: string): Promise<MoonPublicCushionOgpData | null> {
		const c = await this.cushionRepo.findOneBy({ id });
		if (!c || c.accessMode === 'private') return null;

		const [owner, profile] = await Promise.all([
			this.db.getRepository(MiUser).findOne({
				where: { id: c.userId },
				select: { id: true, username: true, name: true, avatarId: true },
			}),
			this.db.getRepository(MiUserProfile).findOneBy({ userId: c.userId }),
		]);
		if (!owner) return null;

		let avatarUrl: string | null = null;
		if (owner.avatarId) {
			const av = await this.db.getRepository(MiDriveFile).findOneBy({ id: owner.avatarId });
			if (av) avatarUrl = this.driveFileEntityService.getPublicUrl(av, 'avatar');
		}

		return {
			id: c.id,
			accessMode: c.accessMode,
			title: c.title,
			cautionText: c.cautionText,
			maskedPreview: c.maskedPreview,
			owner: {
				id: owner.id,
				username: owner.username,
				name: owner.name,
				avatarUrl,
			},
			profile,
		};
	}
}
