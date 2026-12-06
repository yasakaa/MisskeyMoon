<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div :class="$style.root">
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
		<div v-else :class="$style.mfmBlock">
			<Mfm :text="block.text"/>
		</div>
	</template>
</div>
</template>

<script lang="ts" setup>
import { computed } from 'vue';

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

type RichBlock = TextBlock | TableBlock;

const props = defineProps<{
	text?: string | null;
}>();

function splitTableRow(line: string): string[] {
	const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
	return trimmed.split('|').map(cell => cell.trim());
}

function isTableSeparator(line: string): boolean {
	const cells = splitTableRow(line);
	if (cells.length === 0) return false;
	return cells.every(c => /^:?-{3,}:?$/.test(c));
}

const blocks = computed<RichBlock[]>(() => {
	const src = props.text;
	if (!src || !src.trim()) return [];
	const lines = src.replace(/\r\n?/g, '\n').split('\n');
	const result: RichBlock[] = [];
	let buf: string[] = [];
	let i = 0;

	const flushText = () => {
		const joined = buf.join('\n').trim();
		if (joined) result.push({ type: 'mfm', text: joined });
		buf = [];
	};

	while (i < lines.length) {
		const line = lines[i];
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
	gap: 10px;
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
</style>
