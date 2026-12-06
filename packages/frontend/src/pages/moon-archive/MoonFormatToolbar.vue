<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div :class="$style.bar">
	<button type="button" class="_button" :class="$style.btn" @click="insertTable">
		<i class="ti ti-table-plus"></i> {{ i18n.ts._moonArchive.fmtTable }}
	</button>
	<button type="button" class="_button" :class="$style.btn" @click="emit('insert', '**太字**')">
		<i class="ti ti-bold"></i> {{ i18n.ts._moonArchive.fmtBold }}
	</button>
	<button type="button" class="_button" :class="$style.btn" @click="emit('insert', '*斜体*')">
		<i class="ti ti-italic"></i> {{ i18n.ts._moonArchive.fmtItalic }}
	</button>
	<button type="button" class="_button" :class="$style.btn" @click="emit('insert', '~~打消し~~')">
		<i class="ti ti-strikethrough"></i> {{ i18n.ts._moonArchive.fmtStrike }}
	</button>
	<button type="button" class="_button" :class="$style.btn" @click="emit('insert', '\n> 引用')">
		<i class="ti ti-quote"></i> {{ i18n.ts._moonArchive.fmtQuote }}
	</button>
	<button type="button" class="_button" :class="$style.btn" @click="emit('insert', '$[blur ぼかし]')">
		<i class="ti ti-eye-off"></i> {{ i18n.ts._moonArchive.fmtBlur }}
	</button>
	<button type="button" class="_button" :class="$style.btn" @click="openEmojiPicker">
		<i class="ti ti-mood-happy"></i> {{ i18n.ts._moonArchive.fmtEmoji }}
	</button>
</div>
</template>

<script lang="ts" setup>
import * as os from '@/os.js';
import { i18n } from '@/i18n.js';

const emit = defineEmits<{
	(ev: 'insert', snippet: string): void;
}>();

function insertTable() {
	emit('insert', '\n| 項目 | 内容 |\n| --- | --- |\n| 例1 | テキスト |\n| 例2 | テキスト |\n');
}

async function openEmojiPicker(ev: MouseEvent) {
	const anchor = ev.currentTarget as HTMLElement | null;
	if (!anchor) return;
	const emoji = await os.pickEmoji(anchor, { showPinned: false });
	if (emoji) {
		emit('insert', emoji);
	}
}
</script>

<style lang="scss" module>
.bar {
	display: flex;
	flex-wrap: wrap;
	gap: 5px;
}

.btn {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 3px 9px;
	border-radius: 6px;
	font-size: 0.78em;
	font-weight: 600;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);

	&:hover {
		border-color: var(--MI_THEME-accent);
		color: var(--MI_THEME-accent);
	}
}
</style>
