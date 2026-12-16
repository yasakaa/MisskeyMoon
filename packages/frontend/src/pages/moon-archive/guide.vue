<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader>
	<MoonThemeScope :username="props.username" :ownerId="!props.username ? $i?.id : undefined" :isOwner="isOwnArchive">
	<div class="_spacer _gaps" style="--MI_SPACER-w: 1120px;">
		<MoonArchiveNav active="guide" :username="props.username"/>

		<!-- Intro Card -->
		<section class="_panel" :class="$style.introCard">
			<h1 :class="$style.introTitle">
				<i class="ti ti-book-2" :class="$style.accentIcon"></i>
				{{ i18n.ts._moonArchive.guideIntroTitle }}
			</h1>
			<p :class="$style.introBody" class="_selectable">{{ i18n.ts._moonArchive.guideIntroBody }}</p>
			<div :class="$style.tocRow">
				<a v-for="sec in sections" :key="sec.id" :href="`#guide-${sec.id}`" class="_link" :class="$style.tocChip">
					<i class="ti" :class="sec.icon"></i> {{ sec.title }}
				</a>
				<a href="#guide-privacy" class="_link" :class="$style.tocChip">
					<i class="ti ti-lock"></i> {{ i18n.ts._moonArchive.guidePrivacyTitle }}
				</a>
			</div>
		</section>

		<!-- Per-Feature Guide Cards -->
		<div :class="$style.cardGrid">
			<section
				v-for="sec in sections"
				:id="`guide-${sec.id}`"
				:key="sec.id"
				class="_panel"
				:class="$style.guideCard"
			>
				<div :class="$style.cardHead">
					<div :class="$style.cardTitle">
						<i class="ti" :class="sec.icon"></i>
						<span>{{ sec.title }}</span>
					</div>
					<MkA v-if="sec.to && (props.username || $i)" :to="sec.to" class="_link" :class="$style.openBtn">
						{{ i18n.ts._moonArchive.guideOpenPageBtn }} <i class="ti ti-arrow-right"></i>
					</MkA>
				</div>
				<div :class="$style.cardBody" class="_selectable">{{ sec.body }}</div>
			</section>
		</div>

		<!-- Visibility & Privacy Reference Table -->
		<section id="guide-privacy" class="_panel" :class="$style.privacyCard">
			<h2 :class="$style.privacyTitle">
				<i class="ti ti-lock" :class="$style.accentIcon"></i>
				{{ i18n.ts._moonArchive.guidePrivacyTitle }}
			</h2>
			<div :class="$style.tableWrap">
				<table :class="$style.table" class="_selectable">
					<thead>
						<tr>
							<th>{{ i18n.ts._moonArchive.guidePrivacyColLevel }}</th>
							<th>{{ i18n.ts._moonArchive.guidePrivacyColGuest }}</th>
							<th>{{ i18n.ts._moonArchive.guidePrivacyColLocal }}</th>
							<th>{{ i18n.ts._moonArchive.guidePrivacyColOwner }}</th>
						</tr>
					</thead>
					<tbody>
						<tr v-for="row in privacyRows" :key="row.level">
							<td :class="$style.levelCell">{{ row.level }}</td>
							<td><span :class="[$style.badge, row.guestOk ? $style.badgeOk : $style.badgeNo]">{{ row.guest }}</span></td>
							<td><span :class="[$style.badge, row.localOk ? $style.badgeOk : $style.badgeNo]">{{ row.local }}</span></td>
							<td><span :class="[$style.badge, $style.badgeOk]">{{ row.owner }}</span></td>
						</tr>
					</tbody>
				</table>
			</div>
			<div :class="$style.privacyNote" class="_selectable">
				{{ i18n.ts._moonArchive.guidePrivacyNote }}
			</div>
		</section>
	</div>
	</MoonThemeScope>
</PageWithHeader>
</template>

<script lang="ts" setup>
// NOTE: Do NOT call `useCssModule()` in Misskey SFCs — `rollup-plugin-unwind-css-module-class-name`
// strips `__cssModules` when `$style` is shadowed in `<script setup>`.
import { computed } from 'vue';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { definePage } from '@/page.js';
import MoonArchiveNav from './MoonArchiveNav.vue';
import MoonThemeScope from './MoonThemeScope.vue';

const props = defineProps<{
	username?: string;
}>();

const isOwnArchive = computed(() => $i != null && (!props.username || props.username.toLowerCase() === $i.username.toLowerCase()));

const sections = computed(() => {
	const prefix = props.username ? `/@${props.username}` : '/moon';
	return [
		{
			id: 'profile',
			icon: 'ti-id-badge-2',
			title: i18n.ts._moonArchive.profileTitle,
			body: i18n.ts._moonArchive.guideQuickProfile,
			to: `${prefix}/profile`,
		},
		{
			id: 'calendar',
			icon: 'ti-calendar-event',
			title: i18n.ts._moonArchive.calendarTitle,
			body: i18n.ts._moonArchive.guideQuickCalendar,
			to: `${prefix}/calendar`,
		},
		{
			id: 'sessions',
			icon: 'ti-notebook',
			title: i18n.ts._moonArchive.title,
			body: i18n.ts._moonArchive.guideQuickSessions,
			to: `${prefix}/sessions`,
		},
		{
			id: 'characters',
			icon: 'ti-users',
			title: i18n.ts._moonArchive.charactersTitle,
			body: i18n.ts._moonArchive.guideQuickCharacters,
			to: `${prefix}/characters`,
		},
		{
			id: 'cushions',
			icon: 'ti-shield-lock',
			title: i18n.ts._moonArchive.cushionsTitle,
			body: i18n.ts._moonArchive.guideQuickCushions,
			to: `${prefix}/cushions`,
		},
		{
			id: 'tags',
			icon: 'ti-hash',
			title: i18n.ts._moonArchive.openTagHub,
			body: i18n.ts._moonArchive.guideQuickTags,
			to: props.username ? `/@${props.username}/archive-tags` : '/moon/tags',
		},
	];
});

const privacyRows = computed(() => [
	{
		level: i18n.ts._moonArchive.guidePrivacyPublic,
		guest: i18n.ts._moonArchive.guidePrivacyAllow,
		guestOk: true,
		local: i18n.ts._moonArchive.guidePrivacyAllow,
		localOk: true,
		owner: i18n.ts._moonArchive.guidePrivacyAllow,
	},
	{
		level: i18n.ts._moonArchive.guidePrivacyLocal,
		guest: i18n.ts._moonArchive.guidePrivacyDeny,
		guestOk: false,
		local: i18n.ts._moonArchive.guidePrivacyAllow,
		localOk: true,
		owner: i18n.ts._moonArchive.guidePrivacyAllow,
	},
	{
		level: i18n.ts._moonArchive.guidePrivacyPrivate,
		guest: i18n.ts._moonArchive.guidePrivacyDeny,
		guestOk: false,
		local: i18n.ts._moonArchive.guidePrivacyDeny,
		localOk: false,
		owner: i18n.ts._moonArchive.guidePrivacyAllow,
	},
	{
		level: i18n.ts._moonArchive.guidePrivacyCushionPublic,
		guest: i18n.ts._moonArchive.guidePrivacyOneCushion,
		guestOk: true,
		local: i18n.ts._moonArchive.guidePrivacyOneCushion,
		localOk: true,
		owner: i18n.ts._moonArchive.guidePrivacyAllow,
	},
	{
		level: i18n.ts._moonArchive.guidePrivacyCushionPassword,
		guest: i18n.ts._moonArchive.guidePrivacyPasswordOnly,
		guestOk: true,
		local: i18n.ts._moonArchive.guidePrivacyPasswordOnly,
		localOk: true,
		owner: i18n.ts._moonArchive.guidePrivacyAllow,
	},
]);

definePage(() => ({
	title: `${i18n.ts._moonArchive.archiveHubTitle} - ${i18n.ts._moonArchive.guideTitle}`,
	icon: 'ti ti-help-circle',
}));
</script>

<style lang="scss" module>
.introCard {
	padding: 20px var(--MI-margin);
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.introTitle {
	margin: 0;
	font-size: 1.25em;
	display: flex;
	align-items: center;
	gap: 8px;
}

.accentIcon {
	color: var(--MI_THEME-accent);
}

.introBody {
	margin: 0;
	font-size: 0.92em;
	line-height: 1.65;
	opacity: 0.88;
}

.tocRow {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	padding-top: 4px;
}

.tocChip {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 4px 10px;
	border-radius: 999px;
	border: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-bg);
	font-size: 0.82em;
	font-weight: 600;
	text-decoration: none;
	color: inherit;

	&:hover {
		border-color: var(--MI_THEME-accent);
		background: var(--MI_THEME-accentedBg);
	}
}

.cardGrid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
	gap: var(--MI-margin);
}

.guideCard {
	padding: var(--MI-margin);
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.cardHead {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	padding-bottom: 8px;
	border-bottom: 1px solid var(--MI_THEME-divider);
}

.cardTitle {
	display: inline-flex;
	align-items: center;
	gap: 7px;
	font-weight: 700;
	font-size: 0.98em;

	> i {
		color: var(--MI_THEME-accent);
	}
}

.openBtn {
	font-size: 0.82em;
	font-weight: 600;
	text-decoration: none;
}

.cardBody {
	font-size: 0.88em;
	line-height: 1.75;
	white-space: pre-line;
	opacity: 0.9;
}

.privacyCard {
	padding: var(--MI-margin);
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.privacyTitle {
	margin: 0;
	font-size: 1.05em;
	display: flex;
	align-items: center;
	gap: 7px;
}

.tableWrap {
	overflow-x: auto;
}

.table {
	width: 100%;
	border-collapse: collapse;
	font-size: 0.86em;

	th, td {
		padding: 9px 10px;
		border-bottom: 1px solid var(--MI_THEME-divider);
		text-align: left;
		white-space: nowrap;
	}

	th {
		font-weight: 700;
		opacity: 0.78;
		background: var(--MI_THEME-bg);
	}
}

.levelCell {
	font-weight: 700;
}

.badge {
	display: inline-block;
	padding: 2px 9px;
	border-radius: 999px;
	font-size: 0.86em;
	font-weight: 600;
}

.badgeOk {
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
}

.badgeNo {
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	opacity: 0.72;
}

.privacyNote {
	font-size: 0.83em;
	line-height: 1.6;
	padding: 10px 12px;
	border-radius: calc(var(--MI-radius) / 1.5);
	background: var(--MI_THEME-infoWarnBg);
	color: var(--MI_THEME-infoWarnFg);
}
</style>
