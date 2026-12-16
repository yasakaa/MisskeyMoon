/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { describe, expect, test, vi } from 'vitest';
import {
	canViewMoonArchiveVisibility,
	DEFAULT_MOON_REPORT_TEMPLATE,
	isSafeHttpUrl,
	renderMoonSessionReportText,
	resolveEffectiveVisibility,
	sanitizeExternalUrls,
	sanitizeHexColor,
	sanitizeParticipants,
	sanitizeProfileFields,
} from '@/moon-archive/moon-archive-formatter.js';
import { MoonArchiveService } from '@/moon-archive/MoonArchiveService.js';
import {
	hashCushionPassword,
	maskInlineSpoilers,
	MoonCushionService,
	unwrapInlineSpoilers,
} from '@/moon-archive/MoonCushionService.js';
import {
	MoonProfileService,
	sanitizeProfileSections,
	sanitizeThemeConfig,
} from '@/moon-archive/MoonProfileService.js';
import { resolveMoonArchiveOwnerId } from '@/moon-archive/resolve-owner.js';
import { MoonCalendar } from '@/models/moon-archive/MoonCalendar.js';
import { MoonCushion } from '@/models/moon-archive/MoonCushion.js';
import { MoonCushionLink } from '@/models/moon-archive/MoonCushionLink.js';
import { MoonProfile } from '@/models/moon-archive/MoonProfile.js';
import { MoonSession } from '@/models/moon-archive/MoonSession.js';
import { MoonSessionSchedule } from '@/models/moon-archive/MoonSessionSchedule.js';
import { MoonEntityTag } from '@/models/moon-archive/MoonEntityTag.js';
import { MoonTag } from '@/models/moon-archive/MoonTag.js';
import { MoonCharacter } from '@/models/moon-archive/MoonCharacter.js';
import { MoonSessionCharacter } from '@/models/moon-archive/MoonSessionCharacter.js';
import { MiClip } from '@/models/Clip.js';
import { MiDriveFile } from '@/models/DriveFile.js';
import { MiUser } from '@/models/User.js';
import { MiUserProfile } from '@/models/UserProfile.js';

describe('moon-archive-formatter', () => {
	test('renders default CoC6 session report format cleanly', () => {
		const text = renderMoonSessionReportText({
			system: 'CoC6',
			scenarioTitle: '諸刃の誉',
			kp: '桜楼',
			skp: 'cornix',
			participants: [
				{ role: 'HO壱', pcName: '三日夜 望貴', plName: 'さんめえとる' },
				{ role: 'HO伍', pcName: '天原晃', plName: '夜坂' },
			],
			outcome: '8生還、4ロスト、4消息不明',
			quote: 'だから、今一度――僕に信じさせてくれ',
			comment: 'いやめっちゃ楽しかった～！',
			externalUrls: [{ label: '', url: 'https://example.com/log' }],
		}, DEFAULT_MOON_REPORT_TEMPLATE);

		expect(text).toContain('CoC6\n「諸刃の誉」');
		expect(text).toContain('KP：桜楼\nSKP：cornix');
		expect(text).toContain('PC/PL：\nHO壱：三日夜 望貴/さんめえとる\nHO伍：天原晃/夜坂');
		expect(text).toContain('8生還、4ロスト、4消息不明');
		expect(text).toContain('いやめっちゃ楽しかった～！');
		expect(text).toContain('https://example.com/log');
	});

	test('does not double-wrap bold emphasis in custom quoteBlock templates and collapses blank lines', () => {
		const text = renderMoonSessionReportText({
			system: 'エモクロア',
			scenarioTitle: 'テスト',
			quote: '**すでに強調済み**',
		}, '{{system}}\n「{{scenarioTitle}}」\n\n{{quoteBlock}}');
		expect(text).toBe('エモクロア\n「テスト」\n\n**すでに強調済み**');
	});

	test('enforces strict visibility clamping and viewer checks', () => {
		expect(resolveEffectiveVisibility('public', 'local')).toBe('local');
		expect(resolveEffectiveVisibility('public', 'private')).toBe('private');
		expect(resolveEffectiveVisibility('local', 'public')).toBe('local');
		expect(resolveEffectiveVisibility('public', null)).toBe('public');

		// Guest
		expect(canViewMoonArchiveVisibility('public', 'owner', null)).toBe(true);
		expect(canViewMoonArchiveVisibility('local', 'owner', null)).toBe(false);
		expect(canViewMoonArchiveVisibility('private', 'owner', null)).toBe(false);

		// Remote user
		expect(canViewMoonArchiveVisibility('local', 'owner', { id: 'u2', host: 'remote.example' })).toBe(false);
		expect(canViewMoonArchiveVisibility('public', 'owner', { id: 'u2', host: 'remote.example' })).toBe(true);

		// Local user
		expect(canViewMoonArchiveVisibility('local', 'owner', { id: 'u3', host: null })).toBe(true);
		expect(canViewMoonArchiveVisibility('private', 'owner', { id: 'u3', host: null })).toBe(false);

		// Owner
		expect(canViewMoonArchiveVisibility('private', 'owner', { id: 'owner', host: null })).toBe(true);
	});

	test('sanitizes external URLs and rejects unsafe schemes', () => {
		expect(isSafeHttpUrl('https://example.com')).toBe(true);
		expect(isSafeHttpUrl('http://example.com')).toBe(true);
		expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
		expect(isSafeHttpUrl('data:text/html,hi')).toBe(false);

		expect(sanitizeExternalUrls([
			{ label: 'Notion', url: 'https://example.com/a' },
			{ label: 'Bad', url: 'javascript:alert(1)' },
		])).toEqual([{ label: 'Notion', url: 'https://example.com/a' }]);

		expect(sanitizeParticipants([
			{ role: '  ', pcName: '', plName: '' },
			{ role: 'HO1', pcName: 'A', plName: 'B' },
		])).toEqual([{ role: 'HO1', pcName: 'A', plName: 'B' }]);

		expect(sanitizeProfileFields([
			{ key: '  ', value: '' },
			{ key: '職業', value: '探偵' },
		])).toEqual([{ key: '職業', value: '探偵' }]);

		expect(sanitizeHexColor('#ff66aa')).toBe('#ff66aa');
		expect(sanitizeHexColor('red')).toBeNull();
		expect(sanitizeHexColor('url(javascript:alert(1))')).toBeNull();
	});
});

describe('MoonArchiveService', () => {
	function createService(overrides?: {
		calendarCount?: number;
		session?: MoonSession | null;
		schedules?: MoonSessionSchedule[];
		character?: MoonCharacter | null;
		calendar?: MoonCalendar | null;
		clipExists?: boolean;
		clipAddError?: Error | null;
		driveFile?: Partial<MiDriveFile> | null;
		owner?: Partial<MiUser> | null;
		profile?: Partial<MiUserProfile> | null;
	}) {
		const calendarRepo = {
			countBy: vi.fn().mockResolvedValue(overrides?.calendarCount ?? 0),
			insert: vi.fn().mockResolvedValue(undefined),
			findBy: vi.fn().mockResolvedValue(overrides?.calendar ? [overrides.calendar] : []),
			findOneBy: vi.fn().mockResolvedValue(overrides?.calendar ?? null),
		};
		const sessionRepo = {
			findOneBy: vi.fn().mockResolvedValue(overrides?.session ?? null),
			save: vi.fn().mockImplementation(async (s: any) => s),
		};
		const scheduleRepo = {
			find: vi.fn().mockResolvedValue(overrides?.schedules ?? []),
			findBy: vi.fn().mockResolvedValue(overrides?.schedules ?? []),
		};
		const entityTagRepo = {
			find: vi.fn().mockResolvedValue([]),
		};
		const tagRepo = {
			findBy: vi.fn().mockResolvedValue([]),
		};
		const characterRepo = {
			findBy: vi.fn().mockResolvedValue(overrides?.character ? [overrides.character] : []),
			findOneBy: vi.fn().mockResolvedValue(overrides?.character ?? null),
		};
		const sessionCharacterRepo = {
			find: vi.fn().mockResolvedValue([]),
		};
		const clipRepo = {
			existsBy: vi.fn().mockResolvedValue(overrides?.clipExists ?? true),
			findBy: vi.fn().mockResolvedValue([]),
		};
		const driveFileRepo = {
			findBy: vi.fn().mockResolvedValue(overrides?.driveFile ? [overrides.driveFile] : []),
			findOneBy: vi.fn().mockResolvedValue(overrides?.driveFile ?? null),
		};
		const userRepo = {
			find: vi.fn().mockResolvedValue(overrides?.owner ? [overrides.owner] : [{ id: 'owner', username: 'alice', name: 'Alice' }]),
			findOne: vi.fn().mockResolvedValue(overrides?.owner ?? { id: 'owner', username: 'alice', name: 'Alice', avatarId: null }),
		};
		const userProfileRepo = {
			findOneBy: vi.fn().mockResolvedValue(overrides?.profile ?? { userId: 'owner', noCrawle: false, preventAiLearning: false }),
		};
		const txManager = {
			save: vi.fn().mockImplementation(async (_entity: unknown, rows: any) => rows),
			insert: vi.fn().mockResolvedValue(undefined),
			delete: vi.fn().mockResolvedValue(undefined),
		};
		const db = {
			transaction: vi.fn(async (cb: (mgr: typeof txManager) => Promise<void>) => cb(txManager)),
			getRepository: vi.fn((entity: unknown) => {
				if (entity === MoonCalendar) return calendarRepo;
				if (entity === MoonSession) return sessionRepo;
				if (entity === MoonSessionSchedule) return scheduleRepo;
				if (entity === MoonEntityTag) return entityTagRepo;
				if (entity === MoonTag) return tagRepo;
				if (entity === MoonCharacter) return characterRepo;
				if (entity === MoonSessionCharacter) return sessionCharacterRepo;
				if (entity === MiClip) return clipRepo;
				if (entity === MiDriveFile) return driveFileRepo;
				if (entity === MiUser) return userRepo;
				if (entity === MiUserProfile) return userProfileRepo;
				throw new Error('Unexpected repo');
			}),
		};
		const noteCreateService = {
			fetchAndCreate: vi.fn().mockResolvedValue({ id: 'note-1' }),
		};
		const clipService = {
			addNote: overrides?.clipAddError
				? vi.fn().mockRejectedValue(overrides.clipAddError)
				: vi.fn().mockResolvedValue(undefined),
		};
		const driveFileEntityService = {
			getPublicUrl: vi.fn((f: any) => f.url),
			getThumbnailUrl: vi.fn((f: any) => f.thumbnailUrl ?? f.url),
		};
		let idSeq = 0;
		const service = new MoonArchiveService(
			{ url: 'https://minazukey.uk' } as any,
			db as any,
			{ gen: () => `gen-id-${++idSeq}` } as any,
			noteCreateService as any,
			clipService as any,
			driveFileEntityService as any,
		);
		return { service, calendarRepo, sessionRepo, noteCreateService, clipService, txManager };
	}

	test('enforces max 2 calendars per user', async () => {
		const { service } = createService({ calendarCount: 2 });
		await expect(service.createCalendar({ id: 'u1' } as any, { name: '3rd' })).rejects.toThrow();

		const ok = createService({ calendarCount: 1 });
		const created = await ok.service.createCalendar({ id: 'u1' } as any, { name: '公開カレンダー', visibility: 'local' });
		expect(created.name).toBe('公開カレンダー');
		expect(created.icalToken).toBeTruthy();
	});

	test('hides private session or session inside private calendar from other local users', async () => {
		const now = new Date();
		const session = Object.assign(new MoonSession(), {
			id: 's1',
			userId: 'owner',
			calendarId: 'c1',
			visibility: 'public',
			status: 'done',
			system: 'CoC6',
			scenarioTitle: '秘密の卓',
			participants: [],
			externalUrls: [],
			memo: '本人だけメモ',
			createdAt: now,
			updatedAt: now,
		});
		const privateCal = Object.assign(new MoonCalendar(), {
			id: 'c1',
			userId: 'owner',
			name: '非公開',
			visibility: 'private',
			icalToken: 'tok',
			sortOrder: 0,
			createdAt: now,
			updatedAt: now,
		});
		const { service } = createService({ session, calendar: privateCal });
		await expect(service.showSession('s1', { id: 'other', host: null } as any)).rejects.toThrow();
		const ownView = await service.showSession('s1', { id: 'owner', host: null } as any);
		expect(ownView.memo).toBe('本人だけメモ');
	});

	test('posts formatted note and adds to owned clip', async () => {
		const now = new Date();
		const session = Object.assign(new MoonSession(), {
			id: 's1',
			userId: 'owner',
			calendarId: null,
			visibility: 'local',
			status: 'done',
			system: 'CoC6',
			scenarioTitle: '諸刃の誉',
			kp: '桜楼',
			skp: null,
			participants: [{ role: 'HO伍', pcName: '天原晃', plName: '夜坂' }],
			outcome: '生還',
			quote: '台詞',
			comment: '楽しかった',
			spoilerComment: null,
			memo: null,
			externalUrls: [],
			coverFileId: 'file-cover-1',
			noteId: null,
			clipId: null,
			createdAt: now,
			updatedAt: now,
		});
		const { service, noteCreateService, clipService, sessionRepo } = createService({
			session,
			clipExists: true,
			driveFile: {
				id: 'file-cover-1',
				url: 'https://cdn.example/room.webp',
				thumbnailUrl: 'https://cdn.example/room-thumb.webp',
				name: 'room.webp',
				type: 'image/webp',
				size: 120000,
				blurhash: null,
				isSensitive: false,
			},
		});
		const res = await service.postSessionNote({ id: 'owner' } as any, {
			sessionId: 's1',
			clipId: 'clip-1',
			includeSessionUrl: true,
		});

		expect(res.noteId).toBe('note-1');
		expect(noteCreateService.fetchAndCreate).toHaveBeenCalledTimes(1);
		const noteArgs = noteCreateService.fetchAndCreate.mock.calls[0][1];
		expect(noteArgs.visibility).toBe('public');
		expect(noteArgs.localOnly).toBe(false);
		expect(noteArgs.fileIds).toEqual(['file-cover-1']);
		expect(noteArgs.text).toContain('https://minazukey.uk/moon/sessions/s1');
		expect(clipService.addNote).toHaveBeenCalledWith({ id: 'owner' }, 'clip-1', 'note-1');
		expect(sessionRepo.save).toHaveBeenCalled();
	});

	test('returns OGP data only for public sessions and hides private/local sessions', async () => {
		const now = new Date();
		const baseSession = {
			id: 's-ogp',
			userId: 'owner',
			calendarId: null,
			status: 'done' as const,
			system: 'CoC6',
			scenarioTitle: '部屋スクショ付き卓',
			outcome: '全生還',
			quote: null,
			comment: '楽しかった',
			coverFileId: 'file-cover-1',
			participants: [],
			externalUrls: [],
			createdAt: now,
			updatedAt: now,
		};

		const publicSvc = createService({
			session: Object.assign(new MoonSession(), { ...baseSession, visibility: 'public' }),
			driveFile: {
				id: 'file-cover-1',
				url: 'https://cdn.example/room.webp',
				isSensitive: false,
			},
		});
		const ogp = await publicSvc.service.getPublicSessionOgpData('s-ogp');
		expect(ogp).not.toBeNull();
		expect(ogp?.coverImageUrl).toBe('https://cdn.example/room.webp');
		expect(ogp?.scenarioTitle).toBe('部屋スクショ付き卓');

		const localSvc = createService({
			session: Object.assign(new MoonSession(), { ...baseSession, visibility: 'local' }),
		});
		expect(await localSvc.service.getPublicSessionOgpData('s-ogp')).toBeNull();

		const privateSvc = createService({
			session: Object.assign(new MoonSession(), { ...baseSession, visibility: 'private' }),
		});
		expect(await privateSvc.service.getPublicSessionOgpData('s-ogp')).toBeNull();
	});

	test('returns character OGP data only for public characters', async () => {
		const now = new Date();
		const baseChar = {
			id: 'ch-1',
			userId: 'owner',
			name: '灰谷 尋',
			ruby: 'はいたに ひろ',
			system: 'CoC6',
			status: 'alive' as const,
			themeColor: '#66aa88',
			summary: '探偵',
			profileFields: [],
			externalUrls: [],
			avatarFileId: 'file-avatar-1',
			backgroundFileId: null,
			detailFileIds: [],
			createdAt: now,
			updatedAt: now,
		};

		const publicSvc = createService({
			character: Object.assign(new MoonCharacter(), { ...baseChar, visibility: 'public' }),
			driveFile: {
				id: 'file-avatar-1',
				url: 'https://cdn.example/pc.webp',
				isSensitive: false,
			},
		});
		const ogp = await publicSvc.service.getPublicCharacterOgpData('ch-1');
		expect(ogp).not.toBeNull();
		expect(ogp?.name).toBe('灰谷 尋');
		expect(ogp?.imageUrl).toBe('https://cdn.example/pc.webp');

		const privateSvc = createService({
			character: Object.assign(new MoonCharacter(), { ...baseChar, visibility: 'private' }),
		});
		expect(await privateSvc.service.getPublicCharacterOgpData('ch-1')).toBeNull();
	});

	test('resolveMoonArchiveOwnerId prioritizes userId > username > me and never falls back to me on unknown username', async () => {
		const usersRepo = {
			findOneBy: vi.fn(async (where: any) => (where.usernameLower === 'alice' ? { id: 'alice-id' } : null)),
		} as any;
		const me = { id: 'me-id' } as any;

		expect(await resolveMoonArchiveOwnerId(usersRepo, { userId: 'explicit-id', username: 'alice' }, me)).toBe('explicit-id');
		expect(await resolveMoonArchiveOwnerId(usersRepo, { username: 'Alice' }, me)).toBe('alice-id');
		expect(await resolveMoonArchiveOwnerId(usersRepo, { username: 'nobody' }, me)).toBeNull();
		expect(await resolveMoonArchiveOwnerId(usersRepo, {}, me)).toBe('me-id');
		expect(await resolveMoonArchiveOwnerId(usersRepo, {}, null)).toBeNull();
	});

	test('updateSession preserves schedule IDs and remindedOffsets when timing is unchanged', async () => {
		const now = new Date();
		const futureStart = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
		const futureEnd = new Date(futureStart.getTime() + 3 * 60 * 60 * 1000);
		const existingSchedule = Object.assign(new MoonSessionSchedule(), {
			id: 'sched-keep-1',
			sessionId: 's-sched',
			userId: 'owner',
			label: 'Day 1',
			startAt: futureStart,
			endAt: futureEnd,
			allDay: false,
			remindMinutesBefore: [60, 1440],
			remindedOffsets: [1440],
		});
		const removedSchedule = Object.assign(new MoonSessionSchedule(), {
			id: 'sched-drop-2',
			sessionId: 's-sched',
			userId: 'owner',
			label: 'Day 2',
			startAt: new Date(futureStart.getTime() + 24 * 60 * 60 * 1000),
			endAt: null,
			allDay: false,
			remindMinutesBefore: [60],
			remindedOffsets: [],
		});
		const session = Object.assign(new MoonSession(), {
			id: 's-sched',
			userId: 'owner',
			calendarId: null,
			entryType: 'trpg',
			visibility: 'public',
			status: 'planned',
			system: 'CoC6',
			scenarioTitle: '日程テスト',
			participants: [],
			externalUrls: [],
			createdAt: now,
			updatedAt: now,
		});

		const { service, txManager } = createService({
			session,
			schedules: [existingSchedule, removedSchedule],
		});

		await service.updateSession({ id: 'owner' } as any, {
			id: 's-sched',
			schedules: [
				{
					id: 'sched-keep-1',
					label: 'Day 1 (edited)',
					startAt: futureStart.toISOString(),
					endAt: futureEnd.toISOString(),
					allDay: false,
					remindMinutesBefore: [60, 1440],
				},
				{
					label: 'Day 3 (new)',
					startAt: new Date(futureStart.getTime() + 48 * 60 * 60 * 1000).toISOString(),
					allDay: false,
					remindMinutesBefore: [60],
				},
			],
		});

		// Deleted only the removed schedule ID
		expect(txManager.delete).toHaveBeenCalledTimes(1);
		// Saved existing schedule with preserved id and remindedOffsets
		const savedSchedCall = txManager.save.mock.calls.find(c => c[0] === MoonSessionSchedule);
		expect(savedSchedCall).toBeDefined();
		expect(savedSchedCall![1][0].id).toBe('sched-keep-1');
		expect(savedSchedCall![1][0].remindedOffsets).toContain(1440);
		// Inserted newly added schedule with generated id
		const insertedSchedCall = txManager.insert.mock.calls.find(c => c[0] === MoonSessionSchedule);
		expect(insertedSchedCall).toBeDefined();
		expect(insertedSchedCall![1][0].id).toBe('gen-id-1');
	});

	test('postSessionNote persists noteId even if clipService.addNote fails and blocks private sessions', async () => {
		const now = new Date();
		const session = Object.assign(new MoonSession(), {
			id: 's-clip-fail',
			userId: 'owner',
			calendarId: null,
			entryType: 'trpg',
			visibility: 'public',
			status: 'done',
			system: 'CoC6',
			scenarioTitle: 'クリップ失敗テスト',
			participants: [],
			externalUrls: [],
			comment: '感想',
			noteId: null,
			clipId: null,
			createdAt: now,
			updatedAt: now,
		});
		const { service, sessionRepo } = createService({
			session,
			clipExists: true,
			clipAddError: new Error('Clip is full'),
		});

		const res = await service.postSessionNote({ id: 'owner' } as any, {
			sessionId: 's-clip-fail',
			clipId: 'clip-1',
		});
		expect(res.noteId).toBe('note-1');
		expect(res.clipWarning).toContain('Clip is full');
		expect(session.noteId).toBe('note-1');
		expect(sessionRepo.save).toHaveBeenCalled();

		// Standalone private session must be blocked
		const privSession = Object.assign(new MoonSession(), {
			...session,
			id: 's-priv',
			visibility: 'private',
		});
		const privSvc = createService({ session: privSession });
		await expect(privSvc.service.postSessionNote({ id: 'owner' } as any, { sessionId: 's-priv' })).rejects.toThrow();
	});
});

describe('MoonCushionService spoiler masking', () => {
	function createCushionService(cushion: MoonCushion | null) {
		const cushionRepo = {
			findOneBy: vi.fn().mockResolvedValue(cushion),
		};
		const linkRepo = {
			find: vi.fn().mockResolvedValue([]),
		};
		const sessionRepo = {
			findBy: vi.fn().mockResolvedValue([]),
		};
		const calendarRepo = {
			findBy: vi.fn().mockResolvedValue([]),
		};
		const characterRepo = {
			findBy: vi.fn().mockResolvedValue([]),
		};
		const driveFileRepo = {
			findBy: vi.fn().mockResolvedValue([]),
		};
		const userRepo = {
			find: vi.fn().mockResolvedValue([{ id: 'owner', username: 'alice', name: 'Alice', avatarId: null }]),
			findOne: vi.fn().mockResolvedValue({ id: 'owner', username: 'alice', name: 'Alice', avatarId: null }),
		};
		const userProfileRepo = {
			findOneBy: vi.fn().mockResolvedValue({ userId: 'owner', noCrawle: false, preventAiLearning: false }),
		};
		const db = {
			getRepository: vi.fn((entity: unknown) => {
				if (entity === MoonCushion) return cushionRepo;
				if (entity === MoonCushionLink) return linkRepo;
				if (entity === MoonSession) return sessionRepo;
				if (entity === MoonCalendar) return calendarRepo;
				if (entity === MoonCharacter) return characterRepo;
				if (entity === MiDriveFile) return driveFileRepo;
				if (entity === MiUser) return userRepo;
				if (entity === MiUserProfile) return userProfileRepo;
				throw new Error('Unexpected repo');
			}),
		};
		const driveFileEntityService = {
			getPublicUrl: vi.fn((f: any) => f.url),
			getThumbnailUrl: vi.fn((f: any) => f.thumbnailUrl ?? f.url),
		};
		return new MoonCushionService(db as any, { gen: () => 'gen-c1' } as any, driveFileEntityService as any);
	}

	test('maskInlineSpoilers and unwrapInlineSpoilers handle Japanese text and bounds cleanly', () => {
		expect(maskInlineSpoilers('現行未通過× / ||HO1の秘匿||について')).toBe('現行未通過× / ○○○○○○について');
		expect(maskInlineSpoilers('||あ|| と ||123456789012345678901234567890||')).toBe(`○○○ と ${'○'.repeat(24)}`);
		expect(maskInlineSpoilers('伏せ字なし')).toBe('伏せ字なし');
		expect(unwrapInlineSpoilers('現行未通過× / ||HO1の秘匿||について')).toBe('現行未通過× / HO1の秘匿について');
	});

	test('locked password cushion masks cautionText and never leaks cautionRawText or bodyMarkdown', async () => {
		const now = new Date();
		const passwordHash = await hashCushionPassword('秘密の合言葉');
		const cushion = Object.assign(new MoonCushion(), {
			id: 'cush-1',
			userId: 'owner',
			accessMode: 'password' as const,
			title: '通過感想',
			cautionText: '現行未通過× / ||犯人の正体||と||真エンド||について',
			passwordHash,
			passwordHint: '合言葉ヒント',
			bodyMarkdown: '絶対に外に出てはいけない本文のネタバレ',
			maskedPreview: '現行未通過× / ○○○○○と○○○○について',
			mediaFileIds: ['file-1'],
			createdAt: now,
			updatedAt: now,
		});
		const service = createCushionService(cushion);

		// Guest without password -> strictly locked
		const locked = await service.showCushion({ id: 'cush-1', viewer: null });
		expect(locked.unlocked).toBe(false);
		expect(locked.cautionText).toBe('現行未通過× / ○○○○○と○○○○について');
		expect(locked.cautionText).not.toContain('犯人の正体');
		expect(locked.cautionRawText).toBeNull();
		expect(locked.bodyMarkdown).toBeNull();
		expect(locked.maskedPreview).toBeNull();
		expect(locked.mediaFileIds).toEqual([]);
		expect(locked.mediaFiles).toEqual([]);

		// Guest with correct password -> unlocked
		const unlocked = await service.showCushion({ id: 'cush-1', viewer: null, password: '秘密の合言葉' });
		expect(unlocked.unlocked).toBe(true);
		expect(unlocked.cautionText).toBe('現行未通過× / ○○○○○と○○○○について');
		expect(unlocked.cautionRawText).toBe('現行未通過× / ||犯人の正体||と||真エンド||について');
		expect(unlocked.bodyMarkdown).toBe('絶対に外に出てはいけない本文のネタバレ');
		expect(unlocked.maskedPreview).toBeNull();

		// Owner without password -> unlocked, cautionText stays masked for pre-reveal view while cautionRawText is available
		const ownerView = await service.showCushion({ id: 'cush-1', viewer: { id: 'owner', host: null } as any });
		expect(ownerView.unlocked).toBe(true);
		expect(ownerView.cautionText).toBe('現行未通過× / ○○○○○と○○○○について');
		expect(ownerView.cautionRawText).toBe('現行未通過× / ||犯人の正体||と||真エンド||について');
		expect(ownerView.bodyMarkdown).toBe('絶対に外に出てはいけない本文のネタバレ');

		// Owner testing with wrong password -> strictly rejected so author can verify password gate
		await expect(service.showCushion({
			id: 'cush-1',
			viewer: { id: 'owner', host: null } as any,
			password: '間違った合言葉',
		})).rejects.toThrow();

		// Owner testing with right password -> succeeds
		const ownerTested = await service.showCushion({
			id: 'cush-1',
			viewer: { id: 'owner', host: null } as any,
			password: '秘密の合言葉',
		});
		expect(ownerTested.unlocked).toBe(true);

		// Public OGP -> masked cautionText only, never raw or body
		const ogp = await service.getPublicCushionOgpData('cush-1');
		expect(ogp).not.toBeNull();
		expect(ogp?.cautionText).toBe('現行未通過× / ○○○○○と○○○○について');
		expect(ogp?.cautionText).not.toContain('犯人の正体');
		expect(ogp?.maskedPreview).toBeNull();
	});
});

describe('MoonProfileService', () => {
	function createProfileService(opts?: {
		profile?: MoonProfile | null;
		calendars?: MoonCalendar[];
		sessions?: MoonSession[];
		schedules?: MoonSessionSchedule[];
		characters?: MoonCharacter[];
		cushions?: MoonCushion[];
	}) {
		const profileRepo = {
			findOneBy: vi.fn().mockResolvedValue(opts?.profile ?? null),
			save: vi.fn().mockImplementation(async (p: any) => p),
		};
		const calendarRepo = {
			findBy: vi.fn().mockResolvedValue(opts?.calendars ?? []),
		};
		const sessionRepo = {
			find: vi.fn().mockResolvedValue(opts?.sessions ?? []),
		};
		const scheduleRepo = {
			find: vi.fn().mockResolvedValue(opts?.schedules ?? []),
		};
		const characterRepo = {
			find: vi.fn().mockResolvedValue(opts?.characters ?? []),
		};
		const cushionRepo = {
			find: vi.fn().mockResolvedValue(opts?.cushions ?? []),
		};
		const driveFileRepo = {
			findBy: vi.fn().mockResolvedValue([]),
			findOneBy: vi.fn().mockResolvedValue(null),
		};
		const userRepo = {
			findOne: vi.fn().mockResolvedValue({
				id: 'owner',
				username: 'alice',
				name: 'Alice',
				host: null,
				avatarId: null,
				bannerId: null,
			}),
		};
		const userProfileRepo = {
			findOneBy: vi.fn().mockResolvedValue({ userId: 'owner', noCrawle: false, preventAiLearning: false }),
		};
		const db = {
			getRepository: vi.fn((entity: unknown) => {
				if (entity === MoonProfile) return profileRepo;
				if (entity === MoonCalendar) return calendarRepo;
				if (entity === MoonSession) return sessionRepo;
				if (entity === MoonSessionSchedule) return scheduleRepo;
				if (entity === MoonCharacter) return characterRepo;
				if (entity === MoonCushion) return cushionRepo;
				if (entity === MiDriveFile) return driveFileRepo;
				if (entity === MiUser) return userRepo;
				if (entity === MiUserProfile) return userProfileRepo;
				throw new Error('Unexpected repo');
			}),
		};
		const driveFileEntityService = {
			getPublicUrl: vi.fn((f: any) => f.url),
			getThumbnailUrl: vi.fn((f: any) => f.thumbnailUrl ?? f.url),
		};
		return new MoonProfileService(db as any, driveFileEntityService as any);
	}

	test('sanitizeProfileSections filters empties, enforces layout, and deduplicates IDs', () => {
		const res = sanitizeProfileSections([
			{ id: 'about', title: ' About ', body: 'Hello', defaultOpen: true, layout: 'half' },
			{ id: 'about', title: 'Dup ID', body: 'World', defaultOpen: false, layout: 'invalid' },
			{ id: 'empty', title: '  ', body: '  ' },
		]);
		expect(res).toHaveLength(2);
		expect(res[0]).toEqual({ id: 'about', title: 'About', body: 'Hello', defaultOpen: true, layout: 'half' });
		expect(res[1].id).not.toBe('about');
		expect(res[1].layout).toBe('full');
		expect(res[1].defaultOpen).toBe(false);
	});

	test('sanitizeThemeConfig rejects unsafe CSS values and clamps mode/preset cleanly', () => {
		const safe = sanitizeThemeConfig({
			colorMode: 'full',
			layoutPreset: 'editorial',
			themeName: 'Midnight Purple',
			base: 'dark',
			accent: '#8b5cf6',
			bg: '#121218',
			panel: 'url(javascript:alert(1))',
			fg: '#f0f0f5',
			divider: 'red; background:url(x)',
		});
		expect(safe).toEqual({
			colorMode: 'full',
			layoutPreset: 'editorial',
			themeName: 'Midnight Purple',
			base: 'dark',
			accent: '#8b5cf6',
			bg: '#121218',
			panel: null,
			fg: '#f0f0f5',
			divider: null,
		});

		const fallback = sanitizeThemeConfig({ colorMode: 'bogus', layoutPreset: 'bogus' }, '#ff2938');
		expect(fallback.colorMode).toBe('accent');
		expect(fallback.layoutPreset).toBe('standard');
		expect(fallback.accent).toBe('#ff2938');
	});

	test('enforces profile visibility and hides private schedules/counts from non-owners in SNS widget', async () => {
		const now = new Date();
		const future = new Date(Date.now() + 24 * 60 * 60 * 1000);
		const privateProfile = Object.assign(new MoonProfile(), {
			userId: 'owner',
			visibility: 'private' as const,
			displayTitle: '非公開卓プロフ',
			subtitle: '秘密',
			noticeText: '非公開お知らせ',
			bannerFileId: null,
			accentColor: '#8b5cf6',
			externalLinks: [],
			sections: [{ id: 's1', title: 'Secret', body: 'Body', defaultOpen: true, layout: 'full' as const }],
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
		const privateCal = Object.assign(new MoonCalendar(), {
			id: 'cal-priv',
			userId: 'owner',
			visibility: 'private' as const,
			color: '#ff0000',
		});
		const sessions = [
			Object.assign(new MoonSession(), {
				id: 's-pub',
				userId: 'owner',
				calendarId: null,
				visibility: 'public' as const,
				status: 'planned' as const,
				entryType: 'trpg' as const,
				scenarioTitle: '公開予定卓',
				system: 'CoC6',
			}),
			Object.assign(new MoonSession(), {
				id: 's-priv-cal',
				userId: 'owner',
				calendarId: 'cal-priv',
				visibility: 'public' as const,
				status: 'planned' as const,
				entryType: 'trpg' as const,
				scenarioTitle: '非公開カレンダー卓',
				system: 'CoC6',
			}),
		];
		const schedules = [
			Object.assign(new MoonSessionSchedule(), {
				id: 'sc-pub',
				sessionId: 's-pub',
				userId: 'owner',
				label: 'Day 1',
				startAt: future,
				endAt: null,
				allDay: false,
			}),
			Object.assign(new MoonSessionSchedule(), {
				id: 'sc-priv',
				sessionId: 's-priv-cal',
				userId: 'owner',
				label: 'Secret Day',
				startAt: future,
				endAt: null,
				allDay: false,
			}),
		];
		const characters = [
			Object.assign(new MoonCharacter(), { id: 'ch-pub', visibility: 'public' as const }),
			Object.assign(new MoonCharacter(), { id: 'ch-priv', visibility: 'private' as const }),
		];
		const cushions = [
			Object.assign(new MoonCushion(), { id: 'cu-pub', accessMode: 'public' as const }),
			Object.assign(new MoonCushion(), { id: 'cu-priv', accessMode: 'private' as const }),
		];

		const service = createProfileService({
			profile: privateProfile,
			calendars: [privateCal],
			sessions,
			schedules,
			characters,
			cushions,
		});

		// Direct profile page view by guest -> 404
		await expect(service.showProfile({ ownerId: 'owner', viewer: null })).rejects.toThrow();

		// SNS widget view by guest -> does not leak private profile content OR private schedules/items
		const guestWidget = await service.showProfile({ ownerId: 'owner', viewer: null, includeWidgetData: true });
		expect(guestWidget.profileAccessible).toBe(false);
		expect(guestWidget.displayTitle).toBeNull();
		expect(guestWidget.sections).toEqual([]);
		expect(guestWidget.upcomingSchedules?.map(s => s.sessionId)).toEqual(['s-pub']);
		expect(guestWidget.counts).toEqual({ doneSessions: 0, plannedSessions: 1, characters: 1, cushions: 1 });

		// Owner sees everything
		const ownerWidget = await service.showProfile({ ownerId: 'owner', viewer: { id: 'owner', host: null } as any, includeWidgetData: true });
		expect(ownerWidget.profileAccessible).toBe(true);
		expect(ownerWidget.displayTitle).toBe('非公開卓プロフ');
		expect(ownerWidget.upcomingSchedules?.map(s => s.sessionId)).toEqual(['s-pub', 's-priv-cal']);
		expect(ownerWidget.counts).toEqual({ doneSessions: 0, plannedSessions: 2, characters: 2, cushions: 2 });

		// Private profile OGP -> null
		expect(await service.getPublicProfileOgpData('alice')).toBeNull();

		// Public profile OGP -> returns metadata
		const pubProfile = Object.assign(new MoonProfile(), { ...privateProfile, visibility: 'public' as const, displayTitle: '公開卓プロフ' });
		const pubService = createProfileService({ profile: pubProfile });
		const ogp = await pubService.getPublicProfileOgpData('alice');
		expect(ogp).not.toBeNull();
		expect(ogp?.displayTitle).toBe('公開卓プロフ');
	});
});
