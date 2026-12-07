/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { MoonArchiveVisibility } from '@/models/moon-archive/MoonCalendar.js';
import type { MoonCharacterProfileField } from '@/models/moon-archive/MoonCharacter.js';
import type { MoonExternalUrl, MoonLinkedFediUser, MoonSessionParticipant } from '@/models/moon-archive/MoonSession.js';

export const MOON_ARCHIVE_LIMITS = {
	maxCalendarsPerUser: 2,
	maxTagsPerUser: 500,
	maxTemplatesPerUser: 5,
	maxSessionsPerUser: 2000,
	maxCharactersPerUser: 500,
	maxCharactersPerSession: 20,
	maxProfileFieldsPerCharacter: 30,
	maxDetailImagesPerSession: 4,
	maxDetailImagesPerCharacter: 4,
	maxExtraProfileImagesPerCharacter: 2,
	maxParticipantsPerSession: 100,
	maxSchedulesPerSession: 100,
	maxUrlsPerSession: 20,
	maxTagsPerEntity: 10,
	maxImageSizeBytes: 400 * 1024,
	allowedImageTypes: ['image/webp', 'image/png', 'image/jpeg', 'image/avif'] as readonly string[],
} as const;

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

const VISIBILITY_RANK: Record<MoonArchiveVisibility, number> = {
	private: 0,
	local: 1,
	public: 2,
};

/** カレンダーと卓レコードのうち、より制限の強い公開範囲を採用する。 */
export function resolveEffectiveVisibility(
	sessionVisibility: MoonArchiveVisibility,
	calendarVisibility?: MoonArchiveVisibility | null,
): MoonArchiveVisibility {
	if (!calendarVisibility) return sessionVisibility;
	return VISIBILITY_RANK[sessionVisibility] <= VISIBILITY_RANK[calendarVisibility]
		? sessionVisibility
		: calendarVisibility;
}

/** 閲覧者に対して指定の公開範囲が許可されているか判定する。 */
export function canViewMoonArchiveVisibility(
	visibility: MoonArchiveVisibility,
	ownerId: string,
	viewer: { id: string; host: string | null } | null | undefined,
): boolean {
	if (viewer && viewer.id === ownerId) return true;
	if (visibility === 'public') return true;
	if (visibility === 'local') return viewer != null && viewer.host == null;
	return false;
}

/** 許可された http/https URL のみ通す。 */
export function isSafeHttpUrl(raw: string): boolean {
	try {
		const parsed = new URL(raw);
		return parsed.protocol === 'http:' || parsed.protocol === 'https:';
	} catch {
		return false;
	}
}

/**
 * Fediverse アカウント参照をサニタイズする（管理用リンクのみ。通知・メンションには一切使用しない）。
 */
export function sanitizeLinkedFediUser(user: MoonLinkedFediUser | null | undefined): MoonLinkedFediUser | null {
	if (!user || typeof user !== 'object') return null;
	const rawAcct = (user.acct ?? '').trim().replace(/^@+/, '');
	if (!rawAcct || rawAcct.length > 250 || /[\s<>"'`]/.test(rawAcct)) return null;
	const avatarUrl = user.avatarUrl?.trim() || null;
	return {
		userId: user.userId?.trim().slice(0, 32) || null,
		acct: `@${rawAcct}`,
		name: user.name?.trim().slice(0, 128) || null,
		avatarUrl: avatarUrl && isSafeHttpUrl(avatarUrl) ? avatarUrl.slice(0, 2048) : null,
	};
}

export function sanitizeParticipants(items: MoonSessionParticipant[] | undefined): MoonSessionParticipant[] {
	if (!items) return [];
	return items
		.slice(0, MOON_ARCHIVE_LIMITS.maxParticipantsPerSession)
		.map(item => {
			const user = sanitizeLinkedFediUser(item.user);
			return {
				role: (item.role ?? '').trim().slice(0, 64),
				pcName: (item.pcName ?? '').trim().slice(0, 128),
				plName: (item.plName ?? '').trim().slice(0, 128),
				...(user ? { user } : {}),
			};
		})
		.filter(item => item.role.length > 0 || item.pcName.length > 0 || item.plName.length > 0 || item.user != null);
}

export function sanitizeExternalUrls(items: MoonExternalUrl[] | undefined): MoonExternalUrl[] {
	if (!items) return [];
	const result: MoonExternalUrl[] = [];
	for (const item of items.slice(0, MOON_ARCHIVE_LIMITS.maxUrlsPerSession)) {
		const url = (item.url ?? '').trim();
		if (!url || !isSafeHttpUrl(url)) continue;
		result.push({
			label: (item.label ?? '').trim().slice(0, 128),
			url: url.slice(0, 2048),
		});
	}
	return result;
}

export function sanitizeProfileFields(items: MoonCharacterProfileField[] | undefined): MoonCharacterProfileField[] {
	if (!items) return [];
	return items
		.slice(0, MOON_ARCHIVE_LIMITS.maxProfileFieldsPerCharacter)
		.map(item => ({
			key: (item.key ?? '').trim().slice(0, 64),
			value: (item.value ?? '').trim().slice(0, 256),
		}))
		.filter(item => item.key.length > 0 || item.value.length > 0);
}

export function sanitizeHexColor(raw: string | null | undefined): string | null {
	if (!raw) return null;
	const trimmed = raw.trim();
	if (/^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(trimmed)) return trimmed;
	return null;
}

export type MoonReportRenderInput = {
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
};

export function formatParticipantLine(p: MoonSessionParticipant): string {
	const namePair = [p.pcName, p.plName].filter(Boolean).join('/');
	if (p.role && namePair) return `${p.role}：${namePair}`;
	return p.role || namePair;
}

/** 卓報告レコードをテンプレート（既定またはカスタム）に従ってノート本文へ整形する。 */
export function renderMoonSessionReportText(
	input: MoonReportRenderInput,
	template: string = DEFAULT_MOON_REPORT_TEMPLATE,
): string {
	const kpLines: string[] = [];
	if (input.kp?.trim()) kpLines.push(`KP：${input.kp.trim()}`);
	if (input.skp?.trim()) kpLines.push(`SKP：${input.skp.trim()}`);
	const kpBlock = kpLines.join('\n');

	const participantLines = (input.participants ?? [])
		.map(formatParticipantLine)
		.filter(line => line.length > 0);
	const participantsBlock = participantLines.length > 0
		? `PC/PL：\n${participantLines.join('\n')}`
		: '';

	const quoteTrimmed = input.quote?.trim() ?? '';
	const quoteBlock = quoteTrimmed
		? (quoteTrimmed.startsWith('**') && quoteTrimmed.endsWith('**') ? quoteTrimmed : `**${quoteTrimmed}**`)
		: '';

	const urlsBlock = (input.externalUrls ?? [])
		.map(u => (u.label.trim() ? `${u.label.trim()} ${u.url}` : u.url))
		.join('\n');

	const sessionUrl = input.sessionUrl?.trim() ?? '';

	const replacements: Record<string, string> = {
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

	const raw = template.replace(/\{\{(\w+)\}\}/g, (_m, key: string) => replacements[key] ?? '');

	// 連続する空行を最大1行に整え、先頭・末尾の余分な空白行を除く。
	return raw
		.split('\n')
		.map(line => line.trimEnd())
		.join('\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}
