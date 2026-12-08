<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div :class="$style.root" class="_selectable">
	<template v-for="(block, idx) in blocks" :key="idx">
		<div v-if="block.type === 'table'" :class="$style.tableWrap">
			<table :class="$style.table">
				<thead>
					<tr>
						<th v-for="(h, cIdx) in block.headers" :key="cIdx" :style="{ textAlign: block.aligns[cIdx] ?? 'left' }">
							<Mfm :text="h"/>
						</th>
					</tr>
				</thead>
				<tbody>
					<tr v-for="(row, rIdx) in block.rows" :key="rIdx">
						<td v-for="(_h, cIdx) in block.headers" :key="cIdx" :style="{ textAlign: block.aligns[cIdx] ?? 'left' }">
							<Mfm :text="row[cIdx] ?? ''"/>
						</td>
					</tr>
				</tbody>
			</table>
		</div>

		<figure v-else-if="block.type === 'media'" :class="$style.mediaFigure">
			<div v-if="block.file.isSensitive && !isSensitiveRevealed(block.file.id)" :class="$style.sensitiveWrap">
				<button type="button" class="_button" :class="$style.sensitiveBtn" @click="revealSensitive(block.file.id)">
					<i class="ti ti-eye-off"></i>
					<span>{{ i18n.ts._moonArchive.hiddenImageLabel }}</span>
				</button>
			</div>
			<video
				v-else-if="block.file.type.startsWith('video/')"
				:src="block.file.url"
				controls
				playsinline
				preload="metadata"
				:class="$style.inlineVideo"
			></video>
			<button
				v-else
				type="button"
				class="_button"
				:class="$style.inlineImgBtn"
				@click="emit('openImage', block.file)"
			>
				<img :src="block.file.url" :alt="block.file.name" loading="lazy" :class="$style.inlineImg"/>
			</button>
		</figure>

		<div v-else-if="block.type === 'videoEmbed'" :class="$style.embedBox">
			<div v-if="activeEmbedKeys.has(`${idx}:${block.embedUrl}`)" :class="$style.embedFrameWrap">
				<iframe
					:src="block.embedUrl"
					:title="block.providerLabel"
					loading="lazy"
					referrerpolicy="strict-origin-when-cross-origin"
					allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
					allowfullscreen
					:class="$style.embedIframe"
				></iframe>
			</div>
			<div v-else :class="$style.embedPlaceholder">
				<div :class="$style.embedMeta">
					<i class="ti ti-player-play-filled"></i>
					<span :class="$style.embedProvider">{{ block.providerLabel }}</span>
					<span :class="$style.embedUrlText">{{ block.sourceUrl }}</span>
				</div>
				<div :class="$style.embedActions">
					<button type="button" class="_button" :class="$style.embedPlayBtn" @click="activateEmbed(`${idx}:${block.embedUrl}`)">
						<i class="ti ti-player-play"></i> {{ i18n.ts._moonArchive.embedLoadVideoBtn }}
					</button>
					<a :href="block.sourceUrl" target="_blank" rel="noopener noreferrer" class="_link" :class="$style.embedExtLink">
						<i class="ti ti-external-link"></i>
					</a>
				</div>
			</div>
		</div>

		<div v-else :class="$style.mfmBlock">
			<Mfm :text="block.text"/>
		</div>
	</template>
</div>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { i18n } from '@/i18n.js';
import { parseAllowedVideoEmbedUrl } from './types.js';
import type { MoonPackedCoverFile } from './types.js';

type TextBlock = {
	type: 'mfm';
	text: string;
};

type TableBlock = {
	type: 'table';
	headers: string[];
	aligns: ('left' | 'center' | 'right')[];
	rows: string[][];
};

type MediaBlock = {
	type: 'media';
	file: MoonPackedCoverFile;
};

type VideoEmbedBlock = {
	type: 'videoEmbed';
	providerLabel: string;
	embedUrl: string;
	sourceUrl: string;
};

type RichBlock = TextBlock | TableBlock | MediaBlock | VideoEmbedBlock;

const props = defineProps<{
	text?: string | null;
	mediaFiles?: MoonPackedCoverFile[];
	allowVideoEmbeds?: boolean;
	unwrapInlineSpoilers?: boolean;
	revealedSensitiveIds?: Set<string>;
}>();

const emit = defineEmits<{
	(ev: 'openImage', file: MoonPackedCoverFile): void;
	(ev: 'revealSensitive', fileId: string): void;
}>();

const localRevealedIds = ref<Set<string>>(new Set());
const activeEmbedKeys = ref<Set<string>>(new Set());

watch(() => props.text, () => {
	localRevealedIds.value = new Set();
	activeEmbedKeys.value = new Set();
});

function isSensitiveRevealed(id: string): boolean {
	return Boolean(props.revealedSensitiveIds?.has(id) || localRevealedIds.value.has(id));
}

function revealSensitive(id: string) {
	const next = new Set(localRevealedIds.value);
	next.add(id);
	localRevealedIds.value = next;
	emit('revealSensitive', id);
}

function activateEmbed(key: string) {
	const next = new Set(activeEmbedKeys.value);
	next.add(key);
	activeEmbedKeys.value = next;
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

function unwrapSpoilersOutsideCode(text: string): string {
	// Skip fenced code blocks and inline code spans so || operators in code stay intact
	const parts = text.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
	return parts.map((seg, idx) => (idx % 2 === 1 ? seg : seg.replace(/\|\|([\s\S]+?)\|\|/g, '$1'))).join('');
}

const mediaMap = computed(() => new Map((props.mediaFiles ?? []).map(f => [f.id, f])));

const blocks = computed<RichBlock[]>(() => {
	const raw = props.text;
	if (!raw || !raw.trim()) return [];
	const lines = raw.replace(/\r\n?/g, '\n').split('\n');
	const result: RichBlock[] = [];
	let buf: string[] = [];
	let i = 0;

	const flushText = () => {
		const joined = buf.join('\n').trim();
		if (joined) {
			const rendered = props.unwrapInlineSpoilers ? unwrapSpoilersOutsideCode(joined) : joined;
			result.push({ type: 'mfm', text: rendered });
		}
		buf = [];
	};

	while (i < lines.length) {
		const line = lines[i];
		const trimmed = line.trim();

		// Inline media placeholder: [media:FILE_ID] (ignore stale/deleted IDs cleanly)
		const mediaMatch = trimmed.match(/^\[media:([a-zA-Z0-9_-]+)\]$/);
		if (mediaMatch) {
			const file = mediaMap.value.get(mediaMatch[1]);
			flushText();
			if (file) {
				result.push({ type: 'media', file });
			}
			i++;
			continue;
		}

		// Video embed placeholder: [video](URL) or standalone allowed video URL
		if (props.allowVideoEmbeds) {
			const tagMatch = trimmed.match(/^\[video\]\((https?:\/\/[^\s)]+)\)$/);
			const candidateUrl = tagMatch
				? tagMatch[1]
				: (/^https?:\/\/\S+$/.test(trimmed) ? trimmed : null);
			if (candidateUrl) {
				const parsed = parseAllowedVideoEmbedUrl(candidateUrl);
				if (parsed) {
					flushText();
					result.push({
						type: 'videoEmbed',
						providerLabel: parsed.provider === 'youtube' ? 'YouTube' : 'Niconico',
						embedUrl: parsed.embedUrl,
						sourceUrl: parsed.sourceUrl,
					});
					i++;
					continue;
				}
			}
		}

		// Markdown table
		if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
			flushText();
			const headers = splitTableRow(line);
			const sepCells = splitTableRow(lines[i + 1]);
			const aligns = sepCells.map((c): 'left' | 'center' | 'right' => {
				if (c.startsWith(':') && c.endsWith(':')) return 'center';
				if (c.endsWith(':')) return 'right';
				return 'left';
			});
			i += 2;
			const rows: string[][] = [];
			while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
				rows.push(splitTableRow(lines[i]));
				i++;
			}
			result.push({ type: 'table', headers, aligns, rows });
			continue;
		}
		buf.push(line);
		i++;
	}
	flushText();
	return result;
});
</script>

<style lang="scss" module>
.root {
	display: flex;
	flex-direction: column;
	gap: 12px;
	line-height: 1.7;
	word-break: break-word;
}

.mfmBlock {
	white-space: pre-wrap;
}

.tableWrap {
	overflow-x: auto;
}

.table {
	width: 100%;
	border-collapse: collapse;
	font-size: 0.92em;

	th, td {
		border: 1px solid var(--MI_THEME-divider);
		padding: 7px 11px;
		vertical-align: middle;
	}

	th {
		background: var(--MI_THEME-bg);
		font-weight: 700;
	}
}

.mediaFigure {
	margin: 0;
	display: flex;
	justify-content: center;
}

.inlineImgBtn {
	padding: 0;
	border-radius: 10px;
	overflow: hidden;
	border: 1px solid var(--MI_THEME-divider);
	max-width: 100%;
	cursor: zoom-in;
}

.inlineImg {
	display: block;
	max-width: 100%;
	max-height: 540px;
	width: auto;
	height: auto;
	object-fit: contain;
}

.inlineVideo {
	max-width: 100%;
	max-height: 520px;
	border-radius: 10px;
	background: #000;
}

.sensitiveWrap {
	width: 100%;
	max-width: 480px;
	min-height: 140px;
	border-radius: 10px;
	border: 1px dashed var(--MI_THEME-divider);
	background: var(--MI_THEME-bg);
	display: flex;
	align-items: center;
	justify-content: center;
}

.sensitiveBtn {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	padding: 10px 16px;
	border-radius: 999px;
	background: var(--MI_THEME-panel);
	border: 1px solid var(--MI_THEME-divider);
	font-weight: 600;
}

.embedBox {
	border-radius: 10px;
	overflow: hidden;
	border: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-bg);
}

.embedFrameWrap {
	position: relative;
	width: 100%;
	aspect-ratio: 16 / 9;
	background: #000;
}

.embedIframe {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	border: none;
}

.embedPlaceholder {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	flex-wrap: wrap;
	padding: 12px 14px;
}

.embedMeta {
	display: flex;
	align-items: center;
	gap: 8px;
	min-width: 0;
	flex: 1;
}

.embedProvider {
	font-weight: 700;
	font-size: 0.9em;
	flex-shrink: 0;
}

.embedUrlText {
	font-size: 0.8em;
	opacity: 0.68;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.embedActions {
	display: inline-flex;
	align-items: center;
	gap: 8px;
}

.embedPlayBtn {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 5px 12px;
	border-radius: 999px;
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	font-size: 0.84em;
	font-weight: 700;
}

.embedExtLink {
	opacity: 0.75;
	padding: 4px;
}
</style>
