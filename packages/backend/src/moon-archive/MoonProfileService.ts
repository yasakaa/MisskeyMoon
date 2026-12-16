/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { DataSource, In, IsNull, MoreThanOrEqual, type Repository } from 'typeorm';
import { DI } from '@/di-symbols.js';
import { DriveFileEntityService } from '@/core/entities/DriveFileEntityService.js';
import { ApiError } from '@/server/api/error.js';
import { MiUser } from '@/models/User.js';
import { MiUserProfile } from '@/models/UserProfile.js';
import { MiDriveFile } from '@/models/DriveFile.js';
import { MoonCalendar, type MoonArchiveVisibility } from '@/models/moon-archive/MoonCalendar.js';
import { MoonSession, type MoonExternalUrl } from '@/models/moon-archive/MoonSession.js';
import { MoonSessionSchedule } from '@/models/moon-archive/MoonSessionSchedule.js';
import { MoonCharacter } from '@/models/moon-archive/MoonCharacter.js';
import { MoonCushion } from '@/models/moon-archive/MoonCushion.js';
import {
	MoonProfile,
	type MoonArchiveColorMode,
	type MoonArchiveLayoutPreset,
	type MoonArchiveThemeConfig,
	type MoonProfileSection,
} from '@/models/moon-archive/MoonProfile.js';
import type { MiLocalUser } from '@/models/User.js';
import {
	canViewMoonArchiveVisibility,
	resolveEffectiveVisibility,
	sanitizeExternalUrls,
	sanitizeHexColor,
} from './moon-archive-formatter.js';

export const MOON_PROFILE_LIMITS = {
	maxDisplayTitleLength: 128,
	maxSubtitleLength: 256,
	maxNoticeLength: 4000,
	maxExternalLinks: 12,
	maxSections: 20,
	maxSectionTitleLength: 100,
	maxSectionBodyLength: 10000,
} as const;

export type MoonProfileUpcomingItem = {
	scheduleId: string;
	sessionId: string;
	scenarioTitle: string;
	system: string;
	entryType: 'memo' | 'trpg';
	label: string | null;
	startAt: string;
	endAt: string | null;
	allDay: boolean;
	calendarColor: string | null;
};

export type MoonProfileCounts = {
	doneSessions: number;
	plannedSessions: number;
	characters: number;
	cushions: number;
};

export type MoonPackedProfile = {
	userId: string;
	exists: boolean;
	profileAccessible: boolean;
	owner: {
		id: string;
		username: string;
		name: string | null;
		avatarUrl: string | null;
		bannerUrl: string | null;
	};
	visibility: MoonArchiveVisibility;
	displayTitle: string | null;
	subtitle: string | null;
	noticeText: string | null;
	bannerFileId: string | null;
	bannerUrl: string | null;
	accentColor: string | null;
	themeConfig: MoonArchiveThemeConfig;
	externalLinks: MoonExternalUrl[];
	sections: MoonProfileSection[];
	showSnsLink: boolean;
	showCalendar: boolean;
	showCharacters: boolean;
	showSessions: boolean;
	showPlannedSessions: boolean;
	showCushions: boolean;
	showSnsProfileWidget: boolean;
	updatedAt: string | null;
	upcomingSchedules?: MoonProfileUpcomingItem[];
	counts?: MoonProfileCounts;
};

export type MoonPublicProfileOgpData = {
	userId: string;
	displayTitle: string;
	description: string;
	bannerUrl: string | null;
	owner: {
		id: string;
		username: string;
		name: string | null;
		avatarUrl: string | null;
	};
	profile: MiUserProfile | null;
};

export function sanitizeThemeConfig(raw: unknown, fallbackAccent?: string | null): MoonArchiveThemeConfig {
	const rec = (raw && typeof raw === 'object') ? (raw as Record<string, unknown>) : {};
	const accent = sanitizeHexColor(typeof rec.accent === 'string' ? rec.accent : fallbackAccent ?? null);
	const bg = sanitizeHexColor(typeof rec.bg === 'string' ? rec.bg : null);
	const panel = sanitizeHexColor(typeof rec.panel === 'string' ? rec.panel : null);
	const fg = sanitizeHexColor(typeof rec.fg === 'string' ? rec.fg : null);
	const divider = sanitizeHexColor(typeof rec.divider === 'string' ? rec.divider : null);
	const colorMode: MoonArchiveColorMode =
		rec.colorMode === 'full' ? 'full'
		: rec.colorMode === 'accent' ? 'accent'
		: rec.colorMode === 'site' ? 'site'
		: (accent ? 'accent' : 'site');
	const layoutPreset: MoonArchiveLayoutPreset =
		rec.layoutPreset === 'editorial' ? 'editorial'
		: rec.layoutPreset === 'minimal' ? 'minimal'
		: 'standard';
	const themeName = typeof rec.themeName === 'string' ? rec.themeName.trim().slice(0, 64) || null : null;
	const base = rec.base === 'light' || rec.base === 'dark' ? rec.base : null;
	return {
		colorMode,
		layoutPreset,
		themeName,
		base,
		accent,
		bg,
		panel,
		fg,
		divider,
	};
}

export function sanitizeProfileSections(raw: unknown): MoonProfileSection[] {
	if (!Array.isArray(raw)) return [];
	const out: MoonProfileSection[] = [];
	const seenIds = new Set<string>();
	for (let i = 0; i < raw.length && out.length < MOON_PROFILE_LIMITS.maxSections; i++) {
		const item = raw[i];
		if (!item || typeof item !== 'object') continue;
		const rec = item as Record<string, unknown>;
		const title = typeof rec.title === 'string'
			? rec.title.trim().slice(0, MOON_PROFILE_LIMITS.maxSectionTitleLength)
			: '';
		const body = typeof rec.body === 'string'
			? rec.body.slice(0, MOON_PROFILE_LIMITS.maxSectionBodyLength)
			: '';
		if (!title && !body.trim()) continue;
		const rawId = typeof rec.id === 'string' ? rec.id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) : '';
		let idVal = rawId || `sec-${out.length + 1}`;
		while (seenIds.has(idVal)) {
			idVal = `sec-${out.length + 1}-${seenIds.size}`;
		}
		seenIds.add(idVal);
		out.push({
			id: idVal,
			title: title || `Section ${out.length + 1}`,
			body,
			defaultOpen: rec.defaultOpen === undefined ? true : Boolean(rec.defaultOpen),
			layout: rec.layout === 'half' ? 'half' : 'full',
		});
	}
	return out;
}

@Injectable()
export class MoonProfileService {
	private profileRepo: Repository<MoonProfile>;
	private sessionRepo: Repository<MoonSession>;
	private scheduleRepo: Repository<MoonSessionSchedule>;
	private calendarRepo: Repository<MoonCalendar>;
	private characterRepo: Repository<MoonCharacter>;
	private cushionRepo: Repository<MoonCushion>;

	constructor(
		@Inject(DI.db) private db: DataSource,
		private driveFileEntityService: DriveFileEntityService,
	) {
		this.profileRepo = this.db.getRepository(MoonProfile);
		this.sessionRepo = this.db.getRepository(MoonSession);
		this.scheduleRepo = this.db.getRepository(MoonSessionSchedule);
		this.calendarRepo = this.db.getRepository(MoonCalendar);
		this.characterRepo = this.db.getRepository(MoonCharacter);
		this.cushionRepo = this.db.getRepository(MoonCushion);
	}

	private fail(code: string, message: string, id: string, httpStatusCode = 400): never {
		throw new ApiError({
			message,
			code,
			id,
			httpStatusCode,
		});
	}

	private async resolveUserFileUrls(fileIds: (string | null | undefined)[]): Promise<Map<string, string>> {
		const unique = [...new Set(fileIds.filter((x): x is string => Boolean(x)))];
		if (unique.length === 0) return new Map();
		const files = await this.db.getRepository(MiDriveFile).findBy({ id: In(unique) });
		return new Map(files.map(f => [f.id, this.driveFileEntityService.getPublicUrl(f)]));
	}

	private async loadWidgetSummary(ownerId: string, viewer: MiLocalUser | null): Promise<{
		upcomingSchedules: MoonProfileUpcomingItem[];
		counts: MoonProfileCounts;
	}> {
		const isOwner = viewer?.id === ownerId;
		const [calendars, sessions, characters, cushions] = await Promise.all([
			this.calendarRepo.findBy({ userId: ownerId }),
			this.sessionRepo.find({
				where: { userId: ownerId },
				select: { id: true, calendarId: true, visibility: true, status: true, entryType: true, scenarioTitle: true, system: true },
			}),
			this.characterRepo.find({
				where: { userId: ownerId },
				select: { id: true, visibility: true },
			}),
			this.cushionRepo.find({
				where: { userId: ownerId },
				select: { id: true, accessMode: true },
			}),
		]);

		const calMap = new Map(calendars.map(c => [c.id, c]));
		const visibleSessions = new Map<string, { session: MoonSession; color: string | null }>();
		let doneSessions = 0;
		let plannedSessions = 0;

		for (const s of sessions) {
			const cal = s.calendarId ? calMap.get(s.calendarId) ?? null : null;
			const effVis = resolveEffectiveVisibility(s.visibility, cal?.visibility ?? null);
			if (!canViewMoonArchiveVisibility(effVis, ownerId, viewer)) continue;
			visibleSessions.set(s.id, { session: s, color: cal?.color ?? null });
			if (s.entryType !== 'memo') {
				if (s.status === 'done') doneSessions++;
				else if (s.status === 'planned' || s.status === 'ongoing') plannedSessions++;
			}
		}

		let visibleCharCount = 0;
		for (const ch of characters) {
			if (canViewMoonArchiveVisibility(ch.visibility, ownerId, viewer)) {
				visibleCharCount++;
			}
		}

		let visibleCushionCount = 0;
		for (const c of cushions) {
			if (c.accessMode !== 'private' || isOwner) {
				visibleCushionCount++;
			}
		}

		// Upcoming schedules (from 12h ago to cover ongoing & today's all-day events)
		const upcomingSchedules: MoonProfileUpcomingItem[] = [];
		if (visibleSessions.size > 0) {
			const cutoff = new Date(Date.now() - 12 * 60 * 60 * 1000);
			const rawSchedules = await this.scheduleRepo.find({
				where: {
					userId: ownerId,
					startAt: MoreThanOrEqual(cutoff),
				},
				order: { startAt: 'ASC' },
				take: 40,
			});

			for (const sc of rawSchedules) {
				const entry = visibleSessions.get(sc.sessionId);
				if (!entry) continue;
				upcomingSchedules.push({
					scheduleId: sc.id,
					sessionId: entry.session.id,
					scenarioTitle: entry.session.scenarioTitle,
					system: entry.session.system,
					entryType: entry.session.entryType,
					label: sc.label ?? null,
					startAt: sc.startAt.toISOString(),
					endAt: sc.endAt ? sc.endAt.toISOString() : null,
					allDay: sc.allDay,
					calendarColor: entry.color,
				});
				if (upcomingSchedules.length >= 6) break;
			}
		}

		return {
			upcomingSchedules,
			counts: {
				doneSessions,
				plannedSessions,
				characters: visibleCharCount,
				cushions: visibleCushionCount,
			},
		};
	}

	public async showProfile(opts: {
		ownerId: string;
		viewer: MiLocalUser | null;
		includeWidgetData?: boolean;
	}): Promise<MoonPackedProfile> {
		const owner = await this.db.getRepository(MiUser).findOne({
			where: { id: opts.ownerId },
			select: { id: true, username: true, name: true, host: true, avatarId: true, bannerId: true },
		});
		if (!owner || owner.host != null) {
			this.fail('NO_SUCH_USER', 'No such local user.', '2a494390-70a9-45ad-9e24-2d8a6423a801', 404);
		}

		const row = await this.profileRepo.findOneBy({ userId: owner.id });
		const visibility: MoonArchiveVisibility = row?.visibility ?? 'public';
		const profileAccessible = canViewMoonArchiveVisibility(visibility, owner.id, opts.viewer);

		// When fetching the full profile page directly, enforce strict 404 on private/local-restricted profiles
		if (!profileAccessible && !opts.includeWidgetData) {
			this.fail('NO_SUCH_PROFILE', 'Profile not found or not accessible.', '2a494390-70a9-45ad-9e24-2d8a6423a802', 404);
		}

		const fileUrlMap = await this.resolveUserFileUrls([
			owner.avatarId,
			owner.bannerId,
			profileAccessible ? row?.bannerFileId : null,
		]);

		const ownerPacked = {
			id: owner.id,
			username: owner.username,
			name: owner.name ?? null,
			avatarUrl: owner.avatarId ? (fileUrlMap.get(owner.avatarId) ?? null) : null,
			bannerUrl: owner.bannerId ? (fileUrlMap.get(owner.bannerId) ?? null) : null,
		};

		const widgetData = opts.includeWidgetData
			? await this.loadWidgetSummary(owner.id, opts.viewer)
			: null;

		const normalizedTheme = sanitizeThemeConfig(row?.themeConfig, row?.accentColor ?? null);

		if (!profileAccessible) {
			return {
				userId: owner.id,
				exists: Boolean(row),
				profileAccessible: false,
				owner: ownerPacked,
				visibility,
				displayTitle: null,
				subtitle: null,
				noticeText: null,
				bannerFileId: null,
				bannerUrl: null,
				accentColor: normalizedTheme.accent,
				themeConfig: normalizedTheme,
				externalLinks: [],
				sections: [],
				showSnsLink: true,
				showCalendar: true,
				showCharacters: true,
				showSessions: true,
				showPlannedSessions: true,
				showCushions: true,
				showSnsProfileWidget: row?.showSnsProfileWidget ?? true,
				updatedAt: null,
				...(widgetData ?? {}),
			};
		}

		const customBannerUrl = row?.bannerFileId ? (fileUrlMap.get(row.bannerFileId) ?? null) : null;

		return {
			userId: owner.id,
			exists: Boolean(row),
			profileAccessible: true,
			owner: ownerPacked,
			visibility,
			displayTitle: row?.displayTitle ?? null,
			subtitle: row?.subtitle ?? null,
			noticeText: row?.noticeText ?? null,
			bannerFileId: row?.bannerFileId ?? null,
			bannerUrl: customBannerUrl ?? ownerPacked.bannerUrl,
			accentColor: normalizedTheme.accent,
			themeConfig: normalizedTheme,
			externalLinks: row?.externalLinks ?? [],
			sections: row?.sections ?? [],
			showSnsLink: row?.showSnsLink ?? true,
			showCalendar: row?.showCalendar ?? true,
			showCharacters: row?.showCharacters ?? true,
			showSessions: row?.showSessions ?? true,
			showPlannedSessions: row?.showPlannedSessions ?? true,
			showCushions: row?.showCushions ?? true,
			showSnsProfileWidget: row?.showSnsProfileWidget ?? true,
			updatedAt: row ? row.updatedAt.toISOString() : null,
			...(widgetData ?? {}),
		};
	}

	public async updateProfile(me: MiLocalUser, input: {
		visibility?: MoonArchiveVisibility;
		displayTitle?: string | null;
		subtitle?: string | null;
		noticeText?: string | null;
		bannerFileId?: string | null;
		accentColor?: string | null;
		themeConfig?: Partial<MoonArchiveThemeConfig> | null;
		externalLinks?: MoonExternalUrl[];
		sections?: MoonProfileSection[];
		showSnsLink?: boolean;
		showCalendar?: boolean;
		showCharacters?: boolean;
		showSessions?: boolean;
		showPlannedSessions?: boolean;
		showCushions?: boolean;
		showSnsProfileWidget?: boolean;
	}): Promise<MoonPackedProfile> {
		let bannerFileId: string | null | undefined = input.bannerFileId;
		if (bannerFileId) {
			const owned = await this.db.getRepository(MiDriveFile).findOneBy({ id: bannerFileId, userId: me.id });
			if (!owned) {
				this.fail('NO_SUCH_FILE', 'Drive file not found or not owned by user.', '2a494390-70a9-45ad-9e24-2d8a6423a803');
			}
		} else if (bannerFileId === '') {
			bannerFileId = null;
		}

		const now = new Date();
		const existing = await this.profileRepo.findOneBy({ userId: me.id });
		const entity = existing ?? Object.assign(new MoonProfile(), {
			userId: me.id,
			visibility: 'public' as MoonArchiveVisibility,
			displayTitle: null,
			subtitle: null,
			noticeText: null,
			bannerFileId: null,
			accentColor: null,
			themeConfig: {},
			externalLinks: [],
			sections: [],
			showSnsLink: true,
			showCalendar: true,
			showCharacters: true,
			showSessions: true,
			showPlannedSessions: true,
			showCushions: true,
			showSnsProfileWidget: true,
			createdAt: now,
			updatedAt: now,
		});

		if (input.visibility !== undefined) entity.visibility = input.visibility;
		if (input.displayTitle !== undefined) {
			entity.displayTitle = input.displayTitle?.trim().slice(0, MOON_PROFILE_LIMITS.maxDisplayTitleLength) || null;
		}
		if (input.subtitle !== undefined) {
			entity.subtitle = input.subtitle?.trim().slice(0, MOON_PROFILE_LIMITS.maxSubtitleLength) || null;
		}
		if (input.noticeText !== undefined) {
			entity.noticeText = input.noticeText?.trim().slice(0, MOON_PROFILE_LIMITS.maxNoticeLength) || null;
		}
		if (bannerFileId !== undefined) {
			entity.bannerFileId = bannerFileId;
		}
		if (input.accentColor !== undefined) {
			entity.accentColor = input.accentColor ? sanitizeHexColor(input.accentColor) : null;
		}
		if (input.themeConfig !== undefined) {
			const sanitized = sanitizeThemeConfig(input.themeConfig, entity.accentColor);
			entity.themeConfig = sanitized;
			entity.accentColor = sanitized.accent;
		} else if (input.accentColor !== undefined) {
			const sanitized = sanitizeThemeConfig({ ...(entity.themeConfig ?? {}), accent: entity.accentColor }, entity.accentColor);
			entity.themeConfig = sanitized;
		}
		if (input.externalLinks !== undefined) {
			entity.externalLinks = sanitizeExternalUrls(input.externalLinks).slice(0, MOON_PROFILE_LIMITS.maxExternalLinks);
		}
		if (input.sections !== undefined) {
			entity.sections = sanitizeProfileSections(input.sections);
		}
		if (input.showSnsLink !== undefined) entity.showSnsLink = Boolean(input.showSnsLink);
		if (input.showCalendar !== undefined) entity.showCalendar = Boolean(input.showCalendar);
		if (input.showCharacters !== undefined) entity.showCharacters = Boolean(input.showCharacters);
		if (input.showSessions !== undefined) entity.showSessions = Boolean(input.showSessions);
		if (input.showPlannedSessions !== undefined) entity.showPlannedSessions = Boolean(input.showPlannedSessions);
		if (input.showCushions !== undefined) entity.showCushions = Boolean(input.showCushions);
		if (input.showSnsProfileWidget !== undefined) entity.showSnsProfileWidget = Boolean(input.showSnsProfileWidget);
		entity.updatedAt = now;

		await this.profileRepo.save(entity);
		return await this.showProfile({ ownerId: me.id, viewer: me, includeWidgetData: false });
	}

	public async getPublicProfileOgpData(username: string): Promise<MoonPublicProfileOgpData | null> {
		const owner = await this.db.getRepository(MiUser).findOne({
			where: { usernameLower: username.toLowerCase(), host: IsNull() },
			select: { id: true, username: true, name: true, avatarId: true, bannerId: true },
		});
		if (!owner) return null;

		const row = await this.profileRepo.findOneBy({ userId: owner.id });
		if (!row || row.visibility !== 'public') return null;

		const [fileUrlMap, userProfile] = await Promise.all([
			this.resolveUserFileUrls([owner.avatarId, owner.bannerId, row.bannerFileId]),
			this.db.getRepository(MiUserProfile).findOneBy({ userId: owner.id }),
		]);

		const avatarUrl = owner.avatarId ? (fileUrlMap.get(owner.avatarId) ?? null) : null;
		const bannerUrl = (row.bannerFileId ? fileUrlMap.get(row.bannerFileId) : null)
			?? (owner.bannerId ? fileUrlMap.get(owner.bannerId) : null)
			?? avatarUrl;

		const displayTitle = row.displayTitle || `${owner.name || `@${owner.username}`} - TRPG Profile`;
		const rawDesc = row.subtitle || row.noticeText || '';
		const description = rawDesc.replace(/\s+/g, ' ').trim().slice(0, 200);

		return {
			userId: owner.id,
			displayTitle,
			description,
			bannerUrl,
			owner: {
				id: owner.id,
				username: owner.username,
				name: owner.name ?? null,
				avatarUrl,
			},
			profile: userProfile ?? null,
		};
	}
}
