/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import * as Redis from 'ioredis';
import { DataSource, In } from 'typeorm';
import { DI } from '@/di-symbols.js';
import type { Config } from '@/config.js';
import Logger from '@/logger.js';
import { NotificationService } from '@/core/NotificationService.js';
import { DriveFileEntityService } from '@/core/entities/DriveFileEntityService.js';
import { ApiError } from '@/server/api/error.js';
import { MiDriveFile } from '@/models/DriveFile.js';
import type { MiLocalUser, MiUser } from '@/models/User.js';
import { MoonCalendar, type MoonArchiveVisibility } from '@/models/moon-archive/MoonCalendar.js';
import { MoonCharacter } from '@/models/moon-archive/MoonCharacter.js';
import { MoonCushion } from '@/models/moon-archive/MoonCushion.js';
import { MoonCushionLink } from '@/models/moon-archive/MoonCushionLink.js';
import { MoonSession, type MoonLinkedFediUser, type MoonSessionEntryType, type MoonSessionParticipant } from '@/models/moon-archive/MoonSession.js';
import { MoonSessionSchedule } from '@/models/moon-archive/MoonSessionSchedule.js';
import { MoonArchiveService } from './MoonArchiveService.js';
import { canViewMoonArchiveVisibility, resolveEffectiveVisibility } from './moon-archive-formatter.js';
import {
	buildCharactersCsv,
	buildIcsCalendar,
	buildOfflineArchiveHtml,
	buildSessionsCsv,
	expandCharacterBirthdaysInRange,
	type MoonExpandedBirthday,
	type MoonExportCushionItem,
	type MoonIcsBirthdayItem,
	type MoonIcsScheduleItem,
} from './moon-calendar-export.js';

export type MoonCalendarScheduleEvent = {
	kind: 'schedule' | 'played';
	id: string;
	scheduleId: string | null;
	sessionId: string;
	entryType: MoonSessionEntryType;
	scenarioTitle: string;
	system: string;
	status: string;
	location: string | null;
	isRecurring: boolean;
	label: string | null;
	startAt: string;
	endAt: string | null;
	allDay: boolean;
	calendarId: string | null;
	calendarName: string | null;
	calendarVisibility: MoonArchiveVisibility | null;
	color: string | null;
	playStyle: string;
	participationRole: string;
	visibility: string;
	kp: string | null;
	kpUser: MoonLinkedFediUser | null;
	participants: MoonSessionParticipant[];
	remindMinutesBefore: number[];
};

export type MoonCalendarEventsResult = {
	schedules: MoonCalendarScheduleEvent[];
	birthdays: MoonExpandedBirthday[];
};

export type MoonExportFormat = 'csv_sessions' | 'csv_characters' | 'html_archive' | 'json_backup';

@Injectable()
export class MoonCalendarExportService {
	private logger: Logger;

	constructor(
		@Inject(DI.db) private db: DataSource,
		@Inject(DI.config) private config: Config,
		@Inject(DI.redis) private redisClient: Redis.Redis,
		private moonArchiveService: MoonArchiveService,
		private notificationService: NotificationService,
		private driveFileEntityService: DriveFileEntityService,
	) {
		this.logger = new Logger('moon-calendar', 'magenta');
	}

	private get calendarRepo() { return this.db.getRepository(MoonCalendar); }
	private get sessionRepo() { return this.db.getRepository(MoonSession); }
	private get scheduleRepo() { return this.db.getRepository(MoonSessionSchedule); }
	private get characterRepo() { return this.db.getRepository(MoonCharacter); }
	private get cushionRepo() { return this.db.getRepository(MoonCushion); }
	private get cushionLinkRepo() { return this.db.getRepository(MoonCushionLink); }
	private get driveFileRepo() { return this.db.getRepository(MiDriveFile); }

	public async getCalendarEvents(opts: {
		ownerId: string;
		viewer: MiUser | null | undefined;
		start: string;
		end: string;
		calendarId?: string | null;
		includeBirthdays?: boolean;
		includeCanceled?: boolean;
	}): Promise<MoonCalendarEventsResult> {
		const isOwner = opts.viewer?.id === opts.ownerId;
		const showCanceled = Boolean(isOwner && opts.includeCanceled);
		const startDate = new Date(opts.start);
		const endDate = new Date(opts.end);
		if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate.getTime() < startDate.getTime()) {
			throw new ApiError({
				message: 'Invalid date range.',
				code: 'INVALID_DATE_RANGE',
				id: '7d13a210-1b4c-48c5-85a7-10dc3782c101',
			});
		}

		// Cap window to 400 days so queries stay bounded
		const maxWindowMs = 400 * 24 * 60 * 60 * 1000;
		const clampedEnd = new Date(Math.min(endDate.getTime(), startDate.getTime() + maxWindowMs));

		const [calendars, schedules] = await Promise.all([
			this.calendarRepo.findBy({ userId: opts.ownerId }),
			this.scheduleRepo.createQueryBuilder('sc')
				.where('sc."userId" = :ownerId', { ownerId: opts.ownerId })
				.andWhere('sc."startAt" <= :end', { end: clampedEnd })
				.andWhere('COALESCE(sc."endAt", sc."startAt") >= :start', { start: startDate })
				.orderBy('sc."startAt"', 'ASC')
				.take(500)
				.getMany(),
		]);

		const calMap = new Map(calendars.map(c => [c.id, c]));
		const schedSessionIds = [...new Set(schedules.map(sc => sc.sessionId))];

		// Also include sessions with playedAt in range that have no explicit schedule rows
		const playedQb = this.sessionRepo.createQueryBuilder('s')
			.where('s."userId" = :ownerId', { ownerId: opts.ownerId })
			.andWhere('s."playedAt" IS NOT NULL')
			.andWhere('s."playedAt" >= :start', { start: startDate })
			.andWhere('s."playedAt" <= :end', { end: clampedEnd })
			.andWhere('s.status NOT IN (:...excluded)', { excluded: showCanceled ? ['want'] : ['canceled', 'want'] })
			.andWhere('NOT EXISTS (SELECT 1 FROM "moon_session_schedule" sc WHERE sc."sessionId" = s.id)')
			.orderBy('s."playedAt"', 'ASC')
			.take(500);

		if (opts.calendarId) {
			playedQb.andWhere('s."calendarId" = :calId', { calId: opts.calendarId });
		}

		const [schedSessions, playedOnlySessions] = await Promise.all([
			schedSessionIds.length > 0 ? this.sessionRepo.findBy({ id: In(schedSessionIds) }) : Promise.resolve([]),
			playedQb.getMany(),
		]);

		const sessionMap = new Map(schedSessions.map(s => [s.id, s]));
		const events: MoonCalendarScheduleEvent[] = [];

		for (const sc of schedules) {
			const s = sessionMap.get(sc.sessionId);
			if (!s || s.status === 'want' || (!showCanceled && s.status === 'canceled')) continue;
			if (opts.calendarId && s.calendarId !== opts.calendarId) continue;
			const cal = s.calendarId ? calMap.get(s.calendarId) ?? null : null;
			const effVis = resolveEffectiveVisibility(s.visibility, cal?.visibility ?? null);
			if (!canViewMoonArchiveVisibility(effVis, s.userId, opts.viewer)) continue;

			events.push({
				kind: 'schedule',
				id: `sc:${sc.id}`,
				scheduleId: sc.id,
				sessionId: s.id,
				entryType: s.entryType ?? 'trpg',
				scenarioTitle: s.scenarioTitle,
				system: s.system,
				status: s.status,
				location: s.location ?? null,
				isRecurring: Boolean(s.isRecurring),
				label: sc.label,
				startAt: sc.startAt.toISOString(),
				endAt: sc.endAt ? sc.endAt.toISOString() : null,
				allDay: sc.allDay,
				calendarId: s.calendarId,
				calendarName: cal?.name ?? null,
				calendarVisibility: cal?.visibility ?? null,
				color: cal?.color ?? null,
				playStyle: s.playStyle ?? '',
				participationRole: s.participationRole ?? '',
				visibility: effVis,
				kp: s.kp,
				kpUser: s.kpUser ?? null,
				participants: s.participants ?? [],
				remindMinutesBefore: sc.remindMinutesBefore ?? [],
			});
		}

		for (const s of playedOnlySessions) {
			if (!s.playedAt) continue;
			const cal = s.calendarId ? calMap.get(s.calendarId) ?? null : null;
			const effVis = resolveEffectiveVisibility(s.visibility, cal?.visibility ?? null);
			if (!canViewMoonArchiveVisibility(effVis, s.userId, opts.viewer)) continue;

			events.push({
				kind: 'played',
				id: `pl:${s.id}`,
				scheduleId: null,
				sessionId: s.id,
				entryType: s.entryType ?? 'trpg',
				scenarioTitle: s.scenarioTitle,
				system: s.system,
				status: s.status,
				location: s.location ?? null,
				isRecurring: Boolean(s.isRecurring),
				label: null,
				startAt: s.playedAt.toISOString(),
				endAt: s.playedEndAt ? s.playedEndAt.toISOString() : null,
				allDay: false,
				calendarId: s.calendarId,
				calendarName: cal?.name ?? null,
				calendarVisibility: cal?.visibility ?? null,
				color: cal?.color ?? null,
				playStyle: s.playStyle ?? '',
				participationRole: s.participationRole ?? '',
				visibility: effVis,
				kp: s.kp,
				kpUser: s.kpUser ?? null,
				participants: s.participants ?? [],
				remindMinutesBefore: [],
			});
		}

		events.sort((a, b) => a.startAt.localeCompare(b.startAt));

		let birthdays: MoonExpandedBirthday[] = [];
		if (opts.includeBirthdays !== false) {
			const chars = await this.characterRepo.createQueryBuilder('c')
				.where('c."userId" = :ownerId', { ownerId: opts.ownerId })
				.andWhere('c."showBirthdayOnCalendar" = TRUE')
				.andWhere('c."birthdayMonth" IS NOT NULL')
				.andWhere('c."birthdayDay" IS NOT NULL')
				.getMany();

			const visibleChars = chars.filter(c => canViewMoonArchiveVisibility(c.visibility, c.userId, opts.viewer));
			const avatarIds = [...new Set(visibleChars.map(c => c.iconFileId ?? c.avatarFileId).filter((x): x is string => x != null))];
			const avatarFiles = avatarIds.length > 0 ? await this.driveFileRepo.findBy({ id: In(avatarIds) }) : [];
			const avatarMap = new Map(avatarFiles.map(f => [
				f.id,
				this.driveFileEntityService.getThumbnailUrl(f) ?? this.driveFileEntityService.getPublicUrl(f),
			]));

			birthdays = expandCharacterBirthdaysInRange(
				visibleChars.map(c => {
					const thumbId = c.iconFileId ?? c.avatarFileId;
					return {
						id: c.id,
						name: c.name,
						ruby: c.ruby,
						system: c.system,
						themeColor: c.themeColor,
						avatarUrl: thumbId ? (avatarMap.get(thumbId) ?? null) : null,
						birthdayYear: c.birthdayYear,
						birthdayMonth: c.birthdayMonth,
						birthdayDay: c.birthdayDay,
					};
				}),
				startDate,
				clampedEnd,
			);
		}

		return { schedules: events, birthdays };
	}

	public async generateIcsByToken(token: string, includeBirthdays = false): Promise<{ filename: string; content: string } | null> {
		const cleanToken = token.trim();
		if (!cleanToken || cleanToken.length > 64) return null;

		const cal = await this.calendarRepo.findOneBy({ icalToken: cleanToken });
		if (!cal) return null;

		const sessions = await this.sessionRepo.createQueryBuilder('s')
			.where('s."userId" = :userId', { userId: cal.userId })
			.andWhere('s."calendarId" = :calId', { calId: cal.id })
			.andWhere('s.status NOT IN (:...excluded)', { excluded: ['canceled', 'want'] })
			.getMany();

		const sessionIds = sessions.map(s => s.id);
		const schedules = sessionIds.length > 0
			? await this.scheduleRepo.findBy({ sessionId: In(sessionIds) })
			: [];

		const schedulesBySession = new Map<string, MoonSessionSchedule[]>();
		for (const sc of schedules) {
			const list = schedulesBySession.get(sc.sessionId) ?? [];
			list.push(sc);
			schedulesBySession.set(sc.sessionId, list);
		}

		const icsEvents: MoonIcsScheduleItem[] = [];
		const baseUrl = this.config.url.replace(/\/$/, '');

		for (const s of sessions) {
			const scList = schedulesBySession.get(s.id) ?? [];
			const descLines = [
				s.system ? `システム: ${s.system}` : null,
				s.kp ? `KP/GM: ${s.kp}` : null,
				s.outcome ? `結果: ${s.outcome}` : null,
				s.comment ? s.comment.slice(0, 500) : null,
			].filter((x): x is string => Boolean(x));

			if (scList.length > 0) {
				for (const sc of scList) {
					const prefix = s.system ? `[${s.system}] ` : '';
					const suffix = sc.label ? ` (${sc.label})` : '';
					icsEvents.push({
						uid: `moon-sc-${sc.id}@${this.config.host}`,
						summary: `${prefix}${s.scenarioTitle}${suffix}`,
						location: s.location,
						description: descLines.join('\n'),
						url: `${baseUrl}/moon/sessions/${s.id}`,
						startAt: sc.startAt,
						endAt: sc.endAt,
						allDay: sc.allDay,
						remindMinutesBefore: sc.remindMinutesBefore ?? [],
					});
				}
			} else if (s.playedAt) {
				const prefix = s.system ? `[${s.system}] ` : '';
				icsEvents.push({
					uid: `moon-pl-${s.id}@${this.config.host}`,
					summary: `${prefix}${s.scenarioTitle}`,
					location: s.location,
					description: descLines.join('\n'),
					url: `${baseUrl}/moon/sessions/${s.id}`,
					startAt: s.playedAt,
					endAt: s.playedEndAt,
					allDay: false,
				});
			}
		}

		const icsBirthdays: MoonIcsBirthdayItem[] = [];
		if (includeBirthdays) {
			const allowedCharVis: MoonArchiveVisibility[] = cal.visibility === 'private'
				? ['public', 'local', 'private']
				: cal.visibility === 'local'
					? ['public', 'local']
					: ['public'];
			const chars = await this.characterRepo.createQueryBuilder('c')
				.where('c."userId" = :userId', { userId: cal.userId })
				.andWhere('c."showBirthdayOnCalendar" = TRUE')
				.andWhere('c."birthdayMonth" IS NOT NULL')
				.andWhere('c."birthdayDay" IS NOT NULL')
				.andWhere('c.visibility IN (:...allowedCharVis)', { allowedCharVis })
				.getMany();

			for (const c of chars) {
				if (c.birthdayMonth == null || c.birthdayDay == null) continue;
				icsBirthdays.push({
					uid: `moon-bday-${c.id}@${this.config.host}`,
					characterName: c.name,
					system: c.system,
					url: `${baseUrl}/moon/characters/${c.id}`,
					month: c.birthdayMonth,
					day: c.birthdayDay,
				});
			}
		}

		const content = buildIcsCalendar({
			calendarName: cal.name,
			events: icsEvents,
			birthdays: icsBirthdays,
		});

		const safeName = cal.name.replace(/[^\w\u3040-\u30ff\u4e00-\u9faf-]+/g, '_').slice(0, 64) || 'moon-calendar';
		return {
			filename: `${safeName}.ics`,
			content,
		};
	}

	public async exportOwnerArchive(me: MiLocalUser, format: MoonExportFormat): Promise<{
		filename: string;
		mimeType: string;
		content: string;
	}> {
		const fetchAllSessions = async () => {
			const all = [];
			for (let offset = 0; offset < 2000; offset += 200) {
				const chunk = await this.moonArchiveService.listSessions({
					ownerId: me.id,
					viewer: me,
					entryType: 'all',
					limit: 200,
					offset,
				});
				all.push(...chunk);
				if (chunk.length < 200) break;
			}
			return all;
		};
		const fetchAllCharacters = async () => {
			const all = [];
			for (let offset = 0; offset < 600; offset += 200) {
				const chunk = await this.moonArchiveService.listCharacters({
					ownerId: me.id,
					viewer: me,
					limit: 200,
					offset,
				});
				all.push(...chunk);
				if (chunk.length < 200) break;
			}
			return all;
		};

		const fetchAllCushions = async (): Promise<MoonExportCushionItem[]> => {
			const rows = await this.cushionRepo.find({
				where: { userId: me.id },
				order: { createdAt: 'DESC' },
			});
			if (rows.length === 0) return [];
			const links = await this.cushionLinkRepo.find({
				where: { cushionId: In(rows.map(r => r.id)) },
			});
			const sessByCushion = new Map<string, string[]>();
			const charByCushion = new Map<string, string[]>();
			for (const l of links) {
				if (l.targetType === 'session') {
					const arr = sessByCushion.get(l.cushionId) ?? [];
					arr.push(l.targetId);
					sessByCushion.set(l.cushionId, arr);
				} else if (l.targetType === 'character') {
					const arr = charByCushion.get(l.cushionId) ?? [];
					arr.push(l.targetId);
					charByCushion.set(l.cushionId, arr);
				}
			}
			return rows.map(c => ({
				id: c.id,
				accessMode: c.accessMode,
				title: c.title,
				cautionText: c.cautionText,
				passwordHint: c.passwordHint,
				maskedPreview: c.maskedPreview,
				bodyMarkdown: c.bodyMarkdown,
				mediaFileIds: c.mediaFileIds ?? [],
				linkedSessionIds: sessByCushion.get(c.id) ?? [],
				linkedCharacterIds: charByCushion.get(c.id) ?? [],
				createdAt: c.createdAt.toISOString(),
				updatedAt: c.updatedAt.toISOString(),
			}));
		};

		const [sessions, characters, calendars, tags, templates, cushions] = await Promise.all([
			fetchAllSessions(),
			fetchAllCharacters(),
			this.moonArchiveService.listCalendars(me.id, me),
			this.moonArchiveService.listTags(me.id, me),
			this.moonArchiveService.listTemplates(me),
			fetchAllCushions(),
		]);

		const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
		const ownerLabel = me.name || `@${me.username}`;

		switch (format) {
			case 'csv_sessions':
				return {
					filename: `trpg-sessions-${me.username}-${dateStamp}.csv`,
					mimeType: 'text/csv; charset=utf-8',
					content: buildSessionsCsv(sessions),
				};
			case 'csv_characters':
				return {
					filename: `trpg-characters-${me.username}-${dateStamp}.csv`,
					mimeType: 'text/csv; charset=utf-8',
					content: buildCharactersCsv(characters),
				};
			case 'html_archive':
				return {
					filename: `trpg-archive-${me.username}-${dateStamp}.html`,
					mimeType: 'text/html; charset=utf-8',
					content: buildOfflineArchiveHtml({
						ownerName: ownerLabel,
						exportedAt: new Date(),
						sessions,
						characters,
						cushions,
					}),
				};
			case 'json_backup':
				return {
					filename: `trpg-backup-${me.username}-${dateStamp}.json`,
					mimeType: 'application/json; charset=utf-8',
					content: JSON.stringify({
						exportedAt: new Date().toISOString(),
						version: 2,
						owner: { id: me.id, username: me.username, name: me.name },
						calendars,
						tags,
						templates,
						sessions,
						characters,
						cushions,
					}, null, 2),
				};
		}
	}

	private formatOffsetLabel(mins: number): string {
		if (mins <= 0) return 'まもなく開始';
		if (mins % 1440 === 0) return `${mins / 1440}日前`;
		if (mins % 60 === 0) return `${mins / 60}時間前`;
		return `${mins}分前`;
	}

	/**
	 * 5分ごとの定期ジョブから呼ばれ、卓予定リマインドとキャラクター誕生日通知を重複なく配信する。
	 */
	public async runReminderTick(now: Date = new Date()): Promise<{ scheduleSent: number; birthdaySent: number }> {
		let scheduleSent = 0;
		let birthdaySent = 0;

		// 1. Session schedule reminders (cover full 14-day max remindMinutesBefore)
		const windowStart = new Date(now.getTime() - 10 * 60 * 1000);
		const windowEnd = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);

		const candidates = await this.scheduleRepo.createQueryBuilder('sc')
			.where('sc."startAt" >= :windowStart', { windowStart })
			.andWhere('sc."startAt" <= :windowEnd', { windowEnd })
			.andWhere('cardinality(sc."remindMinutesBefore") > 0')
			.getMany();

		if (candidates.length > 0) {
			const sessionIds = [...new Set(candidates.map(c => c.sessionId))];
			const sessions = await this.sessionRepo.findBy({ id: In(sessionIds) });
			const sessionMap = new Map(sessions.map(s => [s.id, s]));

			for (const sc of candidates) {
				const session = sessionMap.get(sc.sessionId);
				if (!session || session.status === 'canceled' || session.status === 'want' || session.status === 'done') continue;

				const alreadySent = new Set(sc.remindedOffsets ?? []);
				const dueOffsets: number[] = [];
				const staleOffsets: number[] = [];

				for (const mins of (sc.remindMinutesBefore ?? [])) {
					if (alreadySent.has(mins)) continue;
					const fireAt = sc.startAt.getTime() - mins * 60 * 1000;
					const delayMs = now.getTime() - fireAt;
					if (delayMs >= 0) {
						if (delayMs > 60 * 60 * 1000) {
							staleOffsets.push(mins);
						} else {
							dueOffsets.push(mins);
						}
					}
				}

				if (dueOffsets.length === 0 && staleOffsets.length === 0) continue;

				const sentOffsets: number[] = [];
				if (dueOffsets.length > 0) {
					const jst = new Date(sc.startAt.getTime() + 9 * 60 * 60 * 1000);
					const timeStr = sc.allDay
						? `${jst.getUTCMonth() + 1}/${jst.getUTCDate()} (終日)`
						: `${jst.getUTCMonth() + 1}/${jst.getUTCDate()} ${String(jst.getUTCHours()).padStart(2, '0')}:${String(jst.getUTCMinutes()).padStart(2, '0')}`;

					for (const mins of dueOffsets) {
						const prefix = session.system ? `[${session.system}] ` : '';
						const labelPart = sc.label ? ` (${sc.label})` : '';
						const locPart = session.location ? `\n場所/URL: ${session.location}` : '';
						const body = `${prefix}${session.scenarioTitle}${labelPart}\n予定: ${timeStr}（${this.formatOffsetLabel(mins)}）${locPart}`;

						try {
							this.notificationService.createNotification(sc.userId, 'app', {
								customHeader: session.entryType === 'trpg' ? '🎲 TRPG 予定リマインダー' : '📅 予定リマインダー',
								customBody: body,
								customIcon: null,
								appAccessTokenId: null,
							});
							sentOffsets.push(mins);
							scheduleSent++;
						} catch (err) {
							this.logger.warn(`Failed to send MoonArchive reminder schedule=${sc.id} offset=${mins}: ${err instanceof Error ? err.message : String(err)}`);
						}
					}
				}

				const toMark = [...sentOffsets, ...staleOffsets];
				if (toMark.length > 0) {
					const nextReminded = [...new Set([...(sc.remindedOffsets ?? []), ...toMark])];
					await this.scheduleRepo.update(sc.id, { remindedOffsets: nextReminded });
				}
			}
		}

		// 2. Character birthday notifications (JST date, once per character per year via Redis NX)
		const jstNow = new Date(now.getTime() + 9 * 60 * 60 * 1000);
		const jstYear = jstNow.getUTCFullYear();
		const jstMonth = jstNow.getUTCMonth() + 1;
		const jstDay = jstNow.getUTCDate();

		const birthdayChars = await this.characterRepo.createQueryBuilder('c')
			.where('c."notifyBirthday" = TRUE')
			.andWhere('c."birthdayMonth" = :month', { month: jstMonth })
			.andWhere('c."birthdayDay" = :day', { day: jstDay })
			.getMany();

		for (const ch of birthdayChars) {
			const dedupKey = `moon:bdayNotified:${ch.id}:${jstYear}`;
			const acquired = await this.redisClient.set(dedupKey, '1', 'EX', 48 * 60 * 60, 'NX');
			if (acquired !== 'OK') continue;

			const sysPart = ch.system ? `（${ch.system}）` : '';
			this.notificationService.createNotification(ch.userId, 'app', {
				customHeader: '🎂 キャラクター誕生日',
				customBody: `本日 ${jstMonth}月${jstDay}日 は「${ch.name}」${sysPart} の誕生日です！`,
				customIcon: null,
				appAccessTokenId: null,
			});
			birthdaySent++;
		}

		if (scheduleSent > 0 || birthdaySent > 0) {
			this.logger.info(`Sent MoonArchive reminders: schedules=${scheduleSent}, birthdays=${birthdaySent}`);
		}

		return { scheduleSent, birthdaySent };
	}
}
