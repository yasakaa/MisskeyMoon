/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

function escapeHtml(raw: string): string {
	return raw
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function renderInline(escaped: string): string {
	let out = escaped;
	// Inline code
	out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
	// Safe links [label](https://...)
	out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="_link">$1</a>');
	// Bold
	out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
	// Strikethrough
	out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
	// Italic
	out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
	return out;
}

function splitTableRow(line: string): string[] {
	const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
	return trimmed.split('|').map(cell => cell.trim());
}

function isTableSeparator(line: string): boolean {
	const cells = splitTableRow(line);
	if (cells.length === 0) return false;
	return cells.every(c => /^:?-{3,}:?$/.test(c));
}

/**
 * XSS 安全な軽量 Markdown レンダラ（GFM テーブル・見出し・箇条書き・引用・装飾対応）。
 * 生 HTML は必ず先にエスケープし、リンクも http/https のみ許可する。
 */
export function renderMoonMarkdown(source: string | null | undefined): string {
	if (!source || !source.trim()) return '';
	const lines = source.replace(/\r\n?/g, '\n').split('\n');
	const html: string[] = [];
	let i = 0;

	while (i < lines.length) {
		const line = lines[i];

		// Blank line
		if (!line.trim()) {
			i++;
			continue;
		}

		// GFM Pipe Table
		if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
			const headers = splitTableRow(line);
			const sepCells = splitTableRow(lines[i + 1]);
			const aligns = sepCells.map(c => {
				if (c.startsWith(':') && c.endsWith(':')) return 'center';
				if (c.endsWith(':')) return 'right';
				return 'left';
			});
			i += 2;
			const bodyRows: string[][] = [];
			while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
				bodyRows.push(splitTableRow(lines[i]));
				i++;
			}
			const thHtml = headers.map((h, idx) => `<th style="text-align:${aligns[idx] ?? 'left'}">${renderInline(escapeHtml(h))}</th>`).join('');
			const trHtml = bodyRows.map(row => {
				const tds = headers.map((_h, idx) => `<td style="text-align:${aligns[idx] ?? 'left'}">${renderInline(escapeHtml(row[idx] ?? ''))}</td>`).join('');
				return `<tr>${tds}</tr>`;
			}).join('');
			html.push(`<div class="moon-md-table-wrap"><table><thead><tr>${thHtml}</tr></thead><tbody>${trHtml}</tbody></table></div>`);
			continue;
		}

		// Headings (# - ####)
		const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
		if (headingMatch) {
			const level = Math.min(headingMatch[1].length + 1, 5);
			html.push(`<h${level}>${renderInline(escapeHtml(headingMatch[2].trim()))}</h${level}>`);
			i++;
			continue;
		}

		// Horizontal rule
		if (/^(\*{3,}|-{3,}|_{3,})$/.test(line.trim())) {
			html.push('<hr/>');
			i++;
			continue;
		}

		// Blockquote
		if (line.trim().startsWith('>')) {
			const quoteLines: string[] = [];
			while (i < lines.length && lines[i].trim().startsWith('>')) {
				quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
				i++;
			}
			html.push(`<blockquote>${quoteLines.map(l => renderInline(escapeHtml(l))).join('<br/>')}</blockquote>`);
			continue;
		}

		// Unordered list
		if (/^\s*[-*+]\s+/.test(line)) {
			const items: string[] = [];
			while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
				items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
				i++;
			}
			html.push(`<ul>${items.map(it => `<li>${renderInline(escapeHtml(it))}</li>`).join('')}</ul>`);
			continue;
		}

		// Paragraph
		const paraLines: string[] = [];
		while (
			i < lines.length
			&& lines[i].trim()
			&& !/^#{1,4}\s+/.test(lines[i])
			&& !lines[i].trim().startsWith('>')
			&& !/^\s*[-*+]\s+/.test(lines[i])
			&& !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
		) {
			paraLines.push(lines[i]);
			i++;
		}
		html.push(`<p>${paraLines.map(l => renderInline(escapeHtml(l))).join('<br/>')}</p>`);
	}

	return html.join('\n');
}
