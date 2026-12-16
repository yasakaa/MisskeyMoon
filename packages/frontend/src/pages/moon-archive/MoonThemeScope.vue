<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div
	:class="[
		$style.scope,
		effectiveColorMode === 'full' ? $style.fullCanvas : null,
		effectiveLayout === 'editorial' ? $style.layoutEditorial : effectiveLayout === 'minimal' ? $style.layoutMinimal : null,
	]"
	:data-moon-layout="effectiveLayout"
	:data-moon-theme-mode="effectiveColorMode"
	:style="scopedStyle"
>
	<div v-if="showViewerToggleBar" :class="$style.viewerThemeBar">
		<span :class="$style.viewerThemeInfo">
			<span :class="$style.viewerSwatch" :style="{ background: previewAccent }"></span>
			<span>
				{{ viewerDisableCustomTheme
					? i18n.ts._moonArchive.themeViewerUsingOwn
					: i18n.tsx._moonArchive.themeViewerApplied({ name: resolvedTheme.themeName || i18n.ts._moonArchive.themeCustomLabel }) }}
			</span>
		</span>
		<button
			type="button"
			class="_button"
			:class="$style.viewerToggleBtn"
			@click="setViewerDisableCustomTheme(!viewerDisableCustomTheme)"
		>
			{{ viewerDisableCustomTheme
				? i18n.ts._moonArchive.themeViewerRestoreBtn
				: ($i ? i18n.ts._moonArchive.themeViewerUseMyThemeBtn : i18n.ts._moonArchive.themeViewerUseOwnBtn) }}
		</button>
	</div>
	<slot/>
</div>
</template>

<script lang="ts" setup>
// NOTE: Do NOT call `useCssModule()` in Misskey SFCs — `rollup-plugin-unwind-css-module-class-name`
// strips `__cssModules` when `$style` is shadowed in `<script setup>`.
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { $i } from '@/i.js';
import { i18n } from '@/i18n.js';
import {
	buildMoonThemeStyleVars,
	DEFAULT_MOON_THEME_CONFIG,
	fetchMoonOwnerTheme,
	getCachedMoonOwnerTheme,
	parseColorToHex,
	releaseMoonDocumentTheme,
	setViewerDisableCustomTheme,
	syncMoonDocumentTheme,
	viewerDisableCustomTheme,
} from './moon-theme.js';
import type { MoonArchiveThemeConfig } from './types.js';

const props = defineProps<{
	themeConfig?: MoonArchiveThemeConfig | null;
	ownerId?: string | null;
	username?: string | null;
	overrideAccent?: string | null;
	isOwner?: boolean;
}>();

const fetchedTheme = ref<MoonArchiveThemeConfig>(DEFAULT_MOON_THEME_CONFIG);
const themeReady = ref(false);
let loadSeq = 0;

async function loadTheme() {
	const seq = ++loadSeq;
	if (props.themeConfig) {
		themeReady.value = true;
		return;
	}
	if (!props.ownerId && !props.username) {
		fetchedTheme.value = DEFAULT_MOON_THEME_CONFIG;
		themeReady.value = false;
		return;
	}
	const cached = getCachedMoonOwnerTheme({
		userId: props.ownerId,
		username: props.username,
	});
	if (cached) {
		fetchedTheme.value = cached;
		themeReady.value = true;
		return;
	}
	themeReady.value = false;
	const loaded = await fetchMoonOwnerTheme({
		userId: props.ownerId,
		username: props.username,
	});
	if (seq !== loadSeq) return;
	fetchedTheme.value = loaded;
	themeReady.value = true;
}

watch(
	() => [props.themeConfig, props.ownerId, props.username] as const,
	() => {
		loadTheme();
	},
	{ immediate: true },
);

const resolvedTheme = computed<MoonArchiveThemeConfig>(() => props.themeConfig ?? fetchedTheme.value);
const isDisabledByViewer = computed(() => !props.isOwner && viewerDisableCustomTheme.value);

const effectiveColorMode = computed(() => {
	if (isDisabledByViewer.value) return 'site';
	if (resolvedTheme.value.colorMode === 'full') return 'full';
	if (parseColorToHex(props.overrideAccent) || (resolvedTheme.value.colorMode === 'accent' && parseColorToHex(resolvedTheme.value.accent))) {
		return 'accent';
	}
	return 'site';
});

const effectiveLayout = computed(() => resolvedTheme.value.layoutPreset ?? 'standard');

const hasAuthorTheme = computed(() => (
	resolvedTheme.value.colorMode !== 'site'
	|| Boolean(parseColorToHex(props.overrideAccent))
));

const showViewerToggleBar = computed(() => !props.isOwner && hasAuthorTheme.value);

const previewAccent = computed(() => (
	parseColorToHex(props.overrideAccent)
	?? parseColorToHex(resolvedTheme.value.accent)
	?? 'var(--MI_THEME-accent)'
));

const scopedStyle = computed(() => buildMoonThemeStyleVars(
	resolvedTheme.value,
	props.overrideAccent,
	isDisabledByViewer.value,
));

const themeToken = Symbol('moon-theme-scope');

watch(
	() => [themeReady.value, resolvedTheme.value, props.overrideAccent, isDisabledByViewer.value] as const,
	([ready, theme, overrideAccent, disableCustomTheme]) => {
		if (!ready) return;
		syncMoonDocumentTheme(themeToken, {
			theme,
			overrideAccent,
			disableCustomTheme,
		});
	},
	{ immediate: true, deep: true },
);

onBeforeUnmount(() => {
	queueMicrotask(() => {
		releaseMoonDocumentTheme(themeToken);
	});
});
</script>

<style lang="scss" module>
.scope {
	--moon-accent: var(--MI_THEME-accent);
	--moon-profile-accent: var(--MI_THEME-accent);
	--moon-accent-soft: var(--MI_THEME-accentedBg);
	--moon-accent-glow: color-mix(in srgb, var(--MI_THEME-accent) 28%, transparent);
	min-height: 100%;
	transition: background-color 0.2s ease, color 0.2s ease;
}

.fullCanvas {
	padding-bottom: 32px;
}

.viewerThemeBar {
	max-width: 1120px;
	margin: 8px auto 0;
	padding: 6px 12px;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	flex-wrap: wrap;
	font-size: 0.78em;
	opacity: 0.86;
}

.viewerThemeInfo {
	display: inline-flex;
	align-items: center;
	gap: 6px;
}

.viewerSwatch {
	width: 10px;
	height: 10px;
	border-radius: 50%;
	flex-shrink: 0;
	box-shadow: 0 0 0 1px var(--MI_THEME-divider);
}

.viewerToggleBtn {
	padding: 2px 9px;
	border-radius: 999px;
	border: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-panel);
	color: var(--MI_THEME-fg);
	font-size: 0.95em;
	font-weight: 600;

	&:hover {
		border-color: var(--MI_THEME-accent);
		color: var(--MI_THEME-accent);
	}
}

/* Editorial / Showcase Preset: bold typographic accent framing, diagonal stripe glow, crisp borders */
.layoutEditorial {
	:global(._panel) {
		border: 1px solid color-mix(in srgb, var(--moon-accent, var(--MI_THEME-accent)) 28%, var(--MI_THEME-divider));
		box-shadow: 0 6px 24px -12px var(--moon-accent-glow, rgba(0, 0, 0, 0.22));
		position: relative;
	}

	:global(article._panel)::before,
	:global(section._panel)::before {
		content: '';
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 3px;
		background: linear-gradient(
			90deg,
			var(--moon-accent, var(--MI_THEME-accent)) 0%,
			var(--moon-accent-soft, var(--MI_THEME-accentedBg)) 65%,
			transparent 100%
		);
		pointer-events: none;
		z-index: 1;
	}

	:global(h1),
	:global(h2) {
		letter-spacing: 0.03em;
	}
}

/* Minimal Preset: calm flat panels, hairline dividers, airy typography */
.layoutMinimal {
	:global(._panel) {
		box-shadow: none;
		border: 1px solid var(--MI_THEME-divider);
		border-radius: calc(var(--MI-radius) * 0.65);
	}
}
</style>
