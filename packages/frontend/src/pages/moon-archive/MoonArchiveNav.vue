<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<nav :class="$style.root" :aria-label="i18n.ts._moonArchive.archiveHubTitle">
	<div :class="$style.links">
		<MkA
			v-for="item in navItems"
			:key="item.key"
			:to="item.to"
			class="_link"
			:class="[$style.chip, active === item.key ? $style.active : null]"
			:aria-current="active === item.key ? 'page' : undefined"
		>
			<i :class="item.icon"></i> {{ item.label }}
		</MkA>
	</div>
	<div v-if="$slots.actions" :class="$style.actions">
		<slot name="actions"/>
	</div>
</nav>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { $i } from '@/i.js';
import { i18n } from '@/i18n.js';

const props = defineProps<{
	active: 'profile' | 'calendar' | 'sessions' | 'characters' | 'cushions' | 'tags' | 'chart' | 'guide';
	username?: string;
}>();

const navItems = computed(() => {
	const prefix = props.username ? `/@${props.username}` : '/moon';
	const guideItem = {
		key: 'guide' as const,
		to: `${prefix}/guide`,
		icon: 'ti ti-help-circle',
		label: i18n.ts._moonArchive.guideNavLabel,
	};
	// Guest browsing /moon/guide without any user context: hide self-only /moon/* links
	if (!props.username && !$i) {
		return [guideItem];
	}
	return [
		{
			key: 'profile' as const,
			to: `${prefix}/profile`,
			icon: 'ti ti-id-badge-2',
			label: i18n.ts._moonArchive.profileTitle,
		},
		{
			key: 'calendar' as const,
			to: `${prefix}/calendar`,
			icon: 'ti ti-calendar-event',
			label: i18n.ts._moonArchive.calendarTitle,
		},
		{
			key: 'sessions' as const,
			to: `${prefix}/sessions`,
			icon: 'ti ti-notebook',
			label: i18n.ts._moonArchive.title,
		},
		{
			key: 'characters' as const,
			to: `${prefix}/characters`,
			icon: 'ti ti-users',
			label: i18n.ts._moonArchive.charactersTitle,
		},
		{
			key: 'cushions' as const,
			to: `${prefix}/cushions`,
			icon: 'ti ti-shield-lock',
			label: i18n.ts._moonArchive.cushionsTitle,
		},
		{
			key: 'tags' as const,
			to: props.username ? `/@${props.username}/archive-tags` : '/moon/tags',
			icon: 'ti ti-hash',
			label: i18n.ts._moonArchive.openTagHub,
		},
		guideItem,
	];
});
</script>

<style lang="scss" module>
.root {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 8px 12px;
}

.links {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 6px;
}

.actions {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 6px;
}

.chip {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 5px 11px;
	border-radius: 999px;
	border: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-panel);
	font-size: 0.86em;
	font-weight: 600;
	text-decoration: none;
	transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;

	&:hover {
		background: var(--MI_THEME-accentedBg);
		border-color: var(--MI_THEME-accent);
	}
}

.active {
	background: var(--MI_THEME-accentedBg);
	border-color: var(--MI_THEME-accent);
	color: var(--MI_THEME-accent);
}
</style>
