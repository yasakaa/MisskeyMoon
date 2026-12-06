/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export type MoonArchiveVisibility = 'public' | 'local' | 'private';
export type MoonSessionStatus = 'want' | 'planned' | 'ongoing' | 'done' | 'canceled';
export type MoonSessionPlayStyle = '' | 'voice' | 'semi_text' | 'text' | 'offline' | 'other';
export type MoonSessionParticipationRole = '' | 'pl' | 'gm' | 'skp' | 'spectator';
export type MoonSessionSortOrder = 'played_desc' | 'played_asc' | 'created_desc' | 'title_asc';
export type MoonCharacterStatus = 'alive' | 'lost' | 'missing' | 'retired' | 'other';
export type MoonCharacterSortOrder = 'created_desc' | 'updated_desc' | 'name_asc';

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
	themeColor: string | null;
	summary: string | null;
	profileFields: MoonCharacterProfileField[];
	bioMarkdown: string | null;
	externalUrls: MoonExternalUrl[];
	avatarFileId: string | null;
	avatarFile: MoonPackedCoverFile | null;
	backgroundFileId: string | null;
	backgroundFile: MoonPackedCoverFile | null;
	detailFileIds: string[];
	detailFiles: MoonPackedCoverFile[];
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

export const MOON_MAX_DETAIL_IMAGES = 4;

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

export type MoonSessionParticipant = {
	role: string;
	pcName: string;
	plName: string;
};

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
	characters: MoonPackedSessionCharacterLink[];
	outcome: string | null;
	quote: string | null;
	comment: string | null;
	spoilerComment: string | null;
	memo: string | null;
	externalUrls: MoonExternalUrl[];
	coverFileId: string | null;
	coverFile: MoonPackedCoverFile | null;
	detailFileIds: string[];
	detailFiles: MoonPackedCoverFile[];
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

export const MOON_MAX_TEMPLATES = 5;

export const DEFAULT_MOON_REPORT_TEMPLATE = [
	'{{system}}',
	'「{{scenarioTitle}}」',
	'',
	'{{kpBlock}}',
	'{{participantsBlock}}',
	'{{outcome}}',
	'{{quoteBlock}}',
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
	{ token: '{{quoteBlock}}', key: 'varQuoteBlock' },
	{ token: '{{quote}}', key: 'varQuote' },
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

export function formatMoonDateTimeShort(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatMoonSessionDateRange(session: Pick<MoonPackedSession, 'playedAt' | 'playedEndAt' | 'schedules' | 'createdAt'>): string {
	const startIso = session.playedAt ?? session.schedules[0]?.startAt ?? null;
	if (!startIso) return formatMoonDateTimeShort(session.createdAt).slice(0, 10);
	const endIso = session.playedEndAt ?? session.schedules[0]?.endAt ?? null;
	const startStr = formatMoonDateTimeShort(startIso);
	if (!endIso) return startStr;
	const endStr = formatMoonDateTimeShort(endIso);
	if (startStr.slice(0, 10) === endStr.slice(0, 10)) {
		return `${startStr} → ${endStr.slice(11)}`;
	}
	return `${startStr} → ${endStr}`;
}

export function getMoonSessionPrimaryYear(session: Pick<MoonPackedSession, 'playedAt' | 'schedules' | 'createdAt'>): number {
	const iso = session.playedAt ?? session.schedules[0]?.startAt ?? session.createdAt;
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
}

