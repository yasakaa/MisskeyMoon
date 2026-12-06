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
	canViewMoonArchiveVisibility,
	DEFAULT_MOON_REPORT_TEMPLATE,
	MOON_ARCHIVE_LIMITS,
	renderMoonSessionReportText,
	resolveEffectiveVisibility,
	sanitizeExternalUrls,
	sanitizeParticipants,
} from './moon-archive-formatter.js';

export type MoonScheduleInput = {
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

export type MoonPackedSession = {
	id: string;
	userId: string;
	owner: MoonPackedSessionOwner | null;
	calendarId: string | null;
	visibility: MoonArchiveVisibility;
	effectiveVisibility: MoonArchiveVisibility;
	status: MoonSessionStatus;
	system: string;
	playStyle: MoonSessionPlayStyle;
	participationRole: MoonSessionParticipationRole;
	playedAt: string | null;
	playedEndAt: string | null;
	scenarioTitle: string;
	kp: string | null;
	skp: string | null;
	participants: MoonSessionParticipant[];
	outcome: string | null;
	quote: string | null;
	comment: string | null;
	spoilerComment: string | null;
	memo: string | null;
	externalUrls: MoonExternalUrl[];
	coverFileId: string | null;
	coverFile: MoonPackedCoverFile | null;
	noteId: string | null;
	clipId: string | null;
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

	private async assertOwnedDriveFile(userId: string, fileId: string | null | undefined): Promise<string | null> {
		if (!fileId) return null;
		const file = await this.db.getRepository(MiDriveFile).findOneBy({ id: fileId, userId });
		if (!file) this.fail('NO_SUCH_FILE', 'No such file.', '2d9b8421-c22b-499d-b474-d0cb1b2c7c02');
		if (!MOON_ARCHIVE_LIMITS.allowedImageTypes.includes(file.type)) {
			this.fail('UNSUPPORTED_MEDIA_TYPE', 'Only static image files (WebP/PNG/JPEG/AVIF) are allowed; video/audio are not supported.', '7f1a46b2-f0be-47e3-a888-8b2f35a92a20');
		}
		if (file.size > MOON_ARCHIVE_LIMITS.maxImageSizeBytes) {
			this.fail('IMAGE_TOO_LARGE', 'Image file size must be 400KB or smaller.', '6958e5cb-24d9-4d8e-b3db-5f81d1ab8c21');
		}
		return fileId;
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

	private parseSchedules(inputs: MoonScheduleInput[] | undefined, userId: string, sessionId: string): MoonSessionSchedule[] {
		if (!inputs || inputs.length === 0) return [];
		const rows: MoonSessionSchedule[] = [];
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
			const offsets = [...new Set((item.remindMinutesBefore ?? [])
				.filter(n => Number.isInteger(n) && n >= 0 && n <= 60 * 24 * 14))]
				.slice(0, 5);
			rows.push(Object.assign(new MoonSessionSchedule(), {
				id: this.idService.gen(),
				sessionId,
				userId,
				label: item.label?.trim().slice(0, 128) || null,
				startAt,
				endAt,
				allDay: Boolean(item.allDay),
				remindMinutesBefore: offsets,
				remindedOffsets: [],
			}));
		}
		return rows;
	}

	// ---- Tags ----

	public async listTags(ownerId: string, viewer: MiUser | null | undefined): Promise<MoonPackedTag[]> {
		// 非公開タグを漏らさないため、タグ一覧は本人またはローカル閲覧者のみ（public項目があれば将来拡張可）
		if (!viewer || (viewer.id !== ownerId && viewer.host != null)) {
			return [];
		}
		const tags = await this.tagRepo.find({
			where: { userId: ownerId },
			order: { sortOrder: 'ASC', name: 'ASC' },
		});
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

		await this.calendarRepo.save(cal);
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
			defaultVisibility: input.defaultVisibility ?? 'local',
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
		const coverFileIds = [...new Set(sessions.map(s => s.coverFileId).filter((x): x is string => x != null))];
		const ownerIds = [...new Set(sessions.map(s => s.userId))];

		const [calendars, schedules, entityTags, coverFiles, owners] = await Promise.all([
			calendarIds.length > 0 ? this.calendarRepo.findBy({ id: In(calendarIds) }) : Promise.resolve([]),
			this.scheduleRepo.find({ where: { sessionId: In(sessionIds) }, order: { startAt: 'ASC' } }),
			this.entityTagRepo.find({ where: { entityType: 'session', entityId: In(sessionIds) } }),
			coverFileIds.length > 0 ? this.db.getRepository(MiDriveFile).findBy({ id: In(coverFileIds) }) : Promise.resolve([]),
			ownerIds.length > 0 ? this.db.getRepository(MiUser).find({
				where: { id: In(ownerIds) },
				select: { id: true, username: true, name: true },
			}) : Promise.resolve([]),
		]);

		const tagIds = [...new Set(entityTags.map(et => et.tagId))];
		const tags = tagIds.length > 0 ? await this.tagRepo.findBy({ id: In(tagIds) }) : [];

		const calendarMap = new Map(calendars.map(c => [c.id, c]));
		const coverFileMap = new Map(coverFiles.map(f => [f.id, this.packCoverFile(f)]));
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

		const packed: MoonPackedSession[] = [];
		for (const s of sessions) {
			const cal = s.calendarId ? calendarMap.get(s.calendarId) : null;
			const effectiveVisibility = resolveEffectiveVisibility(s.visibility, cal?.visibility ?? null);
			if (!canViewMoonArchiveVisibility(effectiveVisibility, s.userId, viewer)) continue;
			const isOwner = viewer?.id === s.userId;
			packed.push({
				id: s.id,
				userId: s.userId,
				owner: ownerMap.get(s.userId) ?? null,
				calendarId: s.calendarId,
				visibility: s.visibility,
				effectiveVisibility,
				status: s.status,
				system: s.system,
				playStyle: s.playStyle ?? '',
				participationRole: s.participationRole ?? '',
				playedAt: s.playedAt ? s.playedAt.toISOString() : null,
				playedEndAt: s.playedEndAt ? s.playedEndAt.toISOString() : null,
				scenarioTitle: s.scenarioTitle,
				kp: s.kp,
				skp: s.skp,
				participants: s.participants ?? [],
				outcome: s.outcome,
				quote: s.quote,
				comment: s.comment,
				spoilerComment: s.spoilerComment,
				memo: isOwner ? s.memo : null,
				externalUrls: s.externalUrls ?? [],
				coverFileId: s.coverFileId,
				coverFile: s.coverFileId ? (coverFileMap.get(s.coverFileId) ?? null) : null,
				noteId: s.noteId,
				clipId: isOwner ? s.clipId : null,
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

		return {
			id: session.id,
			scenarioTitle: session.scenarioTitle,
			system: session.system,
			outcome: session.outcome,
			quote: session.quote,
			comment: session.comment,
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
		status?: MoonSessionStatus;
		calendarId?: string;
		system?: string;
		playStyle?: MoonSessionPlayStyle;
		participationRole?: MoonSessionParticipationRole;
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
			.take(Math.min(Math.max(opts.limit ?? 50, 1), 200))
			.skip(Math.max(opts.offset ?? 0, 0));

		switch (opts.sort ?? 'played_desc') {
			case 'played_asc':
				qb.orderBy('COALESCE(s."playedAt", s."createdAt")', 'ASC').addOrderBy('s."createdAt"', 'ASC');
				break;
			case 'created_desc':
				qb.orderBy('s."createdAt"', 'DESC');
				break;
			case 'title_asc':
				qb.orderBy('s."scenarioTitle"', 'ASC').addOrderBy('COALESCE(s."playedAt", s."createdAt")', 'DESC');
				break;
			case 'played_desc':
			default:
				qb.orderBy('COALESCE(s."playedAt", s."createdAt")', 'DESC').addOrderBy('s."createdAt"', 'DESC');
				break;
		}

		if (!isOwner) {
			if (isLocalViewer) {
				qb.andWhere('s.visibility IN (:...vis)', { vis: ['public', 'local'] });
			} else {
				qb.andWhere('s.visibility = :vis', { vis: 'public' });
			}
		}

		if (opts.status) qb.andWhere('s.status = :status', { status: opts.status });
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
		visibility?: MoonArchiveVisibility;
		status?: MoonSessionStatus;
		system?: string;
		playStyle?: MoonSessionPlayStyle;
		participationRole?: MoonSessionParticipationRole;
		playedAt?: string | null;
		playedEndAt?: string | null;
		scenarioTitle: string;
		kp?: string | null;
		skp?: string | null;
		participants?: MoonSessionParticipant[];
		outcome?: string | null;
		quote?: string | null;
		comment?: string | null;
		spoilerComment?: string | null;
		memo?: string | null;
		externalUrls?: MoonExternalUrl[];
		coverFileId?: string | null;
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

		const [calendar, coverFileId, clipId, noteId, tagIds] = await Promise.all([
			this.assertOwnedCalendar(me.id, input.calendarId),
			this.assertOwnedDriveFile(me.id, input.coverFileId),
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
			visibility: input.visibility ?? calendar?.visibility ?? 'local',
			status: input.status ?? (scheduleRows.length > 0 ? 'planned' : 'done'),
			system: (input.system ?? '').trim().slice(0, 128),
			playStyle: input.playStyle ?? '',
			participationRole: input.participationRole ?? '',
			playedAt: playedAt ?? scheduleRows[0]?.startAt ?? null,
			playedEndAt: playedEndAt ?? scheduleRows[0]?.endAt ?? null,
			scenarioTitle,
			kp: input.kp?.trim().slice(0, 256) || null,
			skp: input.skp?.trim().slice(0, 256) || null,
			participants: sanitizeParticipants(input.participants),
			outcome: input.outcome?.trim().slice(0, 512) || null,
			quote: input.quote?.trim().slice(0, 4000) || null,
			comment: input.comment?.trim().slice(0, 20000) || null,
			spoilerComment: input.spoilerComment?.trim().slice(0, 20000) || null,
			memo: input.memo?.trim().slice(0, 20000) || null,
			externalUrls: sanitizeExternalUrls(input.externalUrls),
			coverFileId,
			noteId,
			clipId,
			createdAt: now,
			updatedAt: now,
		});

		await this.db.transaction(async manager => {
			await manager.insert(MoonSession, session);
			if (scheduleRows.length > 0) await manager.insert(MoonSessionSchedule, scheduleRows);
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
		visibility?: MoonArchiveVisibility;
		status?: MoonSessionStatus;
		system?: string;
		playStyle?: MoonSessionPlayStyle;
		participationRole?: MoonSessionParticipationRole;
		playedAt?: string | null;
		playedEndAt?: string | null;
		scenarioTitle?: string;
		kp?: string | null;
		skp?: string | null;
		participants?: MoonSessionParticipant[];
		outcome?: string | null;
		quote?: string | null;
		comment?: string | null;
		spoilerComment?: string | null;
		memo?: string | null;
		externalUrls?: MoonExternalUrl[];
		coverFileId?: string | null;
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
		if (input.calendarId !== undefined) {
			const cal = await this.assertOwnedCalendar(me.id, input.calendarId);
			session.calendarId = cal?.id ?? null;
		}
		if (input.visibility !== undefined) session.visibility = input.visibility;
		if (input.status !== undefined) session.status = input.status;
		if (input.system !== undefined) session.system = input.system.trim().slice(0, 128);
		if (input.playStyle !== undefined) session.playStyle = input.playStyle;
		if (input.participationRole !== undefined) session.participationRole = input.participationRole;
		if (input.playedAt !== undefined) session.playedAt = this.parseOptionalDate(input.playedAt);
		if (input.playedEndAt !== undefined) session.playedEndAt = this.parseOptionalDate(input.playedEndAt);
		if (session.playedAt && session.playedEndAt && session.playedEndAt.getTime() < session.playedAt.getTime()) {
			this.fail('INVALID_DATE', 'Played end date must be after start date.', '1f8e76c0-53ba-4982-9a38-ef1dbba41102');
		}
		if (input.kp !== undefined) session.kp = input.kp?.trim().slice(0, 256) || null;
		if (input.skp !== undefined) session.skp = input.skp?.trim().slice(0, 256) || null;
		if (input.participants !== undefined) session.participants = sanitizeParticipants(input.participants);
		if (input.outcome !== undefined) session.outcome = input.outcome?.trim().slice(0, 512) || null;
		if (input.quote !== undefined) session.quote = input.quote?.trim().slice(0, 4000) || null;
		if (input.comment !== undefined) session.comment = input.comment?.trim().slice(0, 20000) || null;
		if (input.spoilerComment !== undefined) session.spoilerComment = input.spoilerComment?.trim().slice(0, 20000) || null;
		if (input.memo !== undefined) session.memo = input.memo?.trim().slice(0, 20000) || null;
		if (input.externalUrls !== undefined) session.externalUrls = sanitizeExternalUrls(input.externalUrls);
		if (input.coverFileId !== undefined) session.coverFileId = await this.assertOwnedDriveFile(me.id, input.coverFileId);
		if (input.noteId !== undefined) session.noteId = await this.assertNoteExists(input.noteId);
		if (input.clipId !== undefined) session.clipId = await this.assertOwnedClip(me.id, input.clipId);

		const tagIds = input.tagIds !== undefined ? await this.assertOwnedTagIds(me.id, input.tagIds) : undefined;
		const scheduleRows = input.schedules !== undefined ? this.parseSchedules(input.schedules, me.id, session.id) : undefined;
		session.updatedAt = new Date();

		await this.db.transaction(async manager => {
			await manager.save(MoonSession, session);
			if (scheduleRows !== undefined) {
				await manager.delete(MoonSessionSchedule, { sessionId: session.id });
				if (scheduleRows.length > 0) await manager.insert(MoonSessionSchedule, scheduleRows);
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
	}): Promise<{ noteId: string; session: MoonPackedSession }> {
		const session = await this.sessionRepo.findOneBy({ id: input.sessionId, userId: me.id });
		if (!session) this.fail('NO_SUCH_SESSION', 'No such session.', '1cf4589d-b472-46c1-80f5-830dc2094d16');

		let templateStr = DEFAULT_MOON_REPORT_TEMPLATE;
		if (input.templateId) {
			const tpl = await this.templateRepo.findOneBy({ id: input.templateId, userId: me.id });
			if (!tpl) this.fail('NO_SUCH_TEMPLATE', 'No such template.', '73ab8071-14ea-437a-b071-c4e4376bb715');
			templateStr = tpl.formatTemplate;
		}

		const baseUrl = this.config.url.replace(/\/$/, '');
		const sessionUrl = input.includeSessionUrl ? `${baseUrl}/moon/sessions/${session.id}` : null;

		let text = input.customText?.trim()
			? input.customText.trim()
			: renderMoonSessionReportText({ ...session, sessionUrl }, templateStr);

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

		if (targetClipId) {
			await this.clipService.addNote(me, targetClipId, note.id);
		}

		session.noteId = note.id;
		if (targetClipId) session.clipId = targetClipId;
		session.updatedAt = new Date();
		await this.sessionRepo.save(session);

		return {
			noteId: note.id,
			session: (await this.packSessions([session], me))[0],
		};
	}
}
