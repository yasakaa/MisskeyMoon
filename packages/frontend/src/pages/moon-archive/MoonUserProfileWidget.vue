<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MkContainer v-if="shouldRender">
	<template #icon><i class="ti ti-calendar-event"></i></template>
	<template #header>{{ i18n.ts._moonArchive.profileSnsWidgetTitle }}</template>
	<div :class="$style.root" class="_gaps_s">
		<!-- Upcoming public/visible schedules -->
		<div :class="$style.section">
			<div :class="$style.sectionHead">
				<span>{{ i18n.ts._moonArchive.profileSnsWidgetUpcoming }}</span>
				<MkA :to="`/@${props.user.username}/calendar`" class="_link" :class="$style.moreLink">
					{{ i18n.ts._moonArchive.calendarTitle }} <i class="ti ti-arrow-right"></i>
				</MkA>
			</div>
			<div v-if="upcomingSchedules.length > 0" :class="$style.scheduleList">
				<MkA
					v-for="ev in upcomingSchedules"
					:key="ev.scheduleId"
					:to="`/moon/sessions/${ev.sessionId}`"
					class="_link"
					:class="$style.scheduleRow"
				>
					<span :class="$style.dot" :style="{ background: ev.calendarColor || 'var(--MI_THEME-accent)' }"></span>
					<span :class="$style.dateBadge">{{ formatEventDate(ev) }}</span>
					<span :class="$style.eventTitle">{{ ev.scenarioTitle }}<template v-if="ev.label"> ({{ ev.label }})</template></span>
				</MkA>
			</div>
			<div v-else :class="$style.emptyHint">{{ i18n.ts._moonArchive.profileNoUpcomingSchedules }}</div>
		</div>

		<!-- Quick links to TRPG Profile & Archive -->
		<div :class="$style.section">
			<div :class="$style.sectionHead">
				<span>{{ i18n.ts._moonArchive.profileSnsWidgetLinks }}</span>
			</div>
			<div :class="$style.linkChips">
				<MkA
					v-if="profile && profile.profileAccessible && (profile.exists || isOwner)"
					:to="isOwner ? '/moon/profile' : `/@${props.user.username}/profile`"
					class="_link"
					:class="[$style.chip, $style.chipPrimary]"
				>
					<i class="ti ti-id-badge-2"></i>
					<span>{{ i18n.ts._moonArchive.profileTitle }}</span>
				</MkA>
				<MkA
					:to="isOwner ? '/moon/calendar' : `/@${props.user.username}/calendar`"
					class="_link"
					:class="$style.chip"
				>
					<i class="ti ti-calendar-event"></i>
					<span>{{ i18n.ts._moonArchive.calendarTitle }}</span>
				</MkA>
				<MkA
					:to="isOwner ? '/moon/sessions' : `/@${props.user.username}/sessions`"
					class="_link"
					:class="$style.chip"
				>
					<i class="ti ti-notebook"></i>
					<span>{{ i18n.ts._moonArchive.title }}</span>
					<span v-if="totalSessionsCount > 0" :class="$style.count">{{ totalSessionsCount }}</span>
				</MkA>
				<MkA
					:to="isOwner ? '/moon/characters' : `/@${props.user.username}/characters`"
					class="_link"
					:class="$style.chip"
				>
					<i class="ti ti-users"></i>
					<span>{{ i18n.ts._moonArchive.charactersTitle }}</span>
					<span v-if="counts.characters > 0" :class="$style.count">{{ counts.characters }}</span>
				</MkA>
				<MkA
					:to="isOwner ? '/moon/cushions' : `/@${props.user.username}/cushions`"
					class="_link"
					:class="$style.chip"
				>
					<i class="ti ti-shield-lock"></i>
					<span>{{ i18n.ts._moonArchive.cushionsTitle }}</span>
					<span v-if="counts.cushions > 0" :class="$style.count">{{ counts.cushions }}</span>
				</MkA>
			</div>
		</div>
	</div>
</MkContainer>
</template>

<script lang="ts" setup>
// NOTE: Do NOT call `useCssModule()` in Misskey SFCs — `rollup-plugin-unwind-css-module-class-name`
// strips `__cssModules` when `$style` is shadowed in `<script setup>`.
import { computed, onMounted, ref, watch } from 'vue';
import * as Misskey from 'misskey-js';
import MkContainer from '@/components/MkContainer.vue';
import { misskeyApi } from '@/utility/misskey-api.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import type { MoonPackedProfile, MoonProfileCounts, MoonProfileUpcomingItem } from './types.js';

const props = defineProps<{
	user: Misskey.entities.UserDetailed;
}>();

const loaded = ref(false);
const profile = ref<MoonPackedProfile | null>(null);

const isOwner = computed(() => $i != null && $i.id === props.user.id);
const upcomingSchedules = computed<MoonProfileUpcomingItem[]>(() => profile.value?.upcomingSchedules ?? []);
const counts = computed<MoonProfileCounts>(() => profile.value?.counts ?? {
	doneSessions: 0,
	plannedSessions: 0,
	characters: 0,
	cushions: 0,
});
const totalSessionsCount = computed(() => counts.value.doneSessions + counts.value.plannedSessions);

const shouldRender = computed(() => {
	if (!loaded.value || !profile.value) return false;
	if (!profile.value.showSnsProfileWidget) return false;
	const hasAnyVisibleContent = profile.value.exists
		|| upcomingSchedules.value.length > 0
		|| totalSessionsCount.value > 0
		|| counts.value.characters > 0
		|| counts.value.cushions > 0;
	return hasAnyVisibleContent || isOwner.value;
});

function formatEventDate(ev: MoonProfileUpcomingItem): string {
	const d = new Date(ev.startAt);
	if (Number.isNaN(d.getTime())) return '';
	const m = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	if (ev.allDay) return `${m}/${day}`;
	const hh = String(d.getHours()).padStart(2, '0');
	const mm = String(d.getMinutes()).padStart(2, '0');
	return `${m}/${day} ${hh}:${mm}`;
}

async function fetchWidget() {
	if (props.user.host != null) {
		loaded.value = true;
		profile.value = null;
		return;
	}
	try {
		profile.value = await (misskeyApi as any)('moon/archive/profile/show', {
			userId: props.user.id,
			includeWidgetData: true,
		}) as MoonPackedProfile;
	} catch {
		profile.value = null;
	} finally {
		loaded.value = true;
	}
}

watch(() => props.user.id, () => {
	fetchWidget();
});

onMounted(() => {
	fetchWidget();
});
</script>

<style lang="scss" module>
.root {
	padding: 12px 14px;
}

.section {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.sectionHead {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	font-size: 0.8em;
	font-weight: 700;
	opacity: 0.78;
}

.moreLink {
	font-weight: 600;
	font-size: 0.95em;
	text-decoration: none;
}

.scheduleList {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.scheduleRow {
	display: flex;
	align-items: center;
	gap: 7px;
	padding: 6px 8px;
	border-radius: calc(var(--MI-radius) / 2);
	background: var(--MI_THEME-bg);
	font-size: 0.84em;
	text-decoration: none;
	color: inherit;
	transition: background 0.15s ease;

	&:hover {
		background: var(--MI_THEME-accentedBg);
	}
}

.dot {
	width: 7px;
	height: 7px;
	border-radius: 50%;
	flex-shrink: 0;
}

.dateBadge {
	font-size: 0.88em;
	font-weight: 700;
	font-variant-numeric: tabular-nums;
	opacity: 0.8;
	flex-shrink: 0;
}

.eventTitle {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	flex: 1;
	min-width: 0;
}

.emptyHint {
	font-size: 0.82em;
	opacity: 0.65;
	padding: 4px 0;
}

.linkChips {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.chip {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 5px 10px;
	border-radius: 999px;
	border: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-bg);
	font-size: 0.82em;
	font-weight: 600;
	text-decoration: none;
	color: inherit;
	transition: background 0.15s ease, border-color 0.15s ease;

	&:hover {
		background: var(--MI_THEME-accentedBg);
		border-color: var(--MI_THEME-accent);
	}
}

.chipPrimary {
	background: var(--MI_THEME-accentedBg);
	border-color: var(--MI_THEME-accent);
	color: var(--MI_THEME-accent);
}

.count {
	font-size: 0.88em;
	opacity: 0.72;
	font-variant-numeric: tabular-nums;
}
</style>
