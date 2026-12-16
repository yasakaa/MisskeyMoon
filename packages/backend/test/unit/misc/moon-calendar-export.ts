/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { describe, expect, test } from 'vitest';
import {
	canViewMoonArchiveVisibility,
	renderMoonMemoNoteText,
	renderMoonSessionReportText,
	resolveEffectiveVisibility,
	sanitizeLinkedFediUser,
	sanitizeParticipants,
} from '@/moon-archive/moon-archive-formatter.js';
import {
	buildCharactersCsv,
	buildIcsCalendar,
	buildOfflineArchiveHtml,
	buildSessionsCsv,
	escapeCsvCell,
	expandCharacterBirthdaysInRange,
} from '@/moon-archive/moon-calendar-export.js';

describe('moon-calendar-export utilities', () => {
	test('builds RFC 5545 .ics calendar with timed/all-day events, VALARM, escaping, and yearly birthdays', () => {
		const ics = buildIcsCalendar({
			calendarName: '卓予定;メイン,2026',
			now: new Date('2026-12-01T00:00:00Z'),
			events: [
				{
					uid: 'sc-1@example.test',
					summary: '[CoC6] テスト,シナリオ;第1夜',
					location: 'https://ccfolia.com/rooms/abc123',
					description: 'ライン1\nライン2',
					url: 'https://example.test/moon/sessions/s1',
					startAt: new Date('2026-12-10T12:00:00Z'),
					endAt: new Date('2026-12-10T15:00:00Z'),
					allDay: false,
					remindMinutesBefore: [60, 1440],
				},
				{
					uid: 'sc-2@example.test',
					summary: '終日卓',
					startAt: new Date('2026-12-15T00:00:00+09:00'),
					allDay: true,
				},
			],
			birthdays: [
				{
					uid: 'bd-1@example.test',
					characterName: '灰谷 尋',
					system: 'CoC6',
					url: 'https://example.test/moon/characters/c1',
					month: 2,
					day: 29,
				},
			],
		});

		expect(ics.includes('\r\n')).toBe(true);
		expect(ics).toContain('BEGIN:VCALENDAR');
		expect(ics).toContain('X-WR-CALNAME:卓予定\\;メイン\\,2026');
		expect(ics).toContain('SUMMARY:[CoC6] テスト\\,シナリオ\\;第1夜');
		expect(ics).toContain('LOCATION:https://ccfolia.com/rooms/abc123');
		expect(ics).toContain('DESCRIPTION:ライン1\\nライン2');
		expect(ics).toContain('DTSTART:20261210T120000Z');
		expect(ics).toContain('DTEND:20261210T150000Z');
		expect(ics).toContain('TRIGGER:-PT60M');
		expect(ics).toContain('TRIGGER:-PT1440M');
		expect(ics).toContain('DTSTART;VALUE=DATE:20261215');
		expect(ics).toContain('DTEND;VALUE=DATE:20261216');
		expect(ics).toContain('DTSTART;VALUE=DATE:20240229');
		expect(ics).toContain('RRULE:FREQ=YEARLY');
		expect(ics).toContain('END:VCALENDAR');
	});

	test('expands character birthdays across year boundaries and handles Feb 29 on non-leap years', () => {
		const expanded = expandCharacterBirthdaysInRange(
			[
				{
					id: 'c1',
					name: '冬生まれ',
					ruby: null,
					system: 'CoC6',
					themeColor: null,
					avatarUrl: null,
					birthdayYear: 1998,
					birthdayMonth: 1,
					birthdayDay: 5,
				},
				{
					id: 'c2',
					name: '閏年生まれ',
					ruby: null,
					system: 'CoC6',
					themeColor: null,
					avatarUrl: null,
					birthdayYear: null,
					birthdayMonth: 2,
					birthdayDay: 29,
				},
			],
			new Date('2026-12-20T00:00:00Z'),
			new Date('2027-03-05T00:00:00Z'),
		);

		expect(expanded.map(b => `${b.characterId}:${b.date}`)).toEqual([
			'c1:2027-01-05',
			'c2:2027-02-28',
		]);
	});

	test('CSV export includes UTF-8 BOM and prevents formula injection', () => {
		expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
		expect(escapeCsvCell('hello, "world"')).toBe('"hello, ""world"""');

		const sessionCsv = buildSessionsCsv([
			{
				id: 's1',
				userId: 'u1',
				owner: null,
				calendarId: null,
				calendarVisibility: null,
				entryType: 'trpg',
				visibility: 'public',
				effectiveVisibility: 'public',
				status: 'done',
				location: null,
				isRecurring: false,
				system: 'CoC6',
				playStyle: 'voice',
				participationRole: 'pl',
				playedAt: '2026-11-30T12:00:00.000Z',
				playedEndAt: null,
				scenarioTitle: '=DangerousTitle',
				kp: '月夜',
				kpUser: null,
				skp: null,
				skpUser: null,
				participants: [{ role: 'HO1', pcName: '灰谷 尋', plName: '夜坂' }],
				characters: [],
				outcome: '全生還',
				quote: 'セリフ',
				comment: '楽しかった',
				spoilerComment: null,
				memo: null,
				externalUrls: [],
				accentColor: null,
				coverFileId: null,
				coverFile: null,
				detailFileIds: [],
				detailFiles: [],
				noteId: null,
				clipId: null,
				clip: null,
				tags: [{ id: 't1', name: 'CoC', color: null, group: 'system', sortOrder: 0 }],
				schedules: [],
				createdAt: '2026-11-30T12:00:00.000Z',
				updatedAt: '2026-11-30T12:00:00.000Z',
			},
		]);
		expect(sessionCsv.startsWith('\uFEFF')).toBe(true);
		expect(sessionCsv).toContain("'=DangerousTitle");
		expect(sessionCsv).toContain('全生還');

		const charCsv = buildCharactersCsv([
			{
				id: 'c1',
				userId: 'u1',
				owner: null,
				visibility: 'public',
				name: '灰谷 尋',
				ruby: 'はいたに ひろ',
				system: 'CoC6',
				status: 'alive',
				gender: 'male',
				themeColor: '#66aa88',
				summary: '私立探偵',
				alignment: 'neutral_good',
				arcana: '0_fool',
				arcanaPosition: 'upright',
				age: 26,
				heightCm: 175,
				weightKg: 62,
				birthdayYear: null,
				birthdayMonth: 5,
				birthdayDay: 12,
				showBirthdayOnCalendar: true,
				notifyBirthday: true,
				profileFields: [{ key: '職業', value: '探偵' }],
				bioMarkdown: '紹介文',
				spoilerNotice: null,
				spoilerBody: null,
				externalUrls: [],
				avatarFileId: null,
				avatarFile: null,
				iconFileId: null,
				iconFile: null,
				profileFileIds: [],
				profileFiles: [],
				backgroundFileId: null,
				backgroundFile: null,
				detailFileIds: [],
				detailFiles: [],
				clipIds: [],
				clips: [],
				memo: null,
				tags: [],
				sessionCount: 3,
				createdAt: '2026-11-30T12:00:00.000Z',
				updatedAt: '2026-11-30T12:00:00.000Z',
			},
		]);
		expect(charCsv.startsWith('\uFEFF')).toBe(true);
		expect(charCsv).toContain('male');
		expect(charCsv).toContain('5/12');
	});

	test('offline HTML archive escapes script tags against XSS and renders cushions', () => {
		const html = buildOfflineArchiveHtml({
			ownerName: '<script>alert(1)</script>',
			exportedAt: new Date('2026-12-07T00:00:00Z'),
			sessions: [],
			characters: [],
			cushions: [{
				id: 'cu-1',
				accessMode: 'password',
				title: '<b>秘匿感想</b>',
				cautionText: 'ネタバレ注意',
				passwordHint: null,
				maskedPreview: null,
				bodyMarkdown: '本文 <script>evil()</script>',
				mediaFileIds: [],
				linkedSessionIds: [],
				linkedCharacterIds: [],
				createdAt: '2026-12-07T00:00:00.000Z',
				updatedAt: '2026-12-07T00:00:00.000Z',
			}],
		});
		expect(html).not.toContain('<script>alert(1)</script>');
		expect(html).not.toContain('<script>evil()</script>');
		expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
		expect(html).toContain('&lt;b&gt;秘匿感想&lt;/b&gt;');
		expect(html).toContain('クッションメモ (1)');
	});

	test('linked Fediverse users sanitize safely and never leak @mentions into note text', () => {
		const remote = sanitizeLinkedFediUser({
			acct: 'bob@misskey.io',
			name: 'ボブ',
			avatarUrl: 'https://misskey.io/avatar.png',
		});
		expect(remote?.acct).toBe('@bob@misskey.io');

		const participants = sanitizeParticipants([
			{ role: '', pcName: '', plName: 'ボブ', user: remote },
		]);
		expect(participants).toHaveLength(1);
		expect(participants[0].user?.acct).toBe('@bob@misskey.io');

		const rendered = renderMoonSessionReportText({
			system: '',
			scenarioTitle: 'イベント',
			participants,
		}, '{{participantsBlock}}');
		expect(rendered).toContain('ボブ');
		expect(rendered).not.toContain('@bob@misskey.io');
	});

	test('private calendar clamps session visibility to private and hides from non-owners', () => {
		const eff = resolveEffectiveVisibility('public', 'private');
		expect(eff).toBe('private');
		expect(canViewMoonArchiveVisibility(eff, 'owner1', { id: 'owner1', host: null })).toBe(true);
		expect(canViewMoonArchiveVisibility(eff, 'owner1', { id: 'otherLocal', host: null })).toBe(false);
		expect(canViewMoonArchiveVisibility(eff, 'owner1', { id: 'remote1', host: 'example.com' })).toBe(false);
		expect(canViewMoonArchiveVisibility(eff, 'owner1', null)).toBe(false);
	});

	test('memo calendar note uses 参加予定者 instead of PC/PL and never leaks @mentions', () => {
		const text = renderMoonMemoNoteText({
			title: '作業通話会',
			scheduleSummary: '2026/12/10 21:00',
			location: 'https://example.com/room',
			status: 'planned',
			participants: [
				{ role: '主催', pcName: '', plName: 'アリス', user: { acct: '@alice@example.org', name: 'アリス' } },
			],
			comment: '途中参加OKです',
			sessionUrl: 'https://minazukey.uk/moon/sessions/abc',
		});
		expect(text).toContain('📅 作業通話会');
		expect(text).toContain('場所/URL：https://example.com/room');
		expect(text).toContain('参加予定者：');
		expect(text).toContain('アリス（主催）');
		expect(text).not.toContain('PC/PL');
		expect(text).not.toContain('@alice@example.org');
	});
});
