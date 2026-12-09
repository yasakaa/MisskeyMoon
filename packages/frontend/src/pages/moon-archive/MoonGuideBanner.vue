<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div class="_panel" :class="$style.root">
	<div :class="$style.headerRow">
		<button
			type="button"
			class="_button"
			:class="$style.toggleBtn"
			:aria-expanded="open"
			@click="open = !open"
		>
			<i class="ti ti-help-circle" :class="$style.helpIcon"></i>
			<span :class="$style.title">{{ i18n.ts._moonArchive.guidePageToggle }}</span>
			<i class="ti" :class="open ? 'ti-chevron-up' : 'ti-chevron-down'"></i>
		</button>
		<MkA to="/moon/guide" class="_link" :class="$style.fullLink">
			{{ i18n.ts._moonArchive.guideOpenFullLink }} <i class="ti ti-arrow-right"></i>
		</MkA>
	</div>
	<div v-if="open" :class="$style.body" class="_selectable">
		{{ guideText }}
	</div>
</div>
</template>

<script lang="ts" setup>
// NOTE: Do NOT call `useCssModule()` in Misskey SFCs — `rollup-plugin-unwind-css-module-class-name`
// strips `__cssModules` when `$style` is shadowed in `<script setup>`.
import { computed, ref } from 'vue';
import { i18n } from '@/i18n.js';

const props = defineProps<{
	page: 'profile' | 'calendar' | 'sessions' | 'characters' | 'cushions' | 'tags';
}>();

const open = ref(false);

const guideText = computed(() => {
	switch (props.page) {
		case 'profile': return i18n.ts._moonArchive.guideQuickProfile;
		case 'calendar': return i18n.ts._moonArchive.guideQuickCalendar;
		case 'sessions': return i18n.ts._moonArchive.guideQuickSessions;
		case 'characters': return i18n.ts._moonArchive.guideQuickCharacters;
		case 'cushions': return i18n.ts._moonArchive.guideQuickCushions;
		case 'tags': return i18n.ts._moonArchive.guideQuickTags;
	}
});
</script>

<style lang="scss" module>
.root {
	overflow: hidden;
	border: 1px solid var(--MI_THEME-divider);
}

.headerRow {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	padding: 6px 12px;
	flex-wrap: wrap;
}

.toggleBtn {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	font-size: 0.84em;
	font-weight: 600;
	opacity: 0.85;
	padding: 2px 0;

	&:hover {
		opacity: 1;
		color: var(--MI_THEME-accent);
	}
}

.helpIcon {
	color: var(--MI_THEME-accent);
}

.title {
	line-height: 1.4;
}

.fullLink {
	font-size: 0.8em;
	font-weight: 600;
	text-decoration: none;
	opacity: 0.82;

	&:hover {
		opacity: 1;
	}
}

.body {
	padding: 10px 14px 12px;
	border-top: solid 0.5px var(--MI_THEME-divider);
	background: var(--MI_THEME-bg);
	font-size: 0.85em;
	line-height: 1.7;
	white-space: pre-line;
}
</style>
