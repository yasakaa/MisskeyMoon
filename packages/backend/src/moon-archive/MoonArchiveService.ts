/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import * as crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { DI } from '@/di-symbols.js';
import type { Config } from '@/config.js';
import { IdService } from '@/core/IdService.js';
import { NoteCreateService } from '@/core/NoteCreateService.js';
import { ClipService } from '@/core/ClipService.js';
import { DriveFileEntityService } from '@/core/entities/DriveFileEntityService.js';
import { ApiError } from '@/server/api/error.js';
import { MiClip } from '@/models/Clip.js';
import { MiDriveFile } from '@/models/DriveFile.js';
import { MiNote } from '@/models/Note.js';
import { MiUser, type MiLocalUser } from '@/models/User.js';
import { MiUserProfile } from '@/models/UserProfile.js';
import { MoonCalendar, type MoonArchiveVisibility } from '@/models/moon-archive/MoonCalendar.js';
import {
	MoonSession,
	type MoonExternalUrl,
	type MoonLinkedFediUser,
	type MoonSessionEntryType,
	type MoonSessionParticipant,
	type MoonSessionParticipationRole,
	type MoonSessionPlayStyle,
	type MoonSessionStatus,
} from '@/models/moon-archive/MoonSession.js';
import { MoonSessionSchedule } from '@/models/moon-archive/MoonSessionSchedule.js';
import { MoonReportTemplate } from '@/models/moon-archive/MoonReportTemplate.js';
import { MoonTag } from '@/models/moon-archive/MoonTag.js';
import { MoonEntityTag } from '@/models/moon-archive/MoonEntityTag.js';
import {
	MoonCharacter,
	type MoonCharacterAlignment,
	type MoonCharacterArcanaPosition,
	type MoonCharacterGender,
	type MoonCharacterProfileField,
	type MoonCharacterStatus,
} from '@/models/moon-archive/MoonCharacter.js';
import { MoonSessionCharacter } from '@/models/moon-archive/MoonSessionCharacter.js';
import { MoonCushionLink } from '@/models/moon-archive/MoonCushionLink.js';
import {
	canViewMoonArchiveVisibility,
	DEFAULT_MOON_REPORT_TEMPLATE,
	MOON_ARCHIVE_LIMITS,
	renderMoonMemoNoteText,
	renderMoonSessionReportText,
	resolveEffectiveVisibility,
	sanitizeExternalUrls,
	sanitizeHexColor,
	sanitizeLinkedFediUser,
	sanitizeParticipants,
	sanitizeProfileFields,
} from './moon-archive-formatter.js';

export type MoonScheduleInput = {
	id?: string;
	label?: string | null;
	startAt: string;
	endAt?: string | null;
	allDay?: boolean;
	remindMinutesBefore?: number[];
};

export type MoonPackedTag = {
	id: string;
	name: string;
	color: string | null;
	group: string;
	sortOrder: number;
};

export type MoonPackedCalendar = {
	id: string;
	userId: string;
	name: string;
	visibility: MoonArchiveVisibility;
	color: string | null;
	sortOrder: number;
	icalToken?: string;
	createdAt: string;
	updatedAt: string;
};

export type MoonPackedSchedule = {
	id: string;
	label: string | null;
	startAt: string;
	endAt: string | null;
	allDay: boolean;
	remindMinutesBefore: number[];
};

export type MoonPackedCoverFile = {
	id: string;
	url: string;
	thumbnailUrl: string | null;
	name: string;
	type: string;
	size: number;
	blurhash: string | null;
	isSensitive: boolean;
};

export type MoonPackedSessionOwner = {
	id: string;
	username: string;
	name: string | null;
};

export type MoonSessionSortOrder = 'played_desc' | 'played_asc' | 'created_desc' | 'title_asc';

export type MoonPublicSessionOgpData = {
	id: string;
	scenarioTitle: string;
	system: string;
	outcome: string | null;
	quote: string | null;
	comment: string | null;
	coverImageUrl: string | null;
	coverIsSensitive: boolean;
	owner: {
		id: string;
		username: string;
		name: string | null;
		avatarUrl: string | null;
	};
	profile: MiUserProfile | null;
};

export type MoonSessionCharacterInput = {
	characterId: string;
	roleLabel?: string | null;
};

export type MoonPackedSessionCharacterLink = {
	characterId: string;
	name: string;
	ruby: string | null;
	system: string;
	status: MoonCharacterStatus;
	themeColor: string | null;
	avatarUrl: string | null;
	roleLabel: string | null;
};

export type MoonCharacterSortOrder =
	| 'created_desc'
	| 'updated_desc'
	| 'name_asc'
	| 'age_asc'
	| 'age_desc'
	| 'height_asc'
	| 'height_desc'
	| 'weight_asc'
	| 'weight_desc'
	| 'birthday_asc'
	| 'birthday_desc';

export type MoonPackedClipSummary = {
	id: string;
	name: string;
	isPublic: boolean;
	description: string | null;
};

export type MoonPackedCharacter = {
	id: string;
	userId: string;
	owner: MoonPackedSessionOwner | null;
	visibility: MoonArchiveVisibility;
	name: string;
	ruby: string | null;
	system: string;
	status: MoonCharacterStatus;
	gender: MoonCharacterGender;
	themeColor: string | null;
	summary: string | null;
	alignment: MoonCharacterAlignment;
	arcana: string;
	arcanaPosition: MoonCharacterArcanaPosition;
	age: number | null;
	heightCm: number | null;
	weightKg: number | null;
	birthdayYear: number | null;
	birthdayMonth: number | null;
	birthdayDay: number | null;
	showBirthdayOnCalendar: boolean;
	notifyBirthday: boolean;
	profileFields: MoonCharacterProfileField[];
	bioMarkdown: string | null;
	spoilerNotice: string | null;
	spoilerBody: string | null;
	externalUrls: MoonExternalUrl[];
	avatarFileId: string | null;
	avatarFile: MoonPackedCoverFile | null;
	iconFileId: string | null;
	iconFile: MoonPackedCoverFile | null;
	profileFileIds: string[];
	profileFiles: MoonPackedCoverFile[];
	backgroundFileId: string | null;
	backgroundFile: MoonPackedCoverFile | null;
	detailFileIds: string[];
	detailFiles: MoonPackedCoverFile[];
	clipIds: string[];
	clips: MoonPackedClipSummary[];
	memo: string | null;
	tags: MoonPackedTag[];
	sessionCount: number;
	createdAt: string;
	updatedAt: string;
};

export type MoonPackedCharacterDetail = MoonPackedCharacter & {
	sessions: MoonPackedSession[];
};

export type MoonPublicCharacterOgpData = {
	id: string;
	name: string;
	ruby: string | null;
	system: string;
	summary: string | null;
	imageUrl: string | null;
	imageIsSensitive: boolean;
	owner: {
		id: string;
		username: string;
		name: string | null;
		avatarUrl: string | null;
	};
	profile: MiUserProfile | null;
};

export type MoonPackedSession = {
	id: string;
	userId: string;
	owner: MoonPackedSessionOwner | null;
	calendarId: string | null;
	calendarVisibility: MoonArchiveVisibility | null;
	entryType: MoonSessionEntryType;
	visibility: MoonArchiveVisibility;
	effectiveVisibility: MoonArchiveVisibility;
	status: MoonSessionStatus;
	location: string | null;
	isRecurring: boolean;
	system: string;
	playStyle: MoonSessionPlayStyle;
	participationRole: MoonSessionParticipationRole;
	playedAt: string | null;
	playedEndAt: string | null;
	scenarioTitle: string;
	kp: string | null;
	kpUser: MoonLinkedFediUser | null;
	skp: string | null;
	skpUser: MoonLinkedFediUser | null;
	participants: MoonSessionParticipant[];
	characters: MoonPackedSessionCharacterLink[];
	outcome: string | null;
	quote: string | null;
	comment: string | null;
	spoilerComment: string | null;
	memo: string | null;
	externalUrls: MoonExternalUrl[];
	accentColor: string | null;
	coverFileId: string | null;
	coverFile: MoonPackedCoverFile | null;
	detailFileIds: string[];
	detailFiles: MoonPackedCoverFile[];
	noteId: string | null;
	clipId: string | null;
	clip: MoonPackedClipSummary | null;
	tags: MoonPackedTag[];
	schedules: MoonPackedSchedule[];
	createdAt: string;
	updatedAt: string;
};

export type MoonPackedTemplate = {
	id: string;
	name: string;
	defaultSystem: string;
	formatTemplate: string;
	defaultRoles: string[];
	defaultVisibility: MoonArchiveVisibility;
	defaultClipId: string | null;
	isDefault: boolean;
	createdAt: string;
	updatedAt: string;
};

@Injectable()
export class MoonArchiveService {
	constructor(
		@Inject(DI.config) private config: Config,
		@Inject(DI.db) private db: DataSource,
		private idService: IdService,
		private noteCreateService: NoteCreateService,
		private clipService: ClipService,
		private driveFileEntityService: DriveFileEntityService,
	) {}

	private get calendarRepo() { return this.db.getRepository(MoonCalendar); }
	private get sessionRepo() { return this.db.getRepository(MoonSession); }
	private get scheduleRepo() { return this.db.getRepository(MoonSessionSchedule); }
	private get templateRepo() { return this.db.getRepository(MoonReportTemplate); }
	private get tagRepo() { return this.db.getRepository(MoonTag); }
	private get entityTagRepo() { return this.db.getRepository(MoonEntityTag); }
	private get characterRepo() { return this.db.getRepository(MoonCharacter); }
	private get sessionCharacterRepo() { return this.db.getRepository(MoonSessionCharacter); }

	private fail(code: string, message: string, id: string): never {
		throw new ApiError({ code, message, id });
	}

	private packTag(tag: MoonTag): MoonPackedTag {
		return {
			id: tag.id,
			name: tag.name,
			color: tag.color,
			group: tag.group,
			sortOrder: tag.sortOrder,
		};
	}

	private packCalendar(cal: MoonCalendar, includeSecret: boolean): MoonPackedCalendar {
		return {
			id: cal.id,
			userId: cal.userId,
			name: cal.name,
			visibility: cal.visibility,
			color: cal.color,
			sortOrder: cal.sortOrder,
			...(includeSecret ? { icalToken: cal.icalToken } : {}),
			createdAt: cal.createdAt.toISOString(),
			updatedAt: cal.updatedAt.toISOString(),
		};
	}

	private packTemplate(tpl: MoonReportTemplate): MoonPackedTemplate {
		return {
			id: tpl.id,
			name: tpl.name,
			defaultSystem: tpl.defaultSystem,
			formatTemplate: tpl.formatTemplate,
			defaultRoles: tpl.defaultRoles ?? [],
			defaultVisibility: tpl.defaultVisibility,
			defaultClipId: tpl.defaultClipId,
			isDefault: Boolean(tpl.isDefault),
			createdAt: tpl.createdAt.toISOString(),
			updatedAt: tpl.updatedAt.toISOString(),
		};
	}

	private async assertOwnedClip(userId: string, clipId: string | null | undefined): Promise<string | null> {
		if (!clipId) return null;
		const exists = await this.db.getRepository(MiClip).existsBy({ id: clipId, userId });
		if (!exists) this.fail('NO_SUCH_CLIP', 'No such clip.', '6027b10d-57ef-4f08-9e3c-129f6197b801');
		return clipId;
	}

	private async assertOwnedClipIds(userId: string, clipIds: string[] | undefined, maxCount = 5): Promise<string[]> {
		if (!clipIds || clipIds.length === 0) return [];
		const unique = [...new Set(clipIds.filter(Boolean))].slice(0, maxCount);
		if (unique.length === 0) return [];
		const found = await this.db.getRepository(MiClip).find({
			where: { id: In(unique), userId },
			select: { id: true },
		});
		const foundSet = new Set(found.map(c => c.id));
		return unique.filter(id => foundSet.has(id));
	}

	private async assertOwnedDriveFile(userId: string, fileId: string | null | undefined): Promise<string | null> {
		if (!fileId) return null;
		const file = await this.db.getRepository(MiDriveFile).findOneBy({ id: fileId, userId });
		if (!file) this.fail('NO_SUCH_FILE', 'No such file.', '2d9b8421-c22b-499d-b474-d0cb1b2c7c02');
		if (!MOON_ARCHIVE_LIMITS.allowedImageTypes.includes(file.type)) {
			this.fail('UNSUPPORTED_MEDIA_TYPE', 'Only static image files (WebP/PNG/JPEG/AVIF) are allowed; video/audio are not supported.', '7f1a46b2-f0be-47e3-a888-8b2f35a92a20');
		}
		return fileId;
	}

	private async assertOwnedDriveFileIds(userId: string, fileIds: string[] | undefined, maxCount: number): Promise<string[]> {
		if (!fileIds || fileIds.length === 0) return [];
		const unique = [...new Set(fileIds.filter(Boolean))].slice(0, maxCount);
		const verified: string[] = [];
		for (const fid of unique) {
			const checked = await this.assertOwnedDriveFile(userId, fid);
			if (checked) verified.push(checked);
		}
		return verified;
	}

	private async assertOwnedCharacterLinks(userId: string, links: MoonSessionCharacterInput[] | undefined): Promise<{ characterId: string; roleLabel: string | null }[]> {
		if (!links || links.length === 0) return [];
		const seen = new Set<string>();
		const deduped: { characterId: string; roleLabel: string | null }[] = [];
		for (const item of links) {
			if (!item.characterId || seen.has(item.characterId)) continue;
			seen.add(item.characterId);
			deduped.push({
				characterId: item.characterId,
				roleLabel: item.roleLabel?.trim().slice(0, 64) || null,
			});
			if (deduped.length >= MOON_ARCHIVE_LIMITS.maxCharactersPerSession) break;
		}
		if (deduped.length === 0) return [];
		const owned = await this.characterRepo.findBy({ id: In(deduped.map(d => d.characterId)), userId });
		if (owned.length !== deduped.length) {
			this.fail('NO_SUCH_CHARACTER', 'One or more characters do not exist.', '65d2f1dc-b07d-4e92-8872-0c54d4029a31');
		}
		return deduped;
	}

	private async assertOwnedCalendar(userId: string, calendarId: string | null | undefined): Promise<MoonCalendar | null> {
		if (!calendarId) return null;
		const cal = await this.calendarRepo.findOneBy({ id: calendarId, userId });
		if (!cal) this.fail('NO_SUCH_CALENDAR', 'No such calendar.', 'f47b78c4-9ad2-4031-a7da-01a28dc64d03');
		return cal;
	}

	private async assertNoteExists(noteId: string | null | undefined): Promise<string | null> {
		if (!noteId) return null;
		const exists = await this.db.getRepository(MiNote).existsBy({ id: noteId });
		if (!exists) this.fail('NO_SUCH_NOTE', 'No such note.', '4a259a24-7b16-4e11-a210-1bb821d8b504');
		return noteId;
	}

	private async assertOwnedTagIds(userId: string, tagIds: string[] | undefined): Promise<string[]> {
		if (!tagIds || tagIds.length === 0) return [];
		const uniqueIds = [...new Set(tagIds)].slice(0, MOON_ARCHIVE_LIMITS.maxTagsPerEntity);
		const owned = await this.tagRepo.findBy({ id: In(uniqueIds), userId });
		if (owned.length !== uniqueIds.length) {
			this.fail('NO_SUCH_TAG', 'One or more tags do not exist.', '9f2bc1b2-3608-4f86-9ec8-e9d7392e9d05');
		}
		return uniqueIds;
	}

	private parseOptionalDate(raw: string | null | undefined): Date | null {
		if (!raw) return null;
		const parsed = new Date(raw);
		if (Number.isNaN(parsed.getTime())) {
			this.fail('INVALID_DATE', 'Invalid date value.', 'b0c12d68-4f6b-4d40-9e3d-749be7fa1101');
		}
		return parsed;
	}

	private parseSchedules(
		inputs: MoonScheduleInput[] | undefined,
		userId: string,
		sessionId: string,
		existingMap?: Map<string, MoonSessionSchedule>,
	): MoonSessionSchedule[] {
		if (!inputs || inputs.length === 0) return [];
		const nowMs = Date.now();
		const rows: MoonSessionSchedule[] = [];
		const usedExistingIds = new Set<string>();
		for (const item of inputs.slice(0, MOON_ARCHIVE_LIMITS.maxSchedulesPerSession)) {
			const startAt = new Date(item.startAt);
			if (Number.isNaN(startAt.getTime())) {
				this.fail('INVALID_SCHEDULE_DATE', 'Invalid schedule start date.', '41a5f421-c9e8-42c2-9d7d-d496747d3b06');
			}
			let endAt: Date | null = null;
			if (item.endAt) {
				endAt = new Date(item.endAt);
				if (Number.isNaN(endAt.getTime()) || endAt.getTime() < startAt.getTime()) {
					this.fail('INVALID_SCHEDULE_DATE', 'Schedule end date must be after start date.', '62bf8f6a-a7a6-47e7-a74d-2f7ef5603e07');
				}
			}
			const allDay = Boolean(item.allDay);
			const offsets = [...new Set((item.remindMinutesBefore ?? [])
				.filter(n => Number.isInteger(n) && n >= 0 && n <= 60 * 24 * 14))]
				.slice(0, 8);
			// 作成・更新時点で既に通知時刻を過ぎているオフセットは再送防止のため送信済み扱いとする
			const alreadyPassedOffsets = offsets.filter(mins => (startAt.getTime() - mins * 60 * 1000) <= nowMs);

			const existing = item.id && !usedExistingIds.has(item.id) ? existingMap?.get(item.id) : undefined;
			let id: string;
			let remindedOffsets: number[];
			if (existing) {
				usedExistingIds.add(existing.id);
				id = existing.id;
				const timingUnchanged =
					existing.startAt.getTime() === startAt.getTime()
					&& (existing.endAt?.getTime() ?? null) === (endAt?.getTime() ?? null)
					&& existing.allDay === allDay;
				remindedOffsets = timingUnchanged
					? [...new Set([...(existing.remindedOffsets ?? []).filter(o => offsets.includes(o)), ...alreadyPassedOffsets])]
					: alreadyPassedOffsets;
			} else {
				id = this.idService.gen();
				remindedOffsets = alreadyPassedOffsets;
			}

			rows.push(Object.assign(new MoonSessionSchedule(), {
				id,
				sessionId,
				userId,
				label: item.label?.trim().slice(0, 128) || null,
				startAt,
				endAt,
				allDay,
				remindMinutesBefore: offsets,
				remindedOffsets,
			}));
		}
		return rows;
	}

	// ---- Tags ----

	public async listTags(ownerId: string, viewer: MiUser | null | undefined): Promise<MoonPackedTag[]> {
		const isOwner = viewer?.id === ownerId;
		if (isOwner) {
			const tags = await this.tagRepo.find({
				where: { userId: ownerId },
				order: { sortOrder: 'ASC', name: 'ASC' },
			});
			return tags.map(t => this.packTag(t));
		}
		const isLocalViewer = viewer != null && viewer.host == null;
		const allowedVis: MoonArchiveVisibility[] = isLocalViewer ? ['public', 'local'] : ['public'];
		// 本人以外には、閲覧可能な卓（非公開カレンダー配下を除く）またはキャラに紐づくタグのみ公開する
		const tags = await this.tagRepo.createQueryBuilder('t')
			.where('t."userId" = :ownerId', { ownerId })
			.andWhere(`(
				EXISTS (
					SELECT 1 FROM "moon_entity_tag" et
					INNER JOIN "moon_session" s ON s.id = et."entityId"
					LEFT JOIN "moon_calendar" cal ON cal.id = s."calendarId"
					WHERE et."tagId" = t.id
						AND et."entityType" = 'session'
						AND s.visibility IN (:...allowedVis)
						AND (cal.id IS NULL OR cal.visibility IN (:...allowedVis))
				)
				OR EXISTS (
					SELECT 1 FROM "moon_entity_tag" et
					INNER JOIN "moon_character" c ON c.id = et."entityId"
					WHERE et."tagId" = t.id
						AND et."entityType" = 'character'
						AND c.visibility IN (:...allowedVis)
				)
			)`, { allowedVis })
			.orderBy('t."sortOrder"', 'ASC')
			.addOrderBy('t.name', 'ASC')
			.getMany();
		return tags.map(t => this.packTag(t));
	}

	public async createTag(me: MiLocalUser, input: { name: string; color?: string | null; group?: string; sortOrder?: number }): Promise<MoonPackedTag> {
		const name = input.name.trim().slice(0, 64);
		if (!name) this.fail('INVALID_TAG_NAME', 'Tag name must not be empty.', '0a2f4d11-1187-43bc-b458-2e973fa31008');

		const count = await this.tagRepo.countBy({ userId: me.id });
		if (count >= MOON_ARCHIVE_LIMITS.maxTagsPerUser) {
			this.fail('TAG_LIMIT_EXCEEDED', 'Tag limit exceeded.', '4734d921-bf71-4090-a910-63f698207109');
		}
		const duplicate = await this.tagRepo.existsBy({ userId: me.id, name });
		if (duplicate) {
			this.fail('DUPLICATE_TAG', 'A tag with the same name already exists.', '0fd0deaa-3043-4323-9aa7-686aa4687d10');
		}

		const tag = Object.assign(new MoonTag(), {
			id: this.idService.gen(),
			userId: me.id,
			name,
			color: input.color?.trim().slice(0, 32) || null,
			group: input.group?.trim().slice(0, 32) || 'custom',
			sortOrder: input.sortOrder ?? 0,
			createdAt: new Date(),
		});
		await this.tagRepo.insert(tag);
		return this.packTag(tag);
	}

	public async updateTag(me: MiLocalUser, input: { id: string; name?: string; color?: string | null; group?: string; sortOrder?: number }): Promise<MoonPackedTag> {
		const tag = await this.tagRepo.findOneBy({ id: input.id, userId: me.id });
		if (!tag) this.fail('NO_SUCH_TAG', 'No such tag.', '9f2bc1b2-3608-4f86-9ec8-e9d7392e9d05');

		if (input.name !== undefined) {
			const name = input.name.trim().slice(0, 64);
			if (!name) this.fail('INVALID_TAG_NAME', 'Tag name must not be empty.', '0a2f4d11-1187-43bc-b458-2e973fa31008');
			if (name !== tag.name && await this.tagRepo.existsBy({ userId: me.id, name })) {
				this.fail('DUPLICATE_TAG', 'A tag with the same name already exists.', '0fd0deaa-3043-4323-9aa7-686aa4687d10');
			}
			tag.name = name;
		}
		if (input.color !== undefined) tag.color = input.color?.trim().slice(0, 32) || null;
		if (input.group !== undefined) tag.group = input.group.trim().slice(0, 32) || 'custom';
		if (input.sortOrder !== undefined) tag.sortOrder = input.sortOrder;

		await this.tagRepo.save(tag);
		return this.packTag(tag);
	}

	public async deleteTag(me: MiLocalUser, tagId: string): Promise<void> {
		const res = await this.tagRepo.delete({ id: tagId, userId: me.id });
		if (!res.affected) this.fail('NO_SUCH_TAG', 'No such tag.', '9f2bc1b2-3608-4f86-9ec8-e9d7392e9d05');
	}

	// ---- Calendars (max 2 per user) ----

	public async listCalendars(ownerId: string, viewer: MiUser | null | undefined): Promise<MoonPackedCalendar[]> {
		const calendars = await this.calendarRepo.find({
			where: { userId: ownerId },
			order: { sortOrder: 'ASC', createdAt: 'ASC' },
		});
		const isOwner = viewer?.id === ownerId;
		return calendars
			.filter(cal => canViewMoonArchiveVisibility(cal.visibility, ownerId, viewer))
			.map(cal => this.packCalendar(cal, isOwner));
	}

	public async createCalendar(me: MiLocalUser, input: { name: string; visibility?: MoonArchiveVisibility; color?: string | null; sortOrder?: number }): Promise<MoonPackedCalendar> {
		const name = input.name.trim().slice(0, 128);
		if (!name) this.fail('INVALID_CALENDAR_NAME', 'Calendar name must not be empty.', '9d57141f-8cb0-4f80-a7d5-c56d9c755911');

		const count = await this.calendarRepo.countBy({ userId: me.id });
		if (count >= MOON_ARCHIVE_LIMITS.maxCalendarsPerUser) {
			this.fail('CALENDAR_LIMIT_EXCEEDED', 'You can create up to 2 calendars.', 'c209f96e-e606-4475-97a3-214f56b43d12');
		}

		const now = new Date();
		const cal = Object.assign(new MoonCalendar(), {
			id: this.idService.gen(),
			userId: me.id,
			name,
			visibility: input.visibility ?? 'local',
			color: input.color?.trim().slice(0, 32) || null,
			icalToken: crypto.randomBytes(24).toString('hex'),
			sortOrder: input.sortOrder ?? count,
			createdAt: now,
			updatedAt: now,
		});
		await this.calendarRepo.insert(cal);
		return this.packCalendar(cal, true);
	}

	public async updateCalendar(me: MiLocalUser, input: { id: string; name?: string; visibility?: MoonArchiveVisibility; color?: string | null; regenerateToken?: boolean }): Promise<MoonPackedCalendar> {
		const cal = await this.calendarRepo.findOneBy({ id: input.id, userId: me.id });
		if (!cal) this.fail('NO_SUCH_CALENDAR', 'No such calendar.', 'f47b78c4-9ad2-4031-a7da-01a28dc64d03');

		if (input.name !== undefined) {
			const name = input.name.trim().slice(0, 128);
			if (!name) this.fail('INVALID_CALENDAR_NAME', 'Calendar name must not be empty.', '9d57141f-8cb0-4f80-a7d5-c56d9c755911');
			cal.name = name;
		}
		if (input.visibility !== undefined) cal.visibility = input.visibility;
		if (input.color !== undefined) cal.color = input.color?.trim().slice(0, 32) || null;
		if (input.regenerateToken) cal.icalToken = crypto.randomBytes(24).toString('hex');
		cal.updatedAt = new Date();

		await this.db.transaction(async manager => {
			await manager.save(MoonCalendar, cal);
			if (cal.visibility === 'private') {
				await manager.createQueryBuilder()
					.update(MoonSession)
					.set({ visibility: 'private' })
					.where('"userId" = :userId AND "calendarId" = :calId AND visibility != :priv', {
						userId: me.id,
						calId: cal.id,
						priv: 'private',
					})
					.execute();
			} else if (cal.visibility === 'local') {
				await manager.createQueryBuilder()
					.update(MoonSession)
					.set({ visibility: 'local' })
					.where('"userId" = :userId AND "calendarId" = :calId AND visibility = :pub', {
						userId: me.id,
						calId: cal.id,
						pub: 'public',
					})
					.execute();
			}
		});
		return this.packCalendar(cal, true);
	}

	public async deleteCalendar(me: MiLocalUser, calendarId: string): Promise<void> {
		const res = await this.calendarRepo.delete({ id: calendarId, userId: me.id });
		if (!res.affected) this.fail('NO_SUCH_CALENDAR', 'No such calendar.', 'f47b78c4-9ad2-4031-a7da-01a28dc64d03');
	}

	// ---- Templates ----

	public async listTemplates(me: MiLocalUser): Promise<MoonPackedTemplate[]> {
		const templates = await this.templateRepo.find({
			where: { userId: me.id },
			order: { isDefault: 'DESC', updatedAt: 'DESC' },
		});
		return templates.map(t => this.packTemplate(t));
	}

	public async createTemplate(me: MiLocalUser, input: {
		name: string;
		defaultSystem?: string;
		formatTemplate?: string;
		defaultRoles?: string[];
		defaultVisibility?: MoonArchiveVisibility;
		defaultClipId?: string | null;
		isDefault?: boolean;
	}): Promise<MoonPackedTemplate> {
		const name = input.name.trim().slice(0, 128);
		if (!name) this.fail('INVALID_TEMPLATE_NAME', 'Template name must not be empty.', 'b2304ef0-0b44-4d04-8b10-578fa6981313');

		const count = await this.templateRepo.countBy({ userId: me.id });
		if (count >= MOON_ARCHIVE_LIMITS.maxTemplatesPerUser) {
			this.fail('TEMPLATE_LIMIT_EXCEEDED', `You can create up to ${MOON_ARCHIVE_LIMITS.maxTemplatesPerUser} templates.`, '4fc3971b-d1f7-4fd3-b83c-96f9d261a214');
		}
		const clipId = await this.assertOwnedClip(me.id, input.defaultClipId);
		const now = new Date();
		const makeDefault = Boolean(input.isDefault);
		const tpl = Object.assign(new MoonReportTemplate(), {
			id: this.idService.gen(),
			userId: me.id,
			name,
			defaultSystem: (input.defaultSystem ?? '').trim().slice(0, 128),
			formatTemplate: (input.formatTemplate ?? DEFAULT_MOON_REPORT_TEMPLATE).slice(0, 8000),
			defaultRoles: (input.defaultRoles ?? []).slice(0, 32).map(r => r.trim().slice(0, 64)).filter(Boolean),
			defaultVisibility: input.defaultVisibility ?? 'public',
			defaultClipId: clipId,
			isDefault: makeDefault,
			createdAt: now,
			updatedAt: now,
		});
		if (makeDefault) {
			await this.db.transaction(async manager => {
				await manager.update(MoonReportTemplate, { userId: me.id }, { isDefault: false });
				await manager.insert(MoonReportTemplate, tpl);
			});
		} else {
			await this.templateRepo.insert(tpl);
		}
		return this.packTemplate(tpl);
	}

	public async updateTemplate(me: MiLocalUser, input: {
		id: string;
		name?: string;
		defaultSystem?: string;
		formatTemplate?: string;
		defaultRoles?: string[];
		defaultVisibility?: MoonArchiveVisibility;
		defaultClipId?: string | null;
		isDefault?: boolean;
	}): Promise<MoonPackedTemplate> {
		const tpl = await this.templateRepo.findOneBy({ id: input.id, userId: me.id });
		if (!tpl) this.fail('NO_SUCH_TEMPLATE', 'No such template.', '73ab8071-14ea-437a-b071-c4e4376bb715');

		if (input.name !== undefined) {
			const name = input.name.trim().slice(0, 128);
			if (!name) this.fail('INVALID_TEMPLATE_NAME', 'Template name must not be empty.', 'b2304ef0-0b44-4d04-8b10-578fa6981313');
			tpl.name = name;
		}
		if (input.defaultSystem !== undefined) tpl.defaultSystem = input.defaultSystem.trim().slice(0, 128);
		if (input.formatTemplate !== undefined) tpl.formatTemplate = input.formatTemplate.slice(0, 8000);
		if (input.defaultRoles !== undefined) {
			tpl.defaultRoles = input.defaultRoles.slice(0, 32).map(r => r.trim().slice(0, 64)).filter(Boolean);
		}
		if (input.defaultVisibility !== undefined) tpl.defaultVisibility = input.defaultVisibility;
		if (input.defaultClipId !== undefined) tpl.defaultClipId = await this.assertOwnedClip(me.id, input.defaultClipId);
		if (input.isDefault !== undefined) tpl.isDefault = input.isDefault;
		tpl.updatedAt = new Date();

		if (input.isDefault === true) {
			await this.db.transaction(async manager => {
				await manager.update(MoonReportTemplate, { userId: me.id }, { isDefault: false });
				await manager.save(MoonReportTemplate, tpl);
			});
		} else {
			await this.templateRepo.save(tpl);
		}
		return this.packTemplate(tpl);
	}

	public async deleteTemplate(me: MiLocalUser, templateId: string): Promise<void> {
		const res = await this.templateRepo.delete({ id: templateId, userId: me.id });
		if (!res.affected) this.fail('NO_SUCH_TEMPLATE', 'No such template.', '73ab8071-14ea-437a-b071-c4e4376bb715');
	}

	// ---- Sessions ----

	private packCoverFile(file: MiDriveFile): MoonPackedCoverFile {
		return {
			id: file.id,
			url: this.driveFileEntityService.getPublicUrl(file),
			thumbnailUrl: this.driveFileEntityService.getThumbnailUrl(file),
			name: file.name,
			type: file.type,
			size: file.size,
			blurhash: file.blurhash,
			isSensitive: file.isSensitive,
		};
	}

	private async packSessions(sessions: MoonSession[], viewer: MiUser | null | undefined): Promise<MoonPackedSession[]> {
		if (sessions.length === 0) return [];
		const sessionIds = sessions.map(s => s.id);
		const calendarIds = [...new Set(sessions.map(s => s.calendarId).filter((x): x is string => x != null))];
		const sessionFileIds = new Set<string>();
		for (const s of sessions) {
			if (s.coverFileId) sessionFileIds.add(s.coverFileId);
			for (const fid of s.detailFileIds ?? []) {
				if (fid) sessionFileIds.add(fid);
			}
		}
		const ownerIds = [...new Set(sessions.map(s => s.userId))];

		const [calendars, schedules, entityTags, sessionCharRows, owners] = await Promise.all([
			calendarIds.length > 0 ? this.calendarRepo.findBy({ id: In(calendarIds) }) : Promise.resolve([]),
			this.scheduleRepo.find({ where: { sessionId: In(sessionIds) }, order: { startAt: 'ASC' } }),
			this.entityTagRepo.find({ where: { entityType: 'session', entityId: In(sessionIds) } }),
			this.sessionCharacterRepo.find({ where: { sessionId: In(sessionIds) } }),
			ownerIds.length > 0 ? this.db.getRepository(MiUser).find({
				where: { id: In(ownerIds) },
				select: { id: true, username: true, name: true },
			}) : Promise.resolve([]),
		]);

		const linkedCharIds = [...new Set(sessionCharRows.map(r => r.characterId))];
		const linkedChars = linkedCharIds.length > 0
			? await this.characterRepo.findBy({ id: In(linkedCharIds) })
			: [];
		for (const ch of linkedChars) {
			const thumbId = ch.iconFileId ?? ch.avatarFileId;
			if (thumbId) sessionFileIds.add(thumbId);
		}

		const allFileIds = [...sessionFileIds];
		const tagIds = [...new Set(entityTags.map(et => et.tagId))];
		const sessionClipIds = [...new Set(sessions.map(s => s.clipId).filter((x): x is string => x != null))];
		const [driveFiles, tags, sessionClips] = await Promise.all([
			allFileIds.length > 0 ? this.db.getRepository(MiDriveFile).findBy({ id: In(allFileIds) }) : Promise.resolve([]),
			tagIds.length > 0 ? this.tagRepo.findBy({ id: In(tagIds) }) : Promise.resolve([]),
			sessionClipIds.length > 0 ? this.db.getRepository(MiClip).findBy({ id: In(sessionClipIds) }) : Promise.resolve([]),
		]);

		const calendarMap = new Map(calendars.map(c => [c.id, c]));
		const fileMap = new Map(driveFiles.map(f => [f.id, this.packCoverFile(f)]));
		const clipMap = new Map<string, MoonPackedClipSummary>(sessionClips.map(cl => [cl.id, {
			id: cl.id,
			name: cl.name,
			isPublic: cl.isPublic,
			description: cl.description,
		}]));
		const charMap = new Map(linkedChars.map(c => [c.id, c]));
		const ownerMap = new Map<string, MoonPackedSessionOwner>(owners.map(u => [u.id, {
			id: u.id,
			username: u.username,
			name: u.name,
		}]));
		const tagMap = new Map(tags.map(t => [t.id, this.packTag(t)]));
		const schedulesBySession = new Map<string, MoonPackedSchedule[]>();
		for (const sc of schedules) {
			const list = schedulesBySession.get(sc.sessionId) ?? [];
			list.push({
				id: sc.id,
				label: sc.label,
				startAt: sc.startAt.toISOString(),
				endAt: sc.endAt ? sc.endAt.toISOString() : null,
				allDay: sc.allDay,
				remindMinutesBefore: sc.remindMinutesBefore ?? [],
			});
			schedulesBySession.set(sc.sessionId, list);
		}
		const tagsBySession = new Map<string, MoonPackedTag[]>();
		for (const et of entityTags) {
			const packed = tagMap.get(et.tagId);
			if (!packed) continue;
			const list = tagsBySession.get(et.entityId) ?? [];
			list.push(packed);
			tagsBySession.set(et.entityId, list);
		}
		const charsBySession = new Map<string, MoonPackedSessionCharacterLink[]>();
		for (const row of sessionCharRows) {
			const ch = charMap.get(row.characterId);
			if (!ch || !canViewMoonArchiveVisibility(ch.visibility, ch.userId, viewer)) continue;
			const thumbId = ch.iconFileId ?? ch.avatarFileId;
			const avatarPacked = thumbId ? fileMap.get(thumbId) : null;
			const list = charsBySession.get(row.sessionId) ?? [];
			list.push({
				characterId: ch.id,
				name: ch.name,
				ruby: ch.ruby,
				system: ch.system,
				status: ch.status,
				themeColor: ch.themeColor,
				avatarUrl: avatarPacked?.thumbnailUrl ?? avatarPacked?.url ?? null,
				roleLabel: row.roleLabel,
			});
			charsBySession.set(row.sessionId, list);
		}

		const packed: MoonPackedSession[] = [];
		for (const s of sessions) {
			const cal = s.calendarId ? calendarMap.get(s.calendarId) : null;
			const effectiveVisibility = resolveEffectiveVisibility(s.visibility, cal?.visibility ?? null);
			if (!canViewMoonArchiveVisibility(effectiveVisibility, s.userId, viewer)) continue;
			const isOwner = viewer?.id === s.userId;
			const detailIds = s.detailFileIds ?? [];
			const detailFiles = detailIds
				.map(fid => fileMap.get(fid))
				.filter((f): f is MoonPackedCoverFile => f != null);
			packed.push({
				id: s.id,
				userId: s.userId,
				owner: ownerMap.get(s.userId) ?? null,
				calendarId: s.calendarId,
				calendarVisibility: cal?.visibility ?? null,
				entryType: s.entryType ?? 'trpg',
				visibility: s.visibility,
				effectiveVisibility,
				status: s.status,
				location: s.location ?? null,
				isRecurring: Boolean(s.isRecurring),
				system: s.system,
				playStyle: s.playStyle ?? '',
				participationRole: s.participationRole ?? '',
				playedAt: s.playedAt ? s.playedAt.toISOString() : null,
				playedEndAt: s.playedEndAt ? s.playedEndAt.toISOString() : null,
				scenarioTitle: s.scenarioTitle,
				kp: s.kp,
				kpUser: s.kpUser ?? null,
				skp: s.skp,
				skpUser: s.skpUser ?? null,
				participants: s.participants ?? [],
				characters: charsBySession.get(s.id) ?? [],
				outcome: s.outcome,
				quote: s.quote,
				comment: s.comment,
				spoilerComment: s.spoilerComment,
				memo: isOwner ? s.memo : null,
				externalUrls: s.externalUrls ?? [],
				accentColor: s.accentColor ?? null,
				coverFileId: s.coverFileId,
				coverFile: s.coverFileId ? (fileMap.get(s.coverFileId) ?? null) : null,
				detailFileIds: detailFiles.map(f => f.id),
				detailFiles,
				noteId: s.noteId,
				clipId: isOwner ? s.clipId : null,
				clip: (() => {
					const cl = s.clipId ? clipMap.get(s.clipId) : null;
					if (!cl) return null;
					return (isOwner || cl.isPublic) ? cl : null;
				})(),
				tags: tagsBySession.get(s.id) ?? [],
				schedules: schedulesBySession.get(s.id) ?? [],
				createdAt: s.createdAt.toISOString(),
				updatedAt: s.updatedAt.toISOString(),
			});
		}
		return packed;
	}

	/** 公開設定（effectiveVisibility === 'public'）の卓報告のみ OGP データを返す。private / local は null。 */
	public async getPublicSessionOgpData(sessionId: string): Promise<MoonPublicSessionOgpData | null> {
		const session = await this.sessionRepo.findOneBy({ id: sessionId });
		if (!session) return null;
		const cal = session.calendarId ? await this.calendarRepo.findOneBy({ id: session.calendarId }) : null;
		const effectiveVisibility = resolveEffectiveVisibility(session.visibility, cal?.visibility ?? null);
		if (effectiveVisibility !== 'public') return null;

		const [owner, profile, coverFile] = await Promise.all([
			this.db.getRepository(MiUser).findOne({
				where: { id: session.userId },
				select: { id: true, username: true, name: true, avatarId: true },
			}),
			this.db.getRepository(MiUserProfile).findOneBy({ userId: session.userId }),
			session.coverFileId ? this.db.getRepository(MiDriveFile).findOneBy({ id: session.coverFileId }) : Promise.resolve(null),
		]);
		if (!owner) return null;

		let avatarUrl: string | null = null;
		if (owner.avatarId) {
			const avatarFile = await this.db.getRepository(MiDriveFile).findOneBy({ id: owner.avatarId });
			if (avatarFile) {
				avatarUrl = this.driveFileEntityService.getPublicUrl(avatarFile, 'avatar');
			}
		}

		let fallbackComment = session.comment;
		if (!fallbackComment?.trim()) {
			const parts: string[] = [];
			if (session.playedAt) {
				const jst = new Date(session.playedAt.getTime() + 9 * 60 * 60 * 1000);
				const dp = `${jst.getUTCFullYear()}/${String(jst.getUTCMonth() + 1).padStart(2, '0')}/${String(jst.getUTCDate()).padStart(2, '0')}`;
				parts.push(`📅 ${dp}`);
			}
			if (session.location?.trim()) parts.push(`📍 ${session.location.trim()}`);
			if (parts.length > 0) fallbackComment = parts.join(' / ');
		}

		return {
			id: session.id,
			scenarioTitle: session.scenarioTitle,
			system: session.system,
			outcome: session.outcome,
			quote: session.quote,
			comment: fallbackComment,
			coverImageUrl: coverFile ? this.driveFileEntityService.getPublicUrl(coverFile) : null,
			coverIsSensitive: coverFile ? coverFile.isSensitive : false,
			owner: {
				id: owner.id,
				username: owner.username,
				name: owner.name,
				avatarUrl,
			},
			profile,
		};
	}

	public async listSessions(opts: {
		ownerId: string;
		viewer: MiUser | null | undefined;
		entryType?: MoonSessionEntryType | 'all';
		status?: MoonSessionStatus;
		excludeStatus?: MoonSessionStatus;
		calendarId?: string;
		system?: string;
		playStyle?: MoonSessionPlayStyle;
		participationRole?: MoonSessionParticipationRole;
		characterId?: string;
		tagId?: string;
		dateFrom?: string;
		dateTo?: string;
		query?: string;
		sort?: MoonSessionSortOrder;
		limit?: number;
		offset?: number;
	}): Promise<MoonPackedSession[]> {
		const isOwner = opts.viewer?.id === opts.ownerId;
		const isLocalViewer = opts.viewer != null && opts.viewer.host == null;

		const qb = this.sessionRepo.createQueryBuilder('s')
			.where('s."userId" = :ownerId', { ownerId: opts.ownerId })
			.limit(Math.min(Math.max(opts.limit ?? 50, 1), 200))
			.offset(Math.max(opts.offset ?? 0, 0));

		switch (opts.sort ?? 'played_desc') {
			case 'played_asc':
				qb.addSelect('COALESCE(s."playedAt", s."createdAt")', 'moon_sort_played_at')
					.orderBy('moon_sort_played_at', 'ASC')
					.addOrderBy('s."createdAt"', 'ASC');
				break;
			case 'created_desc':
				qb.orderBy('s."createdAt"', 'DESC');
				break;
			case 'title_asc':
				qb.addSelect('COALESCE(s."playedAt", s."createdAt")', 'moon_sort_played_at')
					.orderBy('s."scenarioTitle"', 'ASC')
					.addOrderBy('moon_sort_played_at', 'DESC');
				break;
			case 'played_desc':
			default:
				qb.addSelect('COALESCE(s."playedAt", s."createdAt")', 'moon_sort_played_at')
					.orderBy('moon_sort_played_at', 'DESC')
					.addOrderBy('s."createdAt"', 'DESC');
				break;
		}

		if (!isOwner) {
			if (isLocalViewer) {
				qb.andWhere('s.visibility IN (:...vis)', { vis: ['public', 'local'] });
				qb.andWhere('(s."calendarId" IS NULL OR EXISTS (SELECT 1 FROM "moon_calendar" cal WHERE cal.id = s."calendarId" AND cal.visibility IN (:...calVis)))', { calVis: ['public', 'local'] });
			} else {
				qb.andWhere('s.visibility = :vis', { vis: 'public' });
				qb.andWhere('(s."calendarId" IS NULL OR EXISTS (SELECT 1 FROM "moon_calendar" cal WHERE cal.id = s."calendarId" AND cal.visibility = :calVis))', { calVis: 'public' });
			}
		}

		if (opts.entryType !== 'all') {
			qb.andWhere('s."entryType" = :entryType', { entryType: opts.entryType ?? 'trpg' });
		}
		if (opts.status) qb.andWhere('s.status = :status', { status: opts.status });
		if (opts.excludeStatus) qb.andWhere('s.status != :excludeStatus', { excludeStatus: opts.excludeStatus });
		if (opts.calendarId) qb.andWhere('s."calendarId" = :calendarId', { calendarId: opts.calendarId });
		if (opts.system?.trim()) qb.andWhere('s.system ILIKE :system', { system: `%${opts.system.trim().replace(/[\\%_]/g, '\\$&')}%` });
		if (opts.playStyle) qb.andWhere('s."playStyle" = :playStyle', { playStyle: opts.playStyle });
		if (opts.participationRole) qb.andWhere('s."participationRole" = :participationRole', { participationRole: opts.participationRole });
		if (opts.dateFrom) {
			const fromDate = this.parseOptionalDate(opts.dateFrom);
			if (fromDate) qb.andWhere('COALESCE(s."playedAt", s."createdAt") >= :dateFrom', { dateFrom: fromDate });
		}
		if (opts.dateTo) {
			const toDate = this.parseOptionalDate(opts.dateTo);
			if (toDate) qb.andWhere('COALESCE(s."playedAt", s."createdAt") <= :dateTo', { dateTo: toDate });
		}
		if (opts.query?.trim()) {
			const escaped = `%${opts.query.trim().replace(/[\\%_]/g, '\\$&')}%`;
			qb.andWhere('(s."scenarioTitle" ILIKE :q OR s.system ILIKE :q OR s.kp ILIKE :q OR s.outcome ILIKE :q OR s.comment ILIKE :q)', { q: escaped });
		}
		if (opts.tagId) {
			qb.andWhere('EXISTS (SELECT 1 FROM "moon_entity_tag" et WHERE et."entityType" = \'session\' AND et."entityId" = s.id AND et."tagId" = :tagId)', { tagId: opts.tagId });
		}
		if (opts.characterId) {
			qb.andWhere('EXISTS (SELECT 1 FROM "moon_session_character" sc WHERE sc."sessionId" = s.id AND sc."characterId" = :characterId)', { characterId: opts.characterId });
		}

		const rows = await qb.getMany();
		return this.packSessions(rows, opts.viewer);
	}

	public async showSession(sessionId: string, viewer: MiUser | null | undefined): Promise<MoonPackedSession> {
		const session = await this.sessionRepo.findOneBy({ id: sessionId });
		if (!session) this.fail('NO_SUCH_SESSION', 'No such session.', '1cf4589d-b472-46c1-80f5-830dc2094d16');
		const packed = await this.packSessions([session], viewer);
		if (packed.length === 0) this.fail('NO_SUCH_SESSION', 'No such session.', '1cf4589d-b472-46c1-80f5-830dc2094d16');
		return packed[0];
	}

	public async createSession(me: MiLocalUser, input: {
		calendarId?: string | null;
		entryType?: MoonSessionEntryType;
		visibility?: MoonArchiveVisibility;
		status?: MoonSessionStatus;
		location?: string | null;
		isRecurring?: boolean;
		system?: string;
		playStyle?: MoonSessionPlayStyle;
		participationRole?: MoonSessionParticipationRole;
		playedAt?: string | null;
		playedEndAt?: string | null;
		scenarioTitle: string;
		kp?: string | null;
		kpUser?: MoonLinkedFediUser | null;
		skp?: string | null;
		skpUser?: MoonLinkedFediUser | null;
		participants?: MoonSessionParticipant[];
		outcome?: string | null;
		quote?: string | null;
		comment?: string | null;
		spoilerComment?: string | null;
		memo?: string | null;
		externalUrls?: MoonExternalUrl[];
		accentColor?: string | null;
		coverFileId?: string | null;
		detailFileIds?: string[];
		characterLinks?: MoonSessionCharacterInput[];
		noteId?: string | null;
		clipId?: string | null;
		tagIds?: string[];
		schedules?: MoonScheduleInput[];
	}): Promise<MoonPackedSession> {
		const scenarioTitle = input.scenarioTitle.trim().slice(0, 256);
		if (!scenarioTitle) this.fail('INVALID_SCENARIO_TITLE', 'Scenario title is required.', '87e8be0d-7f3f-4eb2-a0e1-03cb7ad05c17');

		const count = await this.sessionRepo.countBy({ userId: me.id });
		if (count >= MOON_ARCHIVE_LIMITS.maxSessionsPerUser) {
			this.fail('SESSION_LIMIT_EXCEEDED', 'Session limit exceeded.', '4ef88fb0-92d2-4d3d-98f6-5c6449ff8118');
		}

		const playedAt = this.parseOptionalDate(input.playedAt);
		const playedEndAt = this.parseOptionalDate(input.playedEndAt);
		if (playedAt && playedEndAt && playedEndAt.getTime() < playedAt.getTime()) {
			this.fail('INVALID_DATE', 'Played end date must be after start date.', '1f8e76c0-53ba-4982-9a38-ef1dbba41102');
		}

		const [calendar, coverFileId, detailFileIds, characterLinks, clipId, noteId, tagIds] = await Promise.all([
			this.assertOwnedCalendar(me.id, input.calendarId),
			this.assertOwnedDriveFile(me.id, input.coverFileId),
			this.assertOwnedDriveFileIds(me.id, input.detailFileIds, MOON_ARCHIVE_LIMITS.maxDetailImagesPerSession),
			this.assertOwnedCharacterLinks(me.id, input.characterLinks),
			this.assertOwnedClip(me.id, input.clipId),
			this.assertNoteExists(input.noteId),
			this.assertOwnedTagIds(me.id, input.tagIds),
		]);

		const now = new Date();
		const sessionId = this.idService.gen();
		const scheduleRows = this.parseSchedules(input.schedules, me.id, sessionId);

		const session = Object.assign(new MoonSession(), {
			id: sessionId,
			userId: me.id,
			calendarId: calendar?.id ?? null,
			entryType: input.entryType === 'memo' ? 'memo' : 'trpg',
			visibility: resolveEffectiveVisibility(input.visibility ?? calendar?.visibility ?? 'public', calendar?.visibility ?? null),
			status: input.status ?? (scheduleRows.length > 0 ? 'planned' : 'done'),
			location: input.location?.trim().slice(0, 512) || null,
			isRecurring: Boolean(input.isRecurring),
			system: (input.system ?? '').trim().slice(0, 128),
			playStyle: input.playStyle ?? '',
			participationRole: input.participationRole ?? '',
			playedAt: playedAt ?? scheduleRows[0]?.startAt ?? null,
			playedEndAt: playedEndAt ?? scheduleRows[0]?.endAt ?? null,
			scenarioTitle,
			kp: input.kp?.trim().slice(0, 256) || null,
			kpUser: sanitizeLinkedFediUser(input.kpUser),
			skp: input.skp?.trim().slice(0, 256) || null,
			skpUser: sanitizeLinkedFediUser(input.skpUser),
			participants: sanitizeParticipants(input.participants),
			outcome: input.outcome?.trim().slice(0, 512) || null,
			quote: input.quote?.trim().slice(0, 4000) || null,
			comment: input.comment?.trim().slice(0, 20000) || null,
			spoilerComment: input.spoilerComment?.trim().slice(0, 20000) || null,
			memo: input.memo?.trim().slice(0, 20000) || null,
			externalUrls: sanitizeExternalUrls(input.externalUrls),
			accentColor: sanitizeHexColor(input.accentColor),
			coverFileId,
			detailFileIds,
			noteId,
			clipId,
			createdAt: now,
			updatedAt: now,
		});

		await this.db.transaction(async manager => {
			await manager.insert(MoonSession, session);
			if (scheduleRows.length > 0) await manager.insert(MoonSessionSchedule, scheduleRows);
			if (characterLinks.length > 0) {
				await manager.insert(MoonSessionCharacter, characterLinks.map(cl => ({
					sessionId,
					characterId: cl.characterId,
					roleLabel: cl.roleLabel,
				})));
			}
			if (tagIds.length > 0) {
				await manager.insert(MoonEntityTag, tagIds.map(tagId => ({
					tagId,
					entityType: 'session' as const,
					entityId: sessionId,
				})));
			}
		});

		return (await this.packSessions([session], me))[0];
	}

	public async updateSession(me: MiLocalUser, input: {
		id: string;
		calendarId?: string | null;
		entryType?: MoonSessionEntryType;
		visibility?: MoonArchiveVisibility;
		status?: MoonSessionStatus;
		location?: string | null;
		isRecurring?: boolean;
		system?: string;
		playStyle?: MoonSessionPlayStyle;
		participationRole?: MoonSessionParticipationRole;
		playedAt?: string | null;
		playedEndAt?: string | null;
		scenarioTitle?: string;
		kp?: string | null;
		kpUser?: MoonLinkedFediUser | null;
		skp?: string | null;
		skpUser?: MoonLinkedFediUser | null;
		participants?: MoonSessionParticipant[];
		outcome?: string | null;
		quote?: string | null;
		comment?: string | null;
		spoilerComment?: string | null;
		memo?: string | null;
		externalUrls?: MoonExternalUrl[];
		accentColor?: string | null;
		coverFileId?: string | null;
		detailFileIds?: string[];
		characterLinks?: MoonSessionCharacterInput[];
		noteId?: string | null;
		clipId?: string | null;
		tagIds?: string[];
		schedules?: MoonScheduleInput[];
	}): Promise<MoonPackedSession> {
		const session = await this.sessionRepo.findOneBy({ id: input.id, userId: me.id });
		if (!session) this.fail('NO_SUCH_SESSION', 'No such session.', '1cf4589d-b472-46c1-80f5-830dc2094d16');

		if (input.scenarioTitle !== undefined) {
			const title = input.scenarioTitle.trim().slice(0, 256);
			if (!title) this.fail('INVALID_SCENARIO_TITLE', 'Scenario title is required.', '87e8be0d-7f3f-4eb2-a0e1-03cb7ad05c17');
			session.scenarioTitle = title;
		}
		let resolvedCalendar: MoonCalendar | null = null;
		if (input.calendarId !== undefined) {
			resolvedCalendar = await this.assertOwnedCalendar(me.id, input.calendarId);
			session.calendarId = resolvedCalendar?.id ?? null;
		} else if (session.calendarId) {
			resolvedCalendar = await this.calendarRepo.findOneBy({ id: session.calendarId, userId: me.id });
		}
		if (input.visibility !== undefined) session.visibility = input.visibility;
		session.visibility = resolveEffectiveVisibility(session.visibility, resolvedCalendar?.visibility ?? null);
		if (input.entryType !== undefined) session.entryType = input.entryType === 'memo' ? 'memo' : 'trpg';
		if (input.status !== undefined) session.status = input.status;
		if (input.location !== undefined) session.location = input.location?.trim().slice(0, 512) || null;
		if (input.isRecurring !== undefined) session.isRecurring = Boolean(input.isRecurring);
		if (input.system !== undefined) session.system = input.system.trim().slice(0, 128);
		if (input.playStyle !== undefined) session.playStyle = input.playStyle;
		if (input.participationRole !== undefined) session.participationRole = input.participationRole;
		if (input.playedAt !== undefined) session.playedAt = this.parseOptionalDate(input.playedAt);
		if (input.playedEndAt !== undefined) session.playedEndAt = this.parseOptionalDate(input.playedEndAt);
		if (session.playedAt && session.playedEndAt && session.playedEndAt.getTime() < session.playedAt.getTime()) {
			this.fail('INVALID_DATE', 'Played end date must be after start date.', '1f8e76c0-53ba-4982-9a38-ef1dbba41102');
		}
		if (input.kp !== undefined) session.kp = input.kp?.trim().slice(0, 256) || null;
		if (input.kpUser !== undefined) session.kpUser = sanitizeLinkedFediUser(input.kpUser);
		if (input.skp !== undefined) session.skp = input.skp?.trim().slice(0, 256) || null;
		if (input.skpUser !== undefined) session.skpUser = sanitizeLinkedFediUser(input.skpUser);
		if (input.participants !== undefined) session.participants = sanitizeParticipants(input.participants);
		if (input.outcome !== undefined) session.outcome = input.outcome?.trim().slice(0, 512) || null;
		if (input.quote !== undefined) session.quote = input.quote?.trim().slice(0, 4000) || null;
		if (input.comment !== undefined) session.comment = input.comment?.trim().slice(0, 20000) || null;
		if (input.spoilerComment !== undefined) session.spoilerComment = input.spoilerComment?.trim().slice(0, 20000) || null;
		if (input.memo !== undefined) session.memo = input.memo?.trim().slice(0, 20000) || null;
		if (input.externalUrls !== undefined) session.externalUrls = sanitizeExternalUrls(input.externalUrls);
		if (input.accentColor !== undefined) session.accentColor = sanitizeHexColor(input.accentColor);
		if (input.coverFileId !== undefined) session.coverFileId = await this.assertOwnedDriveFile(me.id, input.coverFileId);
		if (input.detailFileIds !== undefined) {
			session.detailFileIds = await this.assertOwnedDriveFileIds(me.id, input.detailFileIds, MOON_ARCHIVE_LIMITS.maxDetailImagesPerSession);
		}
		if (input.noteId !== undefined) session.noteId = await this.assertNoteExists(input.noteId);
		if (input.clipId !== undefined) session.clipId = await this.assertOwnedClip(me.id, input.clipId);

		const characterLinks = input.characterLinks !== undefined ? await this.assertOwnedCharacterLinks(me.id, input.characterLinks) : undefined;
		const tagIds = input.tagIds !== undefined ? await this.assertOwnedTagIds(me.id, input.tagIds) : undefined;
		let existingSchedules: MoonSessionSchedule[] = [];
		let scheduleRows: MoonSessionSchedule[] | undefined;
		if (input.schedules !== undefined) {
			existingSchedules = await this.scheduleRepo.findBy({ sessionId: session.id, userId: me.id });
			const existingMap = new Map(existingSchedules.map(sc => [sc.id, sc]));
			scheduleRows = this.parseSchedules(input.schedules, me.id, session.id, existingMap);
			if (input.playedAt === undefined && input.playedEndAt === undefined && scheduleRows.length > 0) {
				session.playedAt = scheduleRows[0].startAt;
				session.playedEndAt = scheduleRows[0].endAt;
			}
		}
		session.updatedAt = new Date();

		await this.db.transaction(async manager => {
			await manager.save(MoonSession, session);
			if (scheduleRows !== undefined) {
				const keptIds = new Set(scheduleRows.map(r => r.id));
				const removedIds = existingSchedules.filter(e => !keptIds.has(e.id)).map(e => e.id);
				if (removedIds.length > 0) {
					await manager.delete(MoonSessionSchedule, { id: In(removedIds), sessionId: session.id });
				}
				const existingIdSet = new Set(existingSchedules.map(e => e.id));
				const toUpdate = scheduleRows.filter(r => existingIdSet.has(r.id));
				const toInsert = scheduleRows.filter(r => !existingIdSet.has(r.id));
				if (toUpdate.length > 0) await manager.save(MoonSessionSchedule, toUpdate);
				if (toInsert.length > 0) await manager.insert(MoonSessionSchedule, toInsert);
			}
			if (characterLinks !== undefined) {
				await manager.delete(MoonSessionCharacter, { sessionId: session.id });
				if (characterLinks.length > 0) {
					await manager.insert(MoonSessionCharacter, characterLinks.map(cl => ({
						sessionId: session.id,
						characterId: cl.characterId,
						roleLabel: cl.roleLabel,
					})));
				}
			}
			if (tagIds !== undefined) {
				await manager.delete(MoonEntityTag, { entityType: 'session', entityId: session.id });
				if (tagIds.length > 0) {
					await manager.insert(MoonEntityTag, tagIds.map(tagId => ({
						tagId,
						entityType: 'session' as const,
						entityId: session.id,
					})));
				}
			}
		});

		return (await this.packSessions([session], me))[0];
	}

	public async deleteSession(me: MiLocalUser, sessionId: string): Promise<void> {
		const session = await this.sessionRepo.findOneBy({ id: sessionId, userId: me.id });
		if (!session) this.fail('NO_SUCH_SESSION', 'No such session.', '1cf4589d-b472-46c1-80f5-830dc2094d16');
		await this.db.transaction(async manager => {
			await manager.delete(MoonEntityTag, { entityType: 'session', entityId: sessionId });
			await manager.delete(MoonCushionLink, { targetType: 'session', targetId: sessionId });
			await manager.delete(MoonSession, { id: sessionId, userId: me.id });
		});
	}

	public async postSessionNote(me: MiLocalUser, input: {
		sessionId: string;
		templateId?: string | null;
		customText?: string | null;
		cw?: string | null;
		visibility?: 'public' | 'home' | 'followers' | 'specified';
		localOnly?: boolean;
		clipId?: string | null;
		attachCoverFile?: boolean;
		includeSessionUrl?: boolean;
	}): Promise<{ noteId: string; session: MoonPackedSession; clipWarning?: string }> {
		const session = await this.sessionRepo.findOneBy({ id: input.sessionId, userId: me.id });
		if (!session) this.fail('NO_SUCH_SESSION', 'No such session.', '1cf4589d-b472-46c1-80f5-830dc2094d16');

		if (session.visibility === 'private') {
			this.fail('PRIVATE_SESSION_NO_NOTE', 'Cannot post a note for a private session.', '5b9f6e1c-6c30-4c9a-9f88-1d7e0b42c8a2');
		}
		if (session.calendarId) {
			const cal = await this.calendarRepo.findOneBy({ id: session.calendarId, userId: me.id });
			if (cal?.visibility === 'private') {
				this.fail('PRIVATE_CALENDAR_NO_NOTE', 'Cannot post a note for a session belonging to a private calendar.', '5b9f6e1c-6c30-4c9a-9f88-1d7e0b42c8a1');
			}
		}

		let templateStr = DEFAULT_MOON_REPORT_TEMPLATE;
		if (input.templateId) {
			const tpl = await this.templateRepo.findOneBy({ id: input.templateId, userId: me.id });
			if (!tpl) this.fail('NO_SUCH_TEMPLATE', 'No such template.', '73ab8071-14ea-437a-b071-c4e4376bb715');
			templateStr = tpl.formatTemplate;
		}

		const baseUrl = this.config.url.replace(/\/$/, '');
		const sessionUrl = input.includeSessionUrl ? `${baseUrl}/moon/sessions/${session.id}` : null;

		let text: string;
		if (input.customText?.trim()) {
			text = input.customText.trim();
		} else if (session.entryType === 'memo') {
			const schedRows = await this.scheduleRepo.find({
				where: { sessionId: session.id },
				order: { startAt: 'ASC' },
			});
			let scheduleSummary: string | null = null;
			if (schedRows.length > 0) {
				const first = schedRows[0];
				const fmtJst = (d: Date, allDay: boolean) => {
					const j = new Date(d.getTime() + 9 * 60 * 60 * 1000);
					const dp = `${j.getUTCFullYear()}/${String(j.getUTCMonth() + 1).padStart(2, '0')}/${String(j.getUTCDate()).padStart(2, '0')}`;
					if (allDay) return `${dp}（終日）`;
					return `${dp} ${String(j.getUTCHours()).padStart(2, '0')}:${String(j.getUTCMinutes()).padStart(2, '0')}`;
				};
				const startStr = fmtJst(first.startAt, first.allDay);
				const endStr = first.endAt ? ` 〜 ${fmtJst(first.endAt, first.allDay)}` : '';
				const extra = schedRows.length > 1 ? `（ほか${schedRows.length - 1}件）` : '';
				scheduleSummary = `${startStr}${endStr}${extra}`;
			}
			text = renderMoonMemoNoteText({
				title: session.scenarioTitle,
				scheduleSummary,
				location: session.location,
				participants: session.participants,
				status: session.status,
				comment: session.comment,
				externalUrls: session.externalUrls,
				sessionUrl,
			});
		} else {
			text = renderMoonSessionReportText({ ...session, sessionUrl }, templateStr);
		}

		if (sessionUrl && !text.includes(sessionUrl)) {
			text = text ? `${text}\n\n${sessionUrl}` : sessionUrl;
		}

		if (!text) this.fail('EMPTY_REPORT_TEXT', 'Report text cannot be empty.', '0d822fd4-e65b-42a2-bc78-9d25f3db0a19');

		const targetClipId = await this.assertOwnedClip(me.id, input.clipId ?? session.clipId);
		const shouldAttachCover = input.attachCoverFile ?? true;
		const fileIds = shouldAttachCover && session.coverFileId ? [session.coverFileId] : [];

		const note = await this.noteCreateService.fetchAndCreate(me, {
			createdAt: new Date(),
			text,
			cw: input.cw?.trim() || null,
			visibility: input.visibility ?? 'public',
			localOnly: input.localOnly ?? false,
			fileIds,
			replyId: null,
			renoteId: null,
			visibleUserIds: [],
			channelId: null,
			poll: null,
			reactionAcceptance: null,
		});

		// Persist noteId immediately after note creation so a clip failure cannot cause duplicate posts on retry
		session.noteId = note.id;
		session.updatedAt = new Date();
		await this.sessionRepo.save(session);

		let clipWarning: string | undefined;
		if (targetClipId) {
			try {
				await this.clipService.addNote(me, targetClipId, note.id);
				session.clipId = targetClipId;
				session.updatedAt = new Date();
				await this.sessionRepo.save(session);
			} catch (err) {
				clipWarning = err instanceof Error ? err.message : 'Failed to add note to clip.';
			}
		}

		return {
			noteId: note.id,
			session: (await this.packSessions([session], me))[0],
			...(clipWarning ? { clipWarning } : {}),
		};
	}

	// ---- Characters (Self-owned OC / Investigator Encyclopedia) ----

	private async packCharacters(characters: MoonCharacter[], viewer: MiUser | null | undefined): Promise<MoonPackedCharacter[]> {
		if (characters.length === 0) return [];
		const visibleChars = characters.filter(c => canViewMoonArchiveVisibility(c.visibility, c.userId, viewer));
		if (visibleChars.length === 0) return [];

		const charIds = visibleChars.map(c => c.id);
		const ownerIds = [...new Set(visibleChars.map(c => c.userId))];
		const fileIdSet = new Set<string>();
		const charClipIdSet = new Set<string>();
		for (const c of visibleChars) {
			if (c.avatarFileId) fileIdSet.add(c.avatarFileId);
			if (c.iconFileId) fileIdSet.add(c.iconFileId);
			for (const fid of c.profileFileIds ?? []) {
				if (fid) fileIdSet.add(fid);
			}
			if (c.backgroundFileId) fileIdSet.add(c.backgroundFileId);
			for (const fid of c.detailFileIds ?? []) {
				if (fid) fileIdSet.add(fid);
			}
			for (const clid of c.clipIds ?? []) {
				if (clid) charClipIdSet.add(clid);
			}
		}

		const [entityTags, sessionLinks, driveFiles, owners, charClips] = await Promise.all([
			this.entityTagRepo.find({ where: { entityType: 'character', entityId: In(charIds) } }),
			this.sessionCharacterRepo.find({ where: { characterId: In(charIds) } }),
			fileIdSet.size > 0 ? this.db.getRepository(MiDriveFile).findBy({ id: In([...fileIdSet]) }) : Promise.resolve([]),
			ownerIds.length > 0 ? this.db.getRepository(MiUser).find({
				where: { id: In(ownerIds) },
				select: { id: true, username: true, name: true },
			}) : Promise.resolve([]),
			charClipIdSet.size > 0 ? this.db.getRepository(MiClip).findBy({ id: In([...charClipIdSet]) }) : Promise.resolve([]),
		]);
		const charClipMap = new Map<string, MoonPackedClipSummary>(charClips.map(cl => [cl.id, {
			id: cl.id,
			name: cl.name,
			isPublic: cl.isPublic,
			description: cl.description,
		}]));

		const tagIds = [...new Set(entityTags.map(et => et.tagId))];
		const linkedSessionIds = [...new Set(sessionLinks.map(sl => sl.sessionId))];
		const [tags, linkedSessions] = await Promise.all([
			tagIds.length > 0 ? this.tagRepo.findBy({ id: In(tagIds) }) : Promise.resolve([]),
			linkedSessionIds.length > 0 ? this.sessionRepo.findBy({ id: In(linkedSessionIds) }) : Promise.resolve([]),
		]);

		const calIds = [...new Set(linkedSessions.map(s => s.calendarId).filter((x): x is string => x != null))];
		const calendars = calIds.length > 0 ? await this.calendarRepo.findBy({ id: In(calIds) }) : [];
		const calMap = new Map(calendars.map(c => [c.id, c]));
		const visibleSessionIdSet = new Set(
			linkedSessions
				.filter(s => {
					const cal = s.calendarId ? calMap.get(s.calendarId) : null;
					const eff = resolveEffectiveVisibility(s.visibility, cal?.visibility ?? null);
					return canViewMoonArchiveVisibility(eff, s.userId, viewer);
				})
				.map(s => s.id),
		);

		const sessionCountByChar = new Map<string, number>();
		for (const sl of sessionLinks) {
			if (!visibleSessionIdSet.has(sl.sessionId)) continue;
			sessionCountByChar.set(sl.characterId, (sessionCountByChar.get(sl.characterId) ?? 0) + 1);
		}

		const fileMap = new Map(driveFiles.map(f => [f.id, this.packCoverFile(f)]));
		const ownerMap = new Map<string, MoonPackedSessionOwner>(owners.map(u => [u.id, {
			id: u.id,
			username: u.username,
			name: u.name,
		}]));
		const tagMap = new Map(tags.map(t => [t.id, this.packTag(t)]));
		const tagsByChar = new Map<string, MoonPackedTag[]>();
		for (const et of entityTags) {
			const packed = tagMap.get(et.tagId);
			if (!packed) continue;
			const list = tagsByChar.get(et.entityId) ?? [];
			list.push(packed);
			tagsByChar.set(et.entityId, list);
		}

		return visibleChars.map(c => {
			const isOwner = viewer?.id === c.userId;
			const profileIds = c.profileFileIds ?? [];
			const profileFiles = profileIds
				.map(fid => fileMap.get(fid))
				.filter((f): f is MoonPackedCoverFile => f != null);
			const detailIds = c.detailFileIds ?? [];
			const detailFiles = detailIds
				.map(fid => fileMap.get(fid))
				.filter((f): f is MoonPackedCoverFile => f != null);
			return {
				id: c.id,
				userId: c.userId,
				owner: ownerMap.get(c.userId) ?? null,
				visibility: c.visibility,
				name: c.name,
				ruby: c.ruby,
				system: c.system,
				status: c.status,
				gender: c.gender ?? '',
				themeColor: c.themeColor,
				summary: c.summary,
				alignment: c.alignment ?? '',
				arcana: c.arcana ?? '',
				arcanaPosition: c.arcanaPosition ?? '',
				age: c.age ?? null,
				heightCm: c.heightCm ?? null,
				weightKg: c.weightKg ?? null,
				birthdayYear: c.birthdayYear ?? null,
				birthdayMonth: c.birthdayMonth ?? null,
				birthdayDay: c.birthdayDay ?? null,
				showBirthdayOnCalendar: Boolean(c.showBirthdayOnCalendar),
				notifyBirthday: Boolean(c.notifyBirthday),
				profileFields: c.profileFields ?? [],
				bioMarkdown: c.bioMarkdown,
				spoilerNotice: c.spoilerNotice ?? null,
				spoilerBody: c.spoilerBody ?? null,
				externalUrls: c.externalUrls ?? [],
				avatarFileId: c.avatarFileId,
				avatarFile: c.avatarFileId ? (fileMap.get(c.avatarFileId) ?? null) : null,
				iconFileId: c.iconFileId ?? null,
				iconFile: c.iconFileId ? (fileMap.get(c.iconFileId) ?? null) : null,
				profileFileIds: profileFiles.map(f => f.id),
				profileFiles,
				backgroundFileId: c.backgroundFileId,
				backgroundFile: c.backgroundFileId ? (fileMap.get(c.backgroundFileId) ?? null) : null,
				detailFileIds: detailFiles.map(f => f.id),
				detailFiles,
				clipIds: isOwner ? (c.clipIds ?? []).filter(cid => charClipMap.has(cid)) : [],
				clips: (c.clipIds ?? [])
					.map(cid => charClipMap.get(cid))
					.filter((cl): cl is MoonPackedClipSummary => cl != null && (isOwner || cl.isPublic)),
				memo: isOwner ? c.memo : null,
				tags: tagsByChar.get(c.id) ?? [],
				sessionCount: sessionCountByChar.get(c.id) ?? 0,
				createdAt: c.createdAt.toISOString(),
				updatedAt: c.updatedAt.toISOString(),
			};
		});
	}

	public async listCharacters(opts: {
		ownerId: string;
		viewer: MiUser | null | undefined;
		system?: string;
		status?: MoonCharacterStatus;
		gender?: MoonCharacterGender;
		tagId?: string;
		query?: string;
		sort?: MoonCharacterSortOrder;
		limit?: number;
		offset?: number;
	}): Promise<MoonPackedCharacter[]> {
		const isOwner = opts.viewer?.id === opts.ownerId;
		const isLocalViewer = opts.viewer != null && opts.viewer.host == null;

		const qb = this.characterRepo.createQueryBuilder('c')
			.where('c."userId" = :ownerId', { ownerId: opts.ownerId })
			.limit(Math.min(Math.max(opts.limit ?? 100, 1), 200))
			.offset(Math.max(opts.offset ?? 0, 0));

		switch (opts.sort ?? 'created_desc') {
			case 'updated_desc':
				qb.orderBy('c."updatedAt"', 'DESC');
				break;
			case 'name_asc':
				qb.addSelect('COALESCE(c.ruby, c.name)', 'moon_sort_name')
					.orderBy('moon_sort_name', 'ASC')
					.addOrderBy('c.name', 'ASC');
				break;
			case 'age_asc':
				qb.orderBy('c.age', 'ASC', 'NULLS LAST').addOrderBy('c.name', 'ASC');
				break;
			case 'age_desc':
				qb.orderBy('c.age', 'DESC', 'NULLS LAST').addOrderBy('c.name', 'ASC');
				break;
			case 'height_asc':
				qb.orderBy('c."heightCm"', 'ASC', 'NULLS LAST').addOrderBy('c.name', 'ASC');
				break;
			case 'height_desc':
				qb.orderBy('c."heightCm"', 'DESC', 'NULLS LAST').addOrderBy('c.name', 'ASC');
				break;
			case 'weight_asc':
				qb.orderBy('c."weightKg"', 'ASC', 'NULLS LAST').addOrderBy('c.name', 'ASC');
				break;
			case 'weight_desc':
				qb.orderBy('c."weightKg"', 'DESC', 'NULLS LAST').addOrderBy('c.name', 'ASC');
				break;
			case 'birthday_asc':
				qb.orderBy('c."birthdayMonth"', 'ASC', 'NULLS LAST')
					.addOrderBy('c."birthdayDay"', 'ASC', 'NULLS LAST')
					.addOrderBy('c.name', 'ASC');
				break;
			case 'birthday_desc':
				qb.orderBy('c."birthdayMonth"', 'DESC', 'NULLS LAST')
					.addOrderBy('c."birthdayDay"', 'DESC', 'NULLS LAST')
					.addOrderBy('c.name', 'ASC');
				break;
			case 'created_desc':
			default:
				qb.orderBy('c."createdAt"', 'DESC');
				break;
		}

		if (!isOwner) {
			if (isLocalViewer) {
				qb.andWhere('c.visibility IN (:...vis)', { vis: ['public', 'local'] });
			} else {
				qb.andWhere('c.visibility = :vis', { vis: 'public' });
			}
		}

		if (opts.status) qb.andWhere('c.status = :status', { status: opts.status });
		if (opts.gender) qb.andWhere('c.gender = :gender', { gender: opts.gender });
		if (opts.system?.trim()) {
			qb.andWhere('c.system ILIKE :system', { system: `%${opts.system.trim().replace(/[\\%_]/g, '\\$&')}%` });
		}
		if (opts.query?.trim()) {
			const escaped = `%${opts.query.trim().replace(/[\\%_]/g, '\\$&')}%`;
			qb.andWhere('(c.name ILIKE :q OR c.ruby ILIKE :q OR c.system ILIKE :q OR c.summary ILIKE :q OR c."bioMarkdown" ILIKE :q)', { q: escaped });
		}
		if (opts.tagId) {
			qb.andWhere('EXISTS (SELECT 1 FROM "moon_entity_tag" et WHERE et."entityType" = \'character\' AND et."entityId" = c.id AND et."tagId" = :tagId)', { tagId: opts.tagId });
		}

		const rows = await qb.getMany();
		return this.packCharacters(rows, opts.viewer);
	}

	public async showCharacter(characterId: string, viewer: MiUser | null | undefined): Promise<MoonPackedCharacterDetail> {
		const ch = await this.characterRepo.findOneBy({ id: characterId });
		if (!ch) this.fail('NO_SUCH_CHARACTER', 'No such character.', '65d2f1dc-b07d-4e92-8872-0c54d4029a31');
		const packed = await this.packCharacters([ch], viewer);
		if (packed.length === 0) this.fail('NO_SUCH_CHARACTER', 'No such character.', '65d2f1dc-b07d-4e92-8872-0c54d4029a31');

		const sessions = await this.listSessions({
			ownerId: ch.userId,
			viewer,
			entryType: 'all',
			characterId: ch.id,
			sort: 'played_desc',
			limit: 200,
		});

		return {
			...packed[0],
			sessions,
		};
	}

	public async getPublicCharacterOgpData(characterId: string): Promise<MoonPublicCharacterOgpData | null> {
		const ch = await this.characterRepo.findOneBy({ id: characterId });
		if (!ch || ch.visibility !== 'public') return null;

		const imageFileId = ch.avatarFileId ?? ch.iconFileId ?? ch.backgroundFileId;
		const [owner, profile, imageFile] = await Promise.all([
			this.db.getRepository(MiUser).findOne({
				where: { id: ch.userId },
				select: { id: true, username: true, name: true, avatarId: true },
			}),
			this.db.getRepository(MiUserProfile).findOneBy({ userId: ch.userId }),
			imageFileId ? this.db.getRepository(MiDriveFile).findOneBy({ id: imageFileId }) : Promise.resolve(null),
		]);
		if (!owner) return null;

		let avatarUrl: string | null = null;
		if (owner.avatarId) {
			const avatarFile = await this.db.getRepository(MiDriveFile).findOneBy({ id: owner.avatarId });
			if (avatarFile) avatarUrl = this.driveFileEntityService.getPublicUrl(avatarFile, 'avatar');
		}

		return {
			id: ch.id,
			name: ch.name,
			ruby: ch.ruby,
			system: ch.system,
			summary: ch.summary,
			imageUrl: imageFile ? this.driveFileEntityService.getPublicUrl(imageFile) : null,
			imageIsSensitive: imageFile ? imageFile.isSensitive : false,
			owner: {
				id: owner.id,
				username: owner.username,
				name: owner.name,
				avatarUrl,
			},
			profile,
		};
	}

	private normalizeBirthday(month: number | null | undefined, day: number | null | undefined): { month: number | null; day: number | null } {
		if (month == null || day == null) return { month: null, day: null };
		const m = Math.trunc(month);
		const d = Math.trunc(day);
		if (m < 1 || m > 12 || d < 1 || d > 31) {
			this.fail('INVALID_BIRTHDAY', 'Invalid birthday month or day.', '4a2379a9-2f61-4d4a-b110-1b2c7c8d3001');
		}
		return { month: m, day: d };
	}

	public async createCharacter(me: MiLocalUser, input: {
		visibility?: MoonArchiveVisibility;
		name: string;
		ruby?: string | null;
		system?: string;
		status?: MoonCharacterStatus;
		gender?: MoonCharacterGender;
		themeColor?: string | null;
		summary?: string | null;
		alignment?: MoonCharacterAlignment;
		arcana?: string;
		arcanaPosition?: MoonCharacterArcanaPosition;
		age?: number | null;
		heightCm?: number | null;
		weightKg?: number | null;
		birthdayYear?: number | null;
		birthdayMonth?: number | null;
		birthdayDay?: number | null;
		showBirthdayOnCalendar?: boolean;
		notifyBirthday?: boolean;
		profileFields?: MoonCharacterProfileField[];
		bioMarkdown?: string | null;
		spoilerNotice?: string | null;
		spoilerBody?: string | null;
		externalUrls?: MoonExternalUrl[];
		avatarFileId?: string | null;
		iconFileId?: string | null;
		profileFileIds?: string[];
		backgroundFileId?: string | null;
		detailFileIds?: string[];
		clipIds?: string[];
		memo?: string | null;
		tagIds?: string[];
	}): Promise<MoonPackedCharacter> {
		const name = input.name.trim().slice(0, 128);
		if (!name) this.fail('INVALID_CHARACTER_NAME', 'Character name is required.', '22f74b2b-9d18-48de-9635-2c3a408f3b01');

		const count = await this.characterRepo.countBy({ userId: me.id });
		if (count >= MOON_ARCHIVE_LIMITS.maxCharactersPerUser) {
			this.fail('CHARACTER_LIMIT_EXCEEDED', 'Character limit exceeded.', '4e20581d-92be-4136-b6de-56fc04d03b02');
		}

		const [avatarFileId, iconFileId, profileFileIds, backgroundFileId, detailFileIds, clipIds, tagIds] = await Promise.all([
			this.assertOwnedDriveFile(me.id, input.avatarFileId),
			this.assertOwnedDriveFile(me.id, input.iconFileId),
			this.assertOwnedDriveFileIds(me.id, input.profileFileIds, MOON_ARCHIVE_LIMITS.maxExtraProfileImagesPerCharacter),
			this.assertOwnedDriveFile(me.id, input.backgroundFileId),
			this.assertOwnedDriveFileIds(me.id, input.detailFileIds, MOON_ARCHIVE_LIMITS.maxDetailImagesPerCharacter),
			this.assertOwnedClipIds(me.id, input.clipIds, 5),
			this.assertOwnedTagIds(me.id, input.tagIds),
		]);

		const bday = this.normalizeBirthday(input.birthdayMonth, input.birthdayDay);
		const arcana = (input.arcana ?? '').trim().slice(0, 32);
		const now = new Date();
		const charId = this.idService.gen();
		const ch = Object.assign(new MoonCharacter(), {
			id: charId,
			userId: me.id,
			visibility: input.visibility ?? 'public',
			name,
			ruby: input.ruby?.trim().slice(0, 128) || null,
			system: (input.system ?? '').trim().slice(0, 128),
			status: input.status ?? 'alive',
			gender: input.gender ?? '',
			themeColor: sanitizeHexColor(input.themeColor),
			summary: input.summary?.trim().slice(0, 256) || null,
			alignment: input.alignment ?? '',
			arcana,
			arcanaPosition: arcana ? (input.arcanaPosition || 'upright') : '',
			age: input.age != null && Number.isFinite(input.age) ? Math.trunc(input.age) : null,
			heightCm: input.heightCm != null && Number.isFinite(input.heightCm) ? Math.round(input.heightCm * 10) / 10 : null,
			weightKg: input.weightKg != null && Number.isFinite(input.weightKg) ? Math.round(input.weightKg * 10) / 10 : null,
			birthdayYear: input.birthdayYear != null && Number.isFinite(input.birthdayYear) ? Math.trunc(input.birthdayYear) : null,
			birthdayMonth: bday.month,
			birthdayDay: bday.day,
			showBirthdayOnCalendar: bday.month != null ? Boolean(input.showBirthdayOnCalendar) : false,
			notifyBirthday: bday.month != null ? Boolean(input.notifyBirthday) : false,
			profileFields: sanitizeProfileFields(input.profileFields),
			bioMarkdown: input.bioMarkdown?.trim().slice(0, 20000) || null,
			spoilerNotice: input.spoilerNotice?.trim().slice(0, 256) || null,
			spoilerBody: input.spoilerBody?.trim().slice(0, 20000) || null,
			externalUrls: sanitizeExternalUrls(input.externalUrls),
			avatarFileId,
			iconFileId,
			profileFileIds,
			backgroundFileId,
			detailFileIds,
			clipIds,
			memo: input.memo?.trim().slice(0, 20000) || null,
			createdAt: now,
			updatedAt: now,
		});

		await this.db.transaction(async manager => {
			await manager.insert(MoonCharacter, ch);
			if (tagIds.length > 0) {
				await manager.insert(MoonEntityTag, tagIds.map(tagId => ({
					tagId,
					entityType: 'character' as const,
					entityId: charId,
				})));
			}
		});

		return (await this.packCharacters([ch], me))[0];
	}

	public async updateCharacter(me: MiLocalUser, input: {
		id: string;
		visibility?: MoonArchiveVisibility;
		name?: string;
		ruby?: string | null;
		system?: string;
		status?: MoonCharacterStatus;
		gender?: MoonCharacterGender;
		themeColor?: string | null;
		summary?: string | null;
		alignment?: MoonCharacterAlignment;
		arcana?: string;
		arcanaPosition?: MoonCharacterArcanaPosition;
		age?: number | null;
		heightCm?: number | null;
		weightKg?: number | null;
		birthdayYear?: number | null;
		birthdayMonth?: number | null;
		birthdayDay?: number | null;
		showBirthdayOnCalendar?: boolean;
		notifyBirthday?: boolean;
		profileFields?: MoonCharacterProfileField[];
		bioMarkdown?: string | null;
		spoilerNotice?: string | null;
		spoilerBody?: string | null;
		externalUrls?: MoonExternalUrl[];
		avatarFileId?: string | null;
		iconFileId?: string | null;
		profileFileIds?: string[];
		backgroundFileId?: string | null;
		detailFileIds?: string[];
		clipIds?: string[];
		memo?: string | null;
		tagIds?: string[];
	}): Promise<MoonPackedCharacter> {
		const ch = await this.characterRepo.findOneBy({ id: input.id, userId: me.id });
		if (!ch) this.fail('NO_SUCH_CHARACTER', 'No such character.', '65d2f1dc-b07d-4e92-8872-0c54d4029a31');

		if (input.name !== undefined) {
			const name = input.name.trim().slice(0, 128);
			if (!name) this.fail('INVALID_CHARACTER_NAME', 'Character name is required.', '22f74b2b-9d18-48de-9635-2c3a408f3b01');
			ch.name = name;
		}
		if (input.visibility !== undefined) ch.visibility = input.visibility;
		if (input.ruby !== undefined) ch.ruby = input.ruby?.trim().slice(0, 128) || null;
		if (input.system !== undefined) ch.system = input.system.trim().slice(0, 128);
		if (input.status !== undefined) ch.status = input.status;
		if (input.gender !== undefined) ch.gender = input.gender;
		if (input.themeColor !== undefined) ch.themeColor = sanitizeHexColor(input.themeColor);
		if (input.summary !== undefined) ch.summary = input.summary?.trim().slice(0, 256) || null;
		if (input.alignment !== undefined) ch.alignment = input.alignment;
		if (input.arcana !== undefined) {
			ch.arcana = input.arcana.trim().slice(0, 32);
			if (!ch.arcana) ch.arcanaPosition = '';
		}
		if (input.arcanaPosition !== undefined) {
			ch.arcanaPosition = ch.arcana ? (input.arcanaPosition || 'upright') : '';
		}
		if (input.age !== undefined) ch.age = input.age != null && Number.isFinite(input.age) ? Math.trunc(input.age) : null;
		if (input.heightCm !== undefined) ch.heightCm = input.heightCm != null && Number.isFinite(input.heightCm) ? Math.round(input.heightCm * 10) / 10 : null;
		if (input.weightKg !== undefined) ch.weightKg = input.weightKg != null && Number.isFinite(input.weightKg) ? Math.round(input.weightKg * 10) / 10 : null;
		if (input.birthdayYear !== undefined) ch.birthdayYear = input.birthdayYear != null && Number.isFinite(input.birthdayYear) ? Math.trunc(input.birthdayYear) : null;
		if (input.birthdayMonth !== undefined || input.birthdayDay !== undefined) {
			const bday = this.normalizeBirthday(
				input.birthdayMonth !== undefined ? input.birthdayMonth : ch.birthdayMonth,
				input.birthdayDay !== undefined ? input.birthdayDay : ch.birthdayDay,
			);
			ch.birthdayMonth = bday.month;
			ch.birthdayDay = bday.day;
		}
		if (input.showBirthdayOnCalendar !== undefined) ch.showBirthdayOnCalendar = ch.birthdayMonth != null ? Boolean(input.showBirthdayOnCalendar) : false;
		if (input.notifyBirthday !== undefined) ch.notifyBirthday = ch.birthdayMonth != null ? Boolean(input.notifyBirthday) : false;
		if (ch.birthdayMonth == null) {
			ch.showBirthdayOnCalendar = false;
			ch.notifyBirthday = false;
		}
		if (input.profileFields !== undefined) ch.profileFields = sanitizeProfileFields(input.profileFields);
		if (input.bioMarkdown !== undefined) ch.bioMarkdown = input.bioMarkdown?.trim().slice(0, 20000) || null;
		if (input.spoilerNotice !== undefined) ch.spoilerNotice = input.spoilerNotice?.trim().slice(0, 256) || null;
		if (input.spoilerBody !== undefined) ch.spoilerBody = input.spoilerBody?.trim().slice(0, 20000) || null;
		if (input.externalUrls !== undefined) ch.externalUrls = sanitizeExternalUrls(input.externalUrls);
		if (input.avatarFileId !== undefined) ch.avatarFileId = await this.assertOwnedDriveFile(me.id, input.avatarFileId);
		if (input.iconFileId !== undefined) ch.iconFileId = await this.assertOwnedDriveFile(me.id, input.iconFileId);
		if (input.profileFileIds !== undefined) {
			ch.profileFileIds = await this.assertOwnedDriveFileIds(me.id, input.profileFileIds, MOON_ARCHIVE_LIMITS.maxExtraProfileImagesPerCharacter);
		}
		if (input.backgroundFileId !== undefined) ch.backgroundFileId = await this.assertOwnedDriveFile(me.id, input.backgroundFileId);
		if (input.detailFileIds !== undefined) {
			ch.detailFileIds = await this.assertOwnedDriveFileIds(me.id, input.detailFileIds, MOON_ARCHIVE_LIMITS.maxDetailImagesPerCharacter);
		}
		if (input.clipIds !== undefined) {
			ch.clipIds = await this.assertOwnedClipIds(me.id, input.clipIds, 5);
		}
		if (input.memo !== undefined) ch.memo = input.memo?.trim().slice(0, 20000) || null;

		const tagIds = input.tagIds !== undefined ? await this.assertOwnedTagIds(me.id, input.tagIds) : undefined;
		ch.updatedAt = new Date();

		await this.db.transaction(async manager => {
			await manager.save(MoonCharacter, ch);
			if (tagIds !== undefined) {
				await manager.delete(MoonEntityTag, { entityType: 'character', entityId: ch.id });
				if (tagIds.length > 0) {
					await manager.insert(MoonEntityTag, tagIds.map(tagId => ({
						tagId,
						entityType: 'character' as const,
						entityId: ch.id,
					})));
				}
			}
		});

		return (await this.packCharacters([ch], me))[0];
	}

	public async deleteCharacter(me: MiLocalUser, characterId: string): Promise<void> {
		const ch = await this.characterRepo.findOneBy({ id: characterId, userId: me.id });
		if (!ch) this.fail('NO_SUCH_CHARACTER', 'No such character.', '65d2f1dc-b07d-4e92-8872-0c54d4029a31');
		await this.db.transaction(async manager => {
			await manager.delete(MoonEntityTag, { entityType: 'character', entityId: characterId });
			await manager.delete(MoonCushionLink, { targetType: 'character', targetId: characterId });
			await manager.delete(MoonCharacter, { id: characterId, userId: me.id });
		});
	}

	// ---- Tag Hub (Cross-entity query: sessions + characters by tag) ----

	public async getTagHub(opts: {
		ownerId: string;
		viewer: MiUser | null | undefined;
		tagId: string;
	}): Promise<{ tag: MoonPackedTag | null; sessions: MoonPackedSession[]; characters: MoonPackedCharacter[] }> {
		const tag = await this.tagRepo.findOneBy({ id: opts.tagId, userId: opts.ownerId });
		if (!tag) return { tag: null, sessions: [], characters: [] };

		const [sessions, characters] = await Promise.all([
			this.listSessions({
				ownerId: opts.ownerId,
				viewer: opts.viewer,
				entryType: 'all',
				tagId: tag.id,
				sort: 'played_desc',
				limit: 200,
			}),
			this.listCharacters({
				ownerId: opts.ownerId,
				viewer: opts.viewer,
				tagId: tag.id,
				sort: 'created_desc',
				limit: 200,
			}),
		]);

		const isOwner = opts.viewer?.id === opts.ownerId;
		if (!isOwner && sessions.length === 0 && characters.length === 0) {
			return { tag: null, sessions: [], characters: [] };
		}

		return {
			tag: this.packTag(tag),
			sessions,
			characters,
		};
	}
}
