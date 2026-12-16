/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export type MoonArchiveVisibility = 'public' | 'local' | 'private';
export type MoonSessionEntryType = 'memo' | 'trpg';
export type MoonRecurrenceFreq = 'daily' | 'weekly' | 'biweekly' | 'monthly';
export type MoonSessionStatus = 'want' | 'planned' | 'ongoing' | 'done' | 'canceled';

export const MOON_REMINDER_PRESETS = [
	{ minutes: 0, i18nKey: 'remindAtStart' },
	{ minutes: 15, i18nKey: 'remind15mBefore' },
	{ minutes: 30, i18nKey: 'remind30mBefore' },
	{ minutes: 60, i18nKey: 'remindOneHourBefore' },
	{ minutes: 180, i18nKey: 'remind3hBefore' },
	{ minutes: 1440, i18nKey: 'remindOneDayBefore' },
	{ minutes: 10080, i18nKey: 'remind1wBefore' },
] as const;

export function isHttpUrl(raw: string | null | undefined): boolean {
	if (!raw) return false;
	const trimmed = raw.trim();
	return /^https?:\/\/\S+$/i.test(trimmed);
}

export function expandRecurringLocalSchedules(opts: {
	startLocal: string;
	endLocal: string;
	allDay: boolean;
	freq: MoonRecurrenceFreq;
	mode: 'count' | 'until';
	count: number;
	untilDate: string;
}): { label: string; startLocal: string; endLocal: string; allDay: boolean }[] {
	if (!opts.startLocal.trim()) return [];
	const pad2 = (n: number) => String(n).padStart(2, '0');
	const parseLocal = (val: string, allDay: boolean): Date | null => {
		if (!val.trim()) return null;
		const d = allDay ? new Date(`${val.slice(0, 10)}T00:00:00`) : new Date(val);
		return Number.isNaN(d.getTime()) ? null : d;
	};
	const fmtLocal = (d: Date, allDay: boolean): string => {
		const dp = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
		if (allDay) return dp;
		return `${dp}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
	};

	const baseStart = parseLocal(opts.startLocal, opts.allDay);
	if (!baseStart) return [];
	const baseEnd = parseLocal(opts.endLocal, opts.allDay);
	const durationMs = baseEnd && baseEnd.getTime() >= baseStart.getTime()
		? baseEnd.getTime() - baseStart.getTime()
		: null;

	const validUntil = opts.mode === 'until'
		? (() => {
			if (!opts.untilDate.trim()) return null;
			const d = new Date(`${opts.untilDate.slice(0, 10)}T23:59:59`);
			return Number.isNaN(d.getTime()) ? null : d;
		})()
		: null;
	if (opts.mode === 'until' && !validUntil) return [];

	const maxLimit = opts.mode === 'count'
		? Math.min(Math.max(Math.trunc(opts.count) || 1, 1), 100)
		: 100;

	const out: { label: string; startLocal: string; endLocal: string; allDay: boolean }[] = [];
	const baseDay = baseStart.getDate();

	for (let i = 0; i < maxLimit; i++) {
		const occ = new Date(baseStart.getTime());
		if (i > 0) {
			switch (opts.freq) {
				case 'daily':
					occ.setDate(occ.getDate() + i);
					break;
				case 'weekly':
					occ.setDate(occ.getDate() + i * 7);
					break;
				case 'biweekly':
					occ.setDate(occ.getDate() + i * 14);
					break;
				case 'monthly': {
					occ.setDate(1);
					occ.setMonth(occ.getMonth() + i);
					const lastDay = new Date(occ.getFullYear(), occ.getMonth() + 1, 0).getDate();
					occ.setDate(Math.min(baseDay, lastDay));
					break;
				}
			}
		}
		if (validUntil && occ.getTime() > validUntil.getTime()) break;

		const occEnd = durationMs != null ? new Date(occ.getTime() + durationMs) : null;
		out.push({
			label: '',
			startLocal: fmtLocal(occ, opts.allDay),
			endLocal: occEnd ? fmtLocal(occEnd, opts.allDay) : '',
			allDay: opts.allDay,
		});
	}
	return out;
}
export type MoonSessionPlayStyle = '' | 'voice' | 'semi_text' | 'text' | 'offline' | 'other';
export type MoonSessionParticipationRole = '' | 'pl' | 'gm' | 'skp' | 'spectator';
export type MoonSessionSortOrder = 'played_desc' | 'played_asc' | 'created_desc' | 'title_asc';
export type MoonCharacterStatus = 'alive' | 'lost' | 'missing' | 'retired' | 'other';
export type MoonCharacterGender =
	| ''
	| 'male'
	| 'female'
	| 'androgynous'
	| 'intersex'
	| 'agender'
	| 'unknown'
	| 'other';
export type MoonCharacterAlignment =
	| ''
	| 'lawful_good'
	| 'neutral_good'
	| 'chaotic_good'
	| 'lawful_neutral'
	| 'true_neutral'
	| 'chaotic_neutral'
	| 'lawful_evil'
	| 'neutral_evil'
	| 'chaotic_evil';
export type MoonCharacterArcanaPosition = '' | 'upright' | 'reversed';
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

export const MOON_ALIGNMENTS = [
	{ id: 'lawful_good', i18nKey: 'alignLG', group: 'good', tint: '#2b6cb0' },
	{ id: 'neutral_good', i18nKey: 'alignNG', group: 'good', tint: '#3182ce' },
	{ id: 'chaotic_good', i18nKey: 'alignCG', group: 'good', tint: '#3b82f6' },
	{ id: 'lawful_neutral', i18nKey: 'alignLN', group: 'neutral', tint: '#6b46c1' },
	{ id: 'true_neutral', i18nKey: 'alignTN', group: 'neutral', tint: '#7c3aed' },
	{ id: 'chaotic_neutral', i18nKey: 'alignCN', group: 'neutral', tint: '#8b5cf6' },
	{ id: 'lawful_evil', i18nKey: 'alignLE', group: 'evil', tint: '#c53030' },
	{ id: 'neutral_evil', i18nKey: 'alignNE', group: 'evil', tint: '#dc2626' },
	{ id: 'chaotic_evil', i18nKey: 'alignCE', group: 'evil', tint: '#ef4444' },
] as const;

export const MOON_ZODIAC_SIGNS = [
	{ key: 'zodiacAries', symbol: '♈', range: '3/21〜4/19' },
	{ key: 'zodiacTaurus', symbol: '♉', range: '4/20〜5/20' },
	{ key: 'zodiacGemini', symbol: '♊', range: '5/21〜6/21' },
	{ key: 'zodiacCancer', symbol: '♋', range: '6/22〜7/22' },
	{ key: 'zodiacLeo', symbol: '♌', range: '7/23〜8/22' },
	{ key: 'zodiacVirgo', symbol: '♍', range: '8/23〜9/22' },
	{ key: 'zodiacLibra', symbol: '♎', range: '9/23〜10/23' },
	{ key: 'zodiacScorpio', symbol: '♏', range: '10/24〜11/22' },
	{ key: 'zodiacSagittarius', symbol: '♐', range: '11/23〜12/21' },
	{ key: 'zodiacCapricorn', symbol: '♑', range: '12/22〜1/19' },
	{ key: 'zodiacAquarius', symbol: '♒', range: '1/20〜2/18' },
	{ key: 'zodiacPisces', symbol: '♓', range: '2/19〜3/20' },
] as const;

export const MOON_MAJOR_ARCANA = [
	{ id: '0_fool', label: '0 愚者 (The Fool)' },
	{ id: '1_magician', label: 'I 魔術師 (The Magician)' },
	{ id: '2_high_priestess', label: 'II 女教皇 (The High Priestess)' },
	{ id: '3_empress', label: 'III 女帝 (The Empress)' },
	{ id: '4_emperor', label: 'IV 皇帝 (The Emperor)' },
	{ id: '5_hierophant', label: 'V 教皇 (The Hierophant)' },
	{ id: '6_lovers', label: 'VI 恋人 (The Lovers)' },
	{ id: '7_chariot', label: 'VII 戦車 (The Chariot)' },
	{ id: '8_strength', label: 'VIII 力 (Strength)' },
	{ id: '9_hermit', label: 'IX 隠者 (The Hermit)' },
	{ id: '10_wheel', label: 'X 運命の輪 (Wheel of Fortune)' },
	{ id: '11_justice', label: 'XI 正義 (Justice)' },
	{ id: '12_hanged_man', label: 'XII 吊された男 (The Hanged Man)' },
	{ id: '13_death', label: 'XIII 死神 (Death)' },
	{ id: '14_temperance', label: 'XIV 節制 (Temperance)' },
	{ id: '15_devil', label: 'XV 悪魔 (The Devil)' },
	{ id: '16_tower', label: 'XVI 塔 (The Tower)' },
	{ id: '17_star', label: 'XVII 星 (The Star)' },
	{ id: '18_moon', label: 'XVIII 月 (The Moon)' },
	{ id: '19_sun', label: 'XIX 太陽 (The Sun)' },
	{ id: '20_judgement', label: 'XX 審判 (Judgement)' },
	{ id: '21_world', label: 'XXI 世界 (The World)' },
] as const;

export type MoonCharacterProfileField = {
	key: string;
	value: string;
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

export type MoonTagHubResult = {
	tag: MoonPackedTag | null;
	sessions: MoonPackedSession[];
	characters: MoonPackedCharacter[];
};

export type MoonCalendarScheduleEvent = {
	kind: 'schedule' | 'played';
	id: string;
	scheduleId: string | null;
	sessionId: string;
	entryType: MoonSessionEntryType;
	scenarioTitle: string;
	system: string;
	status: MoonSessionStatus;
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
	visibility: MoonArchiveVisibility;
	kp: string | null;
	kpUser: MoonLinkedFediUser | null;
	participants: MoonSessionParticipant[];
	remindMinutesBefore: number[];
};

export type MoonCalendarBirthdayEvent = {
	characterId: string;
	name: string;
	ruby: string | null;
	system: string;
	themeColor: string | null;
	avatarUrl: string | null;
	birthdayYear: number | null;
	birthdayMonth: number;
	birthdayDay: number;
	date: string; // YYYY-MM-DD
};

export type MoonCalendarEventsResult = {
	schedules: MoonCalendarScheduleEvent[];
	birthdays: MoonCalendarBirthdayEvent[];
};

export type MoonExportFormat = 'csv_sessions' | 'csv_characters' | 'html_archive' | 'json_backup';

export function buildGoogleCalendarUrl(opts: {
	title: string;
	startAt: string;
	endAt?: string | null;
	allDay?: boolean;
	location?: string | null;
	details?: string;
}): string {
	const pad2 = (n: number) => String(n).padStart(2, '0');
	const start = new Date(opts.startAt);
	const params = new URLSearchParams();
	params.set('action', 'TEMPLATE');
	params.set('text', opts.title);

	if (!Number.isNaN(start.getTime())) {
		if (opts.allDay) {
			const fmtLocalDate = (d: Date) => `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
			const endBase = opts.endAt ? new Date(opts.endAt) : start;
			const endNext = new Date(endBase.getFullYear(), endBase.getMonth(), endBase.getDate() + 1);
			params.set('dates', `${fmtLocalDate(start)}/${fmtLocalDate(endNext)}`);
		} else {
			const fmtUtc = (d: Date) => `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;
			const end = opts.endAt && new Date(opts.endAt).getTime() > start.getTime()
				? new Date(opts.endAt)
				: new Date(start.getTime() + 2 * 60 * 60 * 1000);
			params.set('dates', `${fmtUtc(start)}/${fmtUtc(end)}`);
		}
	}

	if (opts.location?.trim()) {
		params.set('location', opts.location.trim());
	}

	if (opts.details?.trim()) {
		params.set('details', opts.details.trim());
	}

	return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export const MOON_MAX_DETAIL_IMAGES = 4;
export const MOON_MAX_PROFILE_IMAGES = 3;
export const MOON_MAX_CUSHION_MEDIA = 10;
export const MOON_MAX_CUSHIONS_PER_TARGET = 20;
export const MOON_ALLOWED_IMAGE_TYPES = ['image/webp', 'image/png', 'image/jpeg', 'image/avif'] as const;
export const MOON_CUSHION_MEDIA_TYPES = [
	'image/webp',
	'image/png',
	'image/jpeg',
	'image/avif',
	'image/gif',
	'video/mp4',
	'video/webm',
	'video/quicktime',
] as const;

export type MoonPackedClipSummary = {
	id: string;
	name: string;
	isPublic: boolean;
	description: string | null;
};

export type MoonCushionAccessMode = 'public' | 'password' | 'private';

export type MoonCushionLinkedSession = {
	id: string;
	scenarioTitle: string;
	system: string;
	entryType: MoonSessionEntryType;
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
	cautionRawText?: string | null;
	bodyMarkdown: string | null;
	mediaFileIds: string[];
	mediaFiles: MoonPackedCoverFile[];
};

export function isMediaInsertedInCushionBody(body: string, fileId: string): boolean {
	if (!body || !fileId) return false;
	const escaped = fileId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	return new RegExp(`^\\s*\\[media:${escaped}\\]\\s*$`, 'm').test(body);
}

export function parseAllowedVideoEmbedUrl(rawUrl: string): { provider: 'youtube' | 'niconico'; embedUrl: string; sourceUrl: string } | null {
	try {
		const u = new URL(rawUrl.trim());
		if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
		const host = u.hostname.toLowerCase().replace(/^www\./, '');

		if (host === 'youtube.com' || host === 'm.youtube.com') {
			let vid = u.searchParams.get('v');
			if (!vid && u.pathname.startsWith('/shorts/')) {
				vid = u.pathname.slice('/shorts/'.length).split('/')[0];
			} else if (!vid && u.pathname.startsWith('/embed/')) {
				vid = u.pathname.slice('/embed/'.length).split('/')[0];
			} else if (!vid && u.pathname.startsWith('/live/')) {
				vid = u.pathname.slice('/live/'.length).split('/')[0];
			}
			if (vid && /^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
				return {
					provider: 'youtube',
					embedUrl: `https://www.youtube-nocookie.com/embed/${vid}`,
					sourceUrl: u.toString(),
				};
			}
		} else if (host === 'youtu.be') {
			const vid = u.pathname.replace(/^\/+/, '').split('/')[0];
			if (vid && /^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
				return {
					provider: 'youtube',
					embedUrl: `https://www.youtube-nocookie.com/embed/${vid}`,
					sourceUrl: u.toString(),
				};
			}
		}

		if (host === 'nicovideo.jp' || host === 'sp.nicovideo.jp' || host === 'nico.ms') {
			const m = u.pathname.match(/\/(?:watch\/)?((?:sm|nm|so)\d+)/i);
			if (m?.[1]) {
				const vid = m[1].toLowerCase();
				return {
					provider: 'niconico',
					embedUrl: `https://embed.nicovideo.jp/watch/${vid}`,
					sourceUrl: u.toString(),
				};
			}
		}
	} catch {
		return null;
	}
	return null;
}

export function maskCushionInlineSpoilers(text: string): string {
	return text.replace(/\|\|([\s\S]+?)\|\|/g, (_m, inner: string) => {
		const cleanLen = Array.from(inner.trim()).length;
		const count = Math.min(Math.max(cleanLen, 3), 24);
		return '○'.repeat(count);
	});
}

export function unwrapCushionInlineSpoilers(text: string): string {
	return text.replace(/\|\|([\s\S]+?)\|\|/g, '$1');
}

export function buildCushionNoteShareText(
	cushion: Pick<MoonPackedCushionSummary, 'id' | 'title' | 'cautionText' | 'accessMode' | 'passwordHint'>,
	origin: string,
	hintLabel = 'Hint',
): string {
	const url = `${origin}/moon/cushions/${cushion.id}`;
	const lines: string[] = [];
	const prefix = cushion.accessMode === 'password' ? '🔐 ' : '🛡️ ';
	lines.push(`${prefix}${cushion.title}`);
	if (cushion.cautionText?.trim()) {
		lines.push(maskCushionInlineSpoilers(cushion.cautionText.trim()));
	}
	if (cushion.accessMode === 'password' && cushion.passwordHint?.trim()) {
		lines.push(`${hintLabel}: ${cushion.passwordHint.trim()}`);
	}
	lines.push('');
	lines.push(url);
	return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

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

export type MoonLinkedFediUser = {
	userId?: string | null;
	acct: string;
	name?: string | null;
	avatarUrl?: string | null;
};

export type MoonSessionParticipant = {
	role: string;
	pcName: string;
	plName: string;
	user?: MoonLinkedFediUser | null;
};

export function fediUserProfilePath(u: MoonLinkedFediUser): string {
	const clean = u.acct.replace(/^@+/, '');
	return `/@${clean}`;
}

export function buildGoogleCalendarSubscribeUrl(icsUrl: string): string {
	return `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(icsUrl)}`;
}

export type MoonExternalUrl = {
	label: string;
	url: string;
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

export const MOON_MAX_TEMPLATES = 5;

export const DEFAULT_MOON_REPORT_TEMPLATE = [
	'{{system}}',
	'「{{scenarioTitle}}」',
	'',
	'{{kpBlock}}',
	'{{participantsBlock}}',
	'{{outcome}}',
	'{{comment}}',
	'{{urlsBlock}}',
	'{{sessionUrl}}',
].join('\n');

export const MOON_TEMPLATE_VARIABLES = [
	{ token: '{{system}}', key: 'varSystem' },
	{ token: '{{scenarioTitle}}', key: 'varScenarioTitle' },
	{ token: '{{kpBlock}}', key: 'varKpBlock' },
	{ token: '{{kp}}', key: 'varKp' },
	{ token: '{{skp}}', key: 'varSkp' },
	{ token: '{{participantsBlock}}', key: 'varParticipantsBlock' },
	{ token: '{{participants}}', key: 'varParticipants' },
	{ token: '{{outcome}}', key: 'varOutcome' },
	{ token: '{{comment}}', key: 'varComment' },
	{ token: '{{urlsBlock}}', key: 'varUrlsBlock' },
	{ token: '{{sessionUrl}}', key: 'varSessionUrl' },
] as const;

export function renderMoonReportPreview(
	input: {
		system: string;
		scenarioTitle: string;
		kp?: string | null;
		skp?: string | null;
		participants?: MoonSessionParticipant[];
		outcome?: string | null;
		quote?: string | null;
		comment?: string | null;
		externalUrls?: MoonExternalUrl[];
		sessionUrl?: string | null;
	},
	template: string = DEFAULT_MOON_REPORT_TEMPLATE,
): string {
	const kpLines: string[] = [];
	if (input.kp?.trim()) kpLines.push(`KP：${input.kp.trim()}`);
	if (input.skp?.trim()) kpLines.push(`SKP：${input.skp.trim()}`);
	const kpBlock = kpLines.join('\n');

	const participantLines = (input.participants ?? [])
		.map(p => {
			const pair = [p.pcName.trim(), p.plName.trim()].filter(Boolean).join('/');
			const role = p.role.trim();
			if (role && pair) return `${role}：${pair}`;
			return role || pair;
		})
		.filter(Boolean);
	const participantsBlock = participantLines.length > 0 ? `PC/PL：\n${participantLines.join('\n')}` : '';

	const quoteTrimmed = input.quote?.trim() ?? '';
	const quoteBlock = quoteTrimmed
		? (quoteTrimmed.startsWith('**') && quoteTrimmed.endsWith('**') ? quoteTrimmed : `**${quoteTrimmed}**`)
		: '';

	const urlsBlock = (input.externalUrls ?? [])
		.filter(u => u.url.trim().length > 0)
		.map(u => (u.label.trim() ? `${u.label.trim()} ${u.url.trim()}` : u.url.trim()))
		.join('\n');

	const sessionUrl = input.sessionUrl?.trim() ?? '';

	const map: Record<string, string> = {
		system: input.system.trim(),
		scenarioTitle: input.scenarioTitle.trim(),
		kp: input.kp?.trim() ?? '',
		skp: input.skp?.trim() ?? '',
		kpBlock,
		participants: participantLines.join('\n'),
		participantsBlock,
		outcome: input.outcome?.trim() ?? '',
		quote: quoteTrimmed,
		quoteBlock,
		comment: input.comment?.trim() ?? '',
		urls: urlsBlock,
		urlsBlock,
		sessionUrl,
	};

	let rendered = template
		.replace(/\{\{(\w+)\}\}/g, (_m, key: string) => map[key] ?? '')
		.split('\n')
		.map(line => line.trimEnd())
		.join('\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();

	if (sessionUrl && !rendered.includes(sessionUrl)) {
		rendered = rendered ? `${rendered}\n\n${sessionUrl}` : sessionUrl;
	}
	return rendered;
}

export function renderMoonMemoNotePreview(input: {
	title: string;
	scheduleSummary?: string | null;
	location?: string | null;
	participants?: MoonSessionParticipant[];
	status?: string;
	comment?: string | null;
	externalUrls?: MoonExternalUrl[];
	sessionUrl?: string | null;
}): string {
	const sections: string[] = [];
	const title = input.title.trim();
	if (title) sections.push(`📅 ${title}`);

	const metaLines: string[] = [];
	if (input.scheduleSummary?.trim()) metaLines.push(`日時：${input.scheduleSummary.trim()}`);
	if (input.location?.trim()) metaLines.push(`場所/URL：${input.location.trim()}`);
	if (metaLines.length > 0) sections.push(metaLines.join('\n'));

	const attendeeLines = (input.participants ?? [])
		.map(p => {
			const name = (p.plName || p.pcName || p.user?.name || '').replace(/^@+/, '').trim();
			const role = p.role.trim();
			if (name && role) return `${name}（${role}）`;
			return name || role;
		})
		.filter(line => line.length > 0);
	if (attendeeLines.length > 0) {
		const heading = input.status === 'done' ? '参加者' : '参加予定者';
		sections.push(`${heading}：\n${attendeeLines.join('\n')}`);
	}

	if (input.comment?.trim()) sections.push(input.comment.trim());

	const urlsBlock = (input.externalUrls ?? [])
		.filter(u => u.url.trim().length > 0)
		.map(u => (u.label.trim() ? `${u.label.trim()} ${u.url.trim()}` : u.url.trim()))
		.join('\n');
	if (urlsBlock) sections.push(urlsBlock);

	if (input.sessionUrl?.trim()) sections.push(input.sessionUrl.trim());

	return sections
		.join('\n\n')
		.split('\n')
		.map(line => line.trimEnd())
		.join('\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}

export function formatMoonDateTimeShort(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatMoonScheduleRange(
	sc: { startAt: string; endAt: string | null; allDay: boolean },
	allDayLabel: string,
): string {
	const s = new Date(sc.startAt);
	if (Number.isNaN(s.getTime())) return '';
	const pad2 = (n: number) => String(n).padStart(2, '0');
	const dateKey = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
	const fmtDate = (d: Date) => `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
	const fmtDateTime = (d: Date) => `${fmtDate(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

	if (sc.allDay) {
		const startDateStr = fmtDate(s);
		if (!sc.endAt) return `${startDateStr} (${allDayLabel})`;
		const e = new Date(sc.endAt);
		if (Number.isNaN(e.getTime()) || dateKey(s) === dateKey(e)) return `${startDateStr} (${allDayLabel})`;
		return `${startDateStr} 〜 ${fmtDate(e)} (${allDayLabel})`;
	}

	const startStr = fmtDateTime(s);
	if (!sc.endAt) return startStr;
	const e = new Date(sc.endAt);
	if (Number.isNaN(e.getTime())) return startStr;
	if (dateKey(s) === dateKey(e)) {
		return `${startStr} 〜 ${pad2(e.getHours())}:${pad2(e.getMinutes())}`;
	}
	return `${startStr} 〜 ${fmtDateTime(e)}`;
}

export function formatMoonSessionDateRange(session: Pick<MoonPackedSession, 'playedAt' | 'playedEndAt' | 'schedules' | 'createdAt'>): string {
	const firstSched = session.schedules[0] ?? null;
	if (firstSched && (!session.playedAt || session.playedAt === firstSched.startAt)) {
		if (firstSched.allDay) {
			const s = formatMoonDateTimeShort(firstSched.startAt).slice(0, 10);
			const e = firstSched.endAt ? formatMoonDateTimeShort(firstSched.endAt).slice(0, 10) : '';
			return e && e !== s ? `${s} 〜 ${e}` : s;
		}
	}
	const startIso = session.playedAt ?? firstSched?.startAt ?? null;
	if (!startIso) return formatMoonDateTimeShort(session.createdAt).slice(0, 10);
	const endIso = session.playedEndAt ?? firstSched?.endAt ?? null;
	const startStr = formatMoonDateTimeShort(startIso);
	if (!endIso) return startStr;
	const endStr = formatMoonDateTimeShort(endIso);
	if (startStr.slice(0, 10) === endStr.slice(0, 10)) {
		return `${startStr} 〜 ${endStr.slice(11)}`;
	}
	return `${startStr} 〜 ${endStr}`;
}

export function getMoonSessionPrimaryYear(session: Pick<MoonPackedSession, 'playedAt' | 'schedules' | 'createdAt'>): number {
	const iso = session.playedAt ?? session.schedules[0]?.startAt ?? session.createdAt;
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
}

export function formatMoonArcanaLabel(arcanaId: string, position: MoonCharacterArcanaPosition, uprightLabel: string, reversedLabel: string): string {
	if (!arcanaId) return '';
	const found = MOON_MAJOR_ARCANA.find(a => a.id === arcanaId);
	const base = found ? found.label : arcanaId;
	if (position === 'reversed') return `${base}・${reversedLabel}`;
	if (position === 'upright') return `${base}・${uprightLabel}`;
	return base;
}

export function formatMoonBirthday(month: number | null, day: number | null, year?: number | null): string {
	if (month == null || day == null) return '';
	if (year != null) return `${year}/${month}/${day}`;
	return `${month}/${day}`;
}

export type MoonZodiacInfo = {
	symbol: string;
	key:
		| 'zodiacAries'
		| 'zodiacTaurus'
		| 'zodiacGemini'
		| 'zodiacCancer'
		| 'zodiacLeo'
		| 'zodiacVirgo'
		| 'zodiacLibra'
		| 'zodiacScorpio'
		| 'zodiacSagittarius'
		| 'zodiacCapricorn'
		| 'zodiacAquarius'
		| 'zodiacPisces';
};

export function getWesternZodiac(month: number | null, day: number | null): MoonZodiacInfo | null {
	if (month == null || day == null || month < 1 || month > 12 || day < 1 || day > 31) return null;
	const md = month * 100 + day;
	if (md >= 321 && md <= 419) return { symbol: '♈', key: 'zodiacAries' };
	if (md >= 420 && md <= 520) return { symbol: '♉', key: 'zodiacTaurus' };
	if (md >= 521 && md <= 621) return { symbol: '♊', key: 'zodiacGemini' };
	if (md >= 622 && md <= 722) return { symbol: '♋', key: 'zodiacCancer' };
	if (md >= 723 && md <= 822) return { symbol: '♌', key: 'zodiacLeo' };
	if (md >= 823 && md <= 922) return { symbol: '♍', key: 'zodiacVirgo' };
	if (md >= 923 && md <= 1023) return { symbol: '♎', key: 'zodiacLibra' };
	if (md >= 1024 && md <= 1122) return { symbol: '♏', key: 'zodiacScorpio' };
	if (md >= 1123 && md <= 1221) return { symbol: '♐', key: 'zodiacSagittarius' };
	if (md >= 1222 || md <= 119) return { symbol: '♑', key: 'zodiacCapricorn' };
	if (md >= 120 && md <= 218) return { symbol: '♒', key: 'zodiacAquarius' };
	return { symbol: '♓', key: 'zodiacPisces' };
}

export function getCharacterIconUrl(ch: Pick<MoonPackedCharacter, 'iconFile' | 'avatarFile'>, preferIcon = true): string | null {
	if (preferIcon && ch.iconFile) {
		return ch.iconFile.thumbnailUrl ?? ch.iconFile.url;
	}
	if (ch.avatarFile) {
		return ch.avatarFile.thumbnailUrl ?? ch.avatarFile.url;
	}
	if (ch.iconFile) {
		return ch.iconFile.thumbnailUrl ?? ch.iconFile.url;
	}
	return null;
}

export function getCharacterIconOriginalUrl(ch: Pick<MoonPackedCharacter, 'iconFile' | 'avatarFile'>, preferIcon = true): string | null {
	if (preferIcon && ch.iconFile) {
		return ch.iconFile.url;
	}
	if (ch.avatarFile) {
		return ch.avatarFile.url;
	}
	if (ch.iconFile) {
		return ch.iconFile.url;
	}
	return null;
}

export type MoonCharacterCardRatio = '1:1' | '4:5' | '16:9';

const STORAGE_CHAR_CARD_RATIO = 'moonArchive:charCardRatio';

export function getSavedCharacterCardRatio(): MoonCharacterCardRatio {
	try {
		const raw = window.localStorage.getItem(STORAGE_CHAR_CARD_RATIO);
		if (raw === '1:1' || raw === '4:5' || raw === '16:9') return raw;
	} catch {
		// ignore storage errors
	}
	return '4:5';
}

export function saveCharacterCardRatio(ratio: MoonCharacterCardRatio): void {
	try {
		window.localStorage.setItem(STORAGE_CHAR_CARD_RATIO, ratio);
	} catch {
		// ignore storage errors
	}
}

const STORAGE_LAST_SESSION_VIS = 'moonArchive:lastSessionVisibility';
const STORAGE_LAST_CHAR_VIS = 'moonArchive:lastCharacterVisibility';
const STORAGE_LAST_PROFILE_KEYS = 'moonArchive:lastProfileFieldKeys';

function isArchiveVis(v: string | null): v is MoonArchiveVisibility {
	return v === 'public' || v === 'local' || v === 'private';
}

export function getSavedDefaultVisibility(kind: 'session' | 'character'): MoonArchiveVisibility {
	try {
		const raw = window.localStorage.getItem(kind === 'session' ? STORAGE_LAST_SESSION_VIS : STORAGE_LAST_CHAR_VIS);
		if (isArchiveVis(raw)) return raw;
	} catch {
		// ignore storage errors
	}
	return 'public';
}

export function saveDefaultVisibility(kind: 'session' | 'character', vis: MoonArchiveVisibility): void {
	try {
		window.localStorage.setItem(kind === 'session' ? STORAGE_LAST_SESSION_VIS : STORAGE_LAST_CHAR_VIS, vis);
	} catch {
		// ignore storage errors
	}
}

export function getSavedProfileFieldKeys(): string[] {
	try {
		const raw = window.localStorage.getItem(STORAGE_LAST_PROFILE_KEYS);
		if (raw) {
			const parsed = JSON.parse(raw);
			if (Array.isArray(parsed)) {
				const keys = parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 30);
				if (keys.length > 0) return keys;
			}
		}
	} catch {
		// ignore storage errors
	}
	return ['職業', '出身', '一人称'];
}

export function saveProfileFieldKeys(keys: string[]): void {
	try {
		const cleaned = keys.map(k => k.trim()).filter(Boolean).slice(0, 30);
		if (cleaned.length > 0) {
			window.localStorage.setItem(STORAGE_LAST_PROFILE_KEYS, JSON.stringify(cleaned));
		}
	} catch {
		// ignore storage errors
	}
}

export type MoonProfileSectionLayout = 'full' | 'half';
export type MoonArchiveColorMode = 'site' | 'accent' | 'full';
export type MoonArchiveLayoutPreset = 'standard' | 'editorial' | 'minimal';

export type MoonArchiveThemeConfig = {
	colorMode: MoonArchiveColorMode;
	layoutPreset: MoonArchiveLayoutPreset;
	themeName: string | null;
	base: 'light' | 'dark' | null;
	accent: string | null;
	bg: string | null;
	panel: string | null;
	fg: string | null;
	divider: string | null;
};

export type MoonProfileSection = {
	id: string;
	title: string;
	body: string;
	defaultOpen: boolean;
	layout: MoonProfileSectionLayout;
};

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

