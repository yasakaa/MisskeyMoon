/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { MoonPackedCharacter, MoonPackedSession } from './MoonArchiveService.js';

export type MoonIcsScheduleItem = {
	uid: string;
	summary: string;
	location?: string | null;
	description?: string | null;
	url?: string | null;
	startAt: Date;
	endAt?: Date | null;
	allDay: boolean;
	remindMinutesBefore?: number[];
};

export type MoonIcsBirthdayItem = {
	uid: string;
	characterName: string;
	system?: string | null;
	url?: string | null;
	month: number;
	day: number;
};

export type MoonExpandedBirthday = {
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

function pad2(n: number): string {
	return String(n).padStart(2, '0');
}

function formatIcsUtcTimestamp(d: Date): string {
	return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;
}

function formatIcsDateJst(d: Date): string {
	// Convert instant to JST (UTC+9) calendar date for all-day TRPG events
	const jst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
	return `${jst.getUTCFullYear()}${pad2(jst.getUTCMonth() + 1)}${pad2(jst.getUTCDate())}`;
}

export function escapeIcsText(input: string): string {
	return input
		.replace(/\\/g, '\\\\')
		.replace(/\r\n/g, '\\n')
		.replace(/\r/g, '\\n')
		.replace(/\n/g, '\\n')
		.replace(/;/g, '\\;')
		.replace(/,/g, '\\,');
}

function foldIcsLine(line: string): string {
	// RFC 5545 section 3.1: fold lines longer than 75 octets cleanly
	if (Buffer.byteLength(line, 'utf8') <= 75) return line;
	const parts: string[] = [];
	let current = '';
	let currentBytes = 0;
	for (const ch of line) {
		const chBytes = Buffer.byteLength(ch, 'utf8');
		const limit = parts.length === 0 ? 75 : 74;
		if (currentBytes + chBytes > limit && current.length > 0) {
			parts.push(current);
			current = ch;
			currentBytes = chBytes;
		} else {
			current += ch;
			currentBytes += chBytes;
		}
	}
	if (current.length > 0) parts.push(current);
	return parts.join('\r\n ');
}

/**
 * RFC 5545 準拠の iCalendar (.ics) 文字列を生成する。
 */
export function buildIcsCalendar(opts: {
	calendarName: string;
	prodId?: string;
	events: MoonIcsScheduleItem[];
	birthdays?: MoonIcsBirthdayItem[];
	now?: Date;
}): string {
	const nowStamp = formatIcsUtcTimestamp(opts.now ?? new Date());
	const lines: string[] = [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		`PRODID:${opts.prodId ?? '-//MisskeyMoon//Calendar//JA'}`,
		'CALSCALE:GREGORIAN',
		'METHOD:PUBLISH',
		`X-WR-CALNAME:${escapeIcsText(opts.calendarName)}`,
		'X-WR-TIMEZONE:Asia/Tokyo',
	];

	for (const ev of opts.events) {
		lines.push('BEGIN:VEVENT');
		lines.push(`UID:${ev.uid}`);
		lines.push(`DTSTAMP:${nowStamp}`);
		if (ev.allDay) {
			const startStr = formatIcsDateJst(ev.startAt);
			const endBase = ev.endAt && ev.endAt.getTime() > ev.startAt.getTime()
				? new Date(ev.endAt.getTime() + 24 * 60 * 60 * 1000)
				: new Date(ev.startAt.getTime() + 24 * 60 * 60 * 1000);
			lines.push(`DTSTART;VALUE=DATE:${startStr}`);
			lines.push(`DTEND;VALUE=DATE:${formatIcsDateJst(endBase)}`);
		} else {
			const endAt = ev.endAt && ev.endAt.getTime() > ev.startAt.getTime()
				? ev.endAt
				: new Date(ev.startAt.getTime() + 2 * 60 * 60 * 1000);
			lines.push(`DTSTART:${formatIcsUtcTimestamp(ev.startAt)}`);
			lines.push(`DTEND:${formatIcsUtcTimestamp(endAt)}`);
		}
		lines.push(`SUMMARY:${escapeIcsText(ev.summary)}`);
		if (ev.location?.trim()) {
			lines.push(`LOCATION:${escapeIcsText(ev.location.trim())}`);
		}
		if (ev.description?.trim()) {
			lines.push(`DESCRIPTION:${escapeIcsText(ev.description.trim())}`);
		}
		if (ev.url?.trim()) {
			lines.push(`URL:${ev.url.trim()}`);
		}
		for (const mins of (ev.remindMinutesBefore ?? [])) {
			if (!Number.isFinite(mins) || mins < 0) continue;
			lines.push('BEGIN:VALARM');
			lines.push('ACTION:DISPLAY');
			lines.push(`TRIGGER:-PT${Math.trunc(mins)}M`);
			lines.push(`DESCRIPTION:${escapeIcsText(ev.summary)}`);
			lines.push('END:VALARM');
		}
		lines.push('END:VEVENT');
	}

	const refYear = (opts.now ?? new Date()).getUTCFullYear();
	for (const bd of (opts.birthdays ?? [])) {
		const m = Math.max(1, Math.min(12, Math.trunc(bd.month)));
		const d = Math.max(1, Math.min(31, Math.trunc(bd.day)));
		// Use a leap year (2024) as DTSTART anchor so Feb 29 stays valid across yearly recurrence
		const anchorYear = m === 2 && d === 29 ? 2024 : refYear;
		const dtStart = `${anchorYear}${pad2(m)}${pad2(d)}`;
		const nextDay = new Date(Date.UTC(anchorYear, m - 1, d + 1));
		const dtEnd = `${nextDay.getUTCFullYear()}${pad2(nextDay.getUTCMonth() + 1)}${pad2(nextDay.getUTCDate())}`;
		const title = bd.system
			? `🎂 ${bd.characterName} (${bd.system}) 誕生日`
			: `🎂 ${bd.characterName} 誕生日`;

		lines.push('BEGIN:VEVENT');
		lines.push(`UID:${bd.uid}`);
		lines.push(`DTSTAMP:${nowStamp}`);
		lines.push(`DTSTART;VALUE=DATE:${dtStart}`);
		lines.push(`DTEND;VALUE=DATE:${dtEnd}`);
		lines.push('RRULE:FREQ=YEARLY');
		lines.push(`SUMMARY:${escapeIcsText(title)}`);
		if (bd.url?.trim()) {
			lines.push(`URL:${bd.url.trim()}`);
		}
		lines.push('END:VEVENT');
	}

	lines.push('END:VCALENDAR');
	return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

function isLeapYear(year: number): boolean {
	return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * 指定された期間 [start, end] 内に含まれるキャラクター誕生日イベントを年単位で展開する。
 */
export function expandCharacterBirthdaysInRange(
	characters: Array<{
		id: string;
		name: string;
		ruby: string | null;
		system: string;
		themeColor: string | null;
		avatarUrl: string | null;
		birthdayYear: number | null;
		birthdayMonth: number | null;
		birthdayDay: number | null;
	}>,
	start: Date,
	end: Date,
): MoonExpandedBirthday[] {
	const startYear = start.getUTCFullYear() - 1;
	const endYear = end.getUTCFullYear() + 1;
	const startMs = start.getTime();
	const endMs = end.getTime();
	const out: MoonExpandedBirthday[] = [];

	for (const ch of characters) {
		if (ch.birthdayMonth == null || ch.birthdayDay == null) continue;
		const m = ch.birthdayMonth;
		const rawD = ch.birthdayDay;
		for (let year = startYear; year <= endYear; year++) {
			const maxDayInMonth = new Date(Date.UTC(year, m, 0)).getUTCDate();
			const day = m === 2 && rawD === 29 && !isLeapYear(year)
				? 28
				: Math.min(rawD, maxDayInMonth);
			// Noon UTC safely sits on the same calendar date in JST (21:00 JST)
			const occMs = Date.UTC(year, m - 1, day, 0, 0, 0);
			if (occMs < startMs || occMs > endMs) continue;
			out.push({
				characterId: ch.id,
				name: ch.name,
				ruby: ch.ruby,
				system: ch.system,
				themeColor: ch.themeColor,
				avatarUrl: ch.avatarUrl,
				birthdayYear: ch.birthdayYear,
				birthdayMonth: m,
				birthdayDay: rawD,
				date: `${year}-${pad2(m)}-${pad2(day)}`,
			});
		}
	}

	out.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
	return out;
}

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
	if (value == null) return '';
	let s = String(value);
	// Guard against spreadsheet formula injection
	if (/^[=+\-@\t\r]/.test(s)) {
		s = `'${s}`;
	}
	if (/[",\r\n]/.test(s)) {
		return `"${s.replace(/"/g, '""')}"`;
	}
	return s;
}

export function buildSessionsCsv(sessions: MoonPackedSession[]): string {
	const header = [
		'ID',
		'種別',
		'ステータス',
		'公開範囲',
		'システム',
		'タイトル/シナリオ名',
		'場所/URL',
		'日時(開始)',
		'日時(終了)',
		'形式',
		'参加区分',
		'KP/GM',
		'SKP',
		'参加者',
		'紐づけキャラ',
		'結果',
		'メモ/感想',
		'ネタバレメモ',
		'自分用メモ',
		'タグ',
		'関連URL',
		'作成日時',
	];

	const rows: string[] = [header.map(escapeCsvCell).join(',')];
	for (const s of sessions) {
		const participantsText = s.participants
			.map(p => [p.role, p.pcName, p.plName ? `(${p.plName})` : ''].filter(Boolean).join(' '))
			.join(' / ');
		const charsText = s.characters
			.map(c => c.roleLabel ? `${c.roleLabel}:${c.name}` : c.name)
			.join(' / ');
		const tagsText = s.tags.map(t => t.name).join(' / ');
		const urlsText = s.externalUrls.map(u => u.label ? `${u.label}: ${u.url}` : u.url).join(' / ');

		rows.push([
			s.id,
			s.entryType === 'memo' ? '通常メモ' : 'TRPG',
			s.status,
			s.visibility,
			s.system,
			s.scenarioTitle,
			s.location ?? '',
			s.playedAt ?? '',
			s.playedEndAt ?? '',
			s.playStyle,
			s.participationRole,
			s.kp ?? '',
			s.skp ?? '',
			participantsText,
			charsText,
			s.outcome ?? '',
			s.comment ?? '',
			s.spoilerComment ?? '',
			s.memo ?? '',
			tagsText,
			urlsText,
			s.createdAt,
		].map(escapeCsvCell).join(','));
	}

	return `\uFEFF${rows.join('\r\n')}\r\n`;
}

export function buildCharactersCsv(characters: MoonPackedCharacter[]): string {
	const header = [
		'ID',
		'公開範囲',
		'名前',
		'よみがな',
		'システム',
		'状態',
		'性別',
		'年齢',
		'身長(cm)',
		'体重(kg)',
		'誕生日',
		'アライメント',
		'アルカナ',
		'イメージカラー',
		'ひとこと',
		'プロフィール項目',
		'紹介文',
		'ネタバレ注意書き',
		'ネタバレ本文',
		'非公開メモ',
		'タグ',
		'関連URL',
		'参加卓数',
		'作成日時',
	];

	const rows: string[] = [header.map(escapeCsvCell).join(',')];
	for (const c of characters) {
		const bday = c.birthdayMonth && c.birthdayDay
			? (c.birthdayYear != null ? `${c.birthdayYear}/${c.birthdayMonth}/${c.birthdayDay}` : `${c.birthdayMonth}/${c.birthdayDay}`)
			: '';
		const arcanaText = c.arcana ? `${c.arcana}${c.arcanaPosition ? ` (${c.arcanaPosition})` : ''}` : '';
		const fieldsText = c.profileFields.map(f => `${f.key}: ${f.value}`).join(' / ');
		const tagsText = c.tags.map(t => t.name).join(' / ');
		const urlsText = c.externalUrls.map(u => u.label ? `${u.label}: ${u.url}` : u.url).join(' / ');

		rows.push([
			c.id,
			c.visibility,
			c.name,
			c.ruby ?? '',
			c.system,
			c.status,
			c.gender,
			c.age ?? '',
			c.heightCm ?? '',
			c.weightKg ?? '',
			bday,
			c.alignment,
			arcanaText,
			c.themeColor ?? '',
			c.summary ?? '',
			fieldsText,
			c.bioMarkdown ?? '',
			c.spoilerNotice ?? '',
			c.spoilerBody ?? '',
			c.memo ?? '',
			tagsText,
			urlsText,
			c.sessionCount,
			c.createdAt,
		].map(escapeCsvCell).join(','));
	}

	return `\uFEFF${rows.join('\r\n')}\r\n`;
}

export function escapeHtml(input: string): string {
	return input
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function nl2brEscaped(input: string | null | undefined): string {
	if (!input) return '';
	return escapeHtml(input).replace(/\r?\n/g, '<br>');
}

export type MoonExportCushionItem = {
	id: string;
	accessMode: 'public' | 'password' | 'private';
	title: string;
	cautionText: string | null;
	passwordHint: string | null;
	maskedPreview: string | null;
	bodyMarkdown: string;
	mediaFileIds: string[];
	linkedSessionIds: string[];
	linkedCharacterIds: string[];
	createdAt: string;
	updatedAt: string;
};

/**
 * オフラインで単体閲覧できる XSS 安全な静的 HTML アーカイブを生成する。
 */
export function buildOfflineArchiveHtml(opts: {
	ownerName: string;
	exportedAt: Date;
	sessions: MoonPackedSession[];
	characters: MoonPackedCharacter[];
	cushions?: MoonExportCushionItem[];
}): string {
	const title = `${opts.ownerName} - TRPGアーカイブ`;
	const exportedStr = opts.exportedAt.toISOString();
	const cushions = opts.cushions ?? [];

	const sessionCards = opts.sessions.map(s => {
		const tagsHtml = s.tags.map(t => `<span class="tag">#${escapeHtml(t.name)}</span>`).join(' ');
		const charsHtml = s.characters.map(c => `<span class="badge">${escapeHtml(c.roleLabel ? `${c.roleLabel}: ${c.name}` : c.name)}</span>`).join(' ');
		const participantsHtml = s.participants.length > 0
			? `<div class="meta">参加: ${s.participants.map(p => escapeHtml([p.role, p.pcName, p.plName ? `(${p.plName})` : ''].filter(Boolean).join(' '))).join(' / ')}</div>`
			: '';
		const urlsHtml = s.externalUrls.length > 0
			? `<div class="row">${s.externalUrls.map(u => `<a class="tag" href="${escapeHtml(u.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(u.label || u.url)}</a>`).join(' ')}</div>`
			: '';
		const metaParts = [
			s.entryType === 'memo' ? '通常メモ' : 'TRPG',
			s.system ? escapeHtml(s.system) : '',
			s.playedAt ? escapeHtml(s.playedAt.slice(0, 10)) : '',
			s.location ? `場所: ${escapeHtml(s.location)}` : '',
			s.outcome ? escapeHtml(s.outcome) : '',
			s.kp ? `KP: ${escapeHtml(s.kp)}` : '',
			s.skp ? `SKP: ${escapeHtml(s.skp)}` : '',
		].filter(Boolean).join(' / ');

		return `<article class="card">
	<h3>${escapeHtml(s.scenarioTitle)}</h3>
	<div class="meta">${metaParts}</div>
	${participantsHtml}
	${charsHtml ? `<div class="row">${charsHtml}</div>` : ''}
	${tagsHtml ? `<div class="row">${tagsHtml}</div>` : ''}
	${urlsHtml}
	${s.comment ? `<p>${nl2brEscaped(s.comment)}</p>` : ''}
	${s.spoilerComment ? `<details><summary>ネタバレ感想</summary><p>${nl2brEscaped(s.spoilerComment)}</p></details>` : ''}
	${s.memo ? `<details><summary>非公開メモ</summary><p>${nl2brEscaped(s.memo)}</p></details>` : ''}
</article>`;
	}).join('\n');

	const characterCards = opts.characters.map(c => {
		const tagsHtml = c.tags.map(t => `<span class="tag">#${escapeHtml(t.name)}</span>`).join(' ');
		const urlsHtml = c.externalUrls.length > 0
			? `<div class="row">${c.externalUrls.map(u => `<a class="tag" href="${escapeHtml(u.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(u.label || u.url)}</a>`).join(' ')}</div>`
			: '';
		const specs = [
			c.system ? escapeHtml(c.system) : '',
			c.gender ? `性別: ${escapeHtml(c.gender)}` : '',
			c.age != null ? `${c.age}歳` : '',
			c.heightCm != null ? `${c.heightCm}cm` : '',
			c.weightKg != null ? `${c.weightKg}kg` : '',
			c.birthdayMonth && c.birthdayDay
				? `誕生日: ${c.birthdayYear != null ? `${c.birthdayYear}/` : ''}${c.birthdayMonth}/${c.birthdayDay}`
				: '',
			c.alignment ? `アライメント: ${escapeHtml(c.alignment)}` : '',
			c.arcana ? `アルカナ: ${escapeHtml(c.arcana)}${c.arcanaPosition ? ` (${escapeHtml(c.arcanaPosition)})` : ''}` : '',
		].filter(Boolean).join(' / ');
		const fieldsHtml = c.profileFields.length > 0
			? `<dl class="fields">${c.profileFields.map(f => `<dt>${escapeHtml(f.key)}</dt><dd>${escapeHtml(f.value)}</dd>`).join('')}</dl>`
			: '';

		return `<article class="card">
	<h3>${escapeHtml(c.name)}${c.ruby ? ` <small>(${escapeHtml(c.ruby)})</small>` : ''}</h3>
	<div class="meta">${specs}</div>
	${c.summary ? `<p><strong>${escapeHtml(c.summary)}</strong></p>` : ''}
	${tagsHtml ? `<div class="row">${tagsHtml}</div>` : ''}
	${urlsHtml}
	${fieldsHtml}
	${c.bioMarkdown ? `<p>${nl2brEscaped(c.bioMarkdown)}</p>` : ''}
	${c.spoilerBody ? `<details><summary>${escapeHtml(c.spoilerNotice || 'ネタバレメモ')}</summary><p>${nl2brEscaped(c.spoilerBody)}</p></details>` : ''}
	${c.memo ? `<details><summary>非公開メモ</summary><p>${nl2brEscaped(c.memo)}</p></details>` : ''}
</article>`;
	}).join('\n');

	const cushionCards = cushions.map(cu => {
		const modeLabel = cu.accessMode === 'private' ? '自分のみ' : cu.accessMode === 'password' ? 'パスワード保護' : '誰でも';
		return `<article class="card">
	<h3>${escapeHtml(cu.title)}</h3>
	<div class="meta">${modeLabel} / ${escapeHtml(cu.createdAt.slice(0, 10))}</div>
	${cu.cautionText ? `<p><em>${escapeHtml(cu.cautionText)}</em></p>` : ''}
	<details><summary>本文を開く</summary><p>${nl2brEscaped(cu.bodyMarkdown)}</p></details>
</article>`;
	}).join('\n');

	return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(title)}</title>
<style>
:root { color-scheme: light dark; --bg: #f6f7f9; --card: #ffffff; --fg: #1f242d; --muted: #647082; --border: #dce2ea; --accent: #4c6ef5; }
@media (prefers-color-scheme: dark) { :root { --bg: #12151b; --card: #1b202a; --fg: #e7ebf2; --muted: #98a4b8; --border: #2c3445; --accent: #7c9aff; } }
body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; background: var(--bg); color: var(--fg); margin: 0; padding: 24px; line-height: 1.65; }
main { max-width: 1040px; margin: 0 auto; }
header { border-bottom: 1px solid var(--border); padding-bottom: 12px; margin-bottom: 24px; }
nav { display: flex; gap: 12px; margin-top: 8px; flex-wrap: wrap; }
nav a { color: var(--accent); text-decoration: none; font-weight: 600; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; }
.card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px; }
.card h3 { margin: 0 0 6px; font-size: 1.08rem; }
.meta { font-size: 0.85rem; color: var(--muted); margin-bottom: 8px; }
.row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.tag, .badge { font-size: 0.78rem; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--border); color: inherit; text-decoration: none; }
blockquote { margin: 8px 0; padding: 6px 10px; border-left: 3px solid var(--accent); color: var(--muted); }
dl.fields { display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; font-size: 0.88rem; margin: 8px 0; }
dl.fields dt { font-weight: 700; }
dl.fields dd { margin: 0; }
details { margin-top: 8px; padding: 8px; border: 1px dashed var(--border); border-radius: 8px; }
summary { cursor: pointer; font-weight: 600; }
</style>
</head>
<body>
<main>
<header>
	<h1>${escapeHtml(title)}</h1>
	<div class="meta">Exported at ${escapeHtml(exportedStr)} / 卓記録 ${opts.sessions.length}件 / キャラクター ${opts.characters.length}件${cushions.length > 0 ? ` / クッションメモ ${cushions.length}件` : ''}</div>
	<nav>
		<a href="#sessions">卓記録 (${opts.sessions.length})</a>
		<a href="#characters">キャラクター (${opts.characters.length})</a>
		${cushions.length > 0 ? `<a href="#cushions">クッションメモ (${cushions.length})</a>` : ''}
	</nav>
</header>
<section id="sessions">
	<h2>卓記録 (${opts.sessions.length})</h2>
	<div class="grid">
${sessionCards}
	</div>
</section>
<section id="characters" style="margin-top: 32px;">
	<h2>キャラクター (${opts.characters.length})</h2>
	<div class="grid">
${characterCards}
	</div>
</section>
${cushions.length > 0 ? `<section id="cushions" style="margin-top: 32px;">
	<h2>クッションメモ (${cushions.length})</h2>
	<div class="grid">
${cushionCards}
	</div>
</section>` : ''}
</main>
</body>
</html>
`;
}
