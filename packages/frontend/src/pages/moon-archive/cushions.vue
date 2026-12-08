<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :actions="headerActions">
	<div class="_spacer" style="--MI_SPACER-w: 1080px;">
		<div class="_gaps_m">
			<div :class="$style.topBar">
				<div :class="$style.navRow">
					<MkA :to="props.username ? `/@${props.username}/calendar` : '/moon/calendar'" class="_link" :class="$style.navChip">
						<i class="ti ti-calendar-event"></i> {{ i18n.ts._moonArchive.calendarTitle }}
					</MkA>
					<MkA :to="props.username ? `/@${props.username}/sessions` : '/moon/sessions'" class="_link" :class="$style.navChip">
						<i class="ti ti-notebook"></i> {{ i18n.ts._moonArchive.title }}
					</MkA>
					<MkA :to="props.username ? `/@${props.username}/characters` : '/moon/characters'" class="_link" :class="$style.navChip">
						<i class="ti ti-users"></i> {{ i18n.ts._moonArchive.charactersTitle }}
					</MkA>
					<MkA :to="props.username ? `/@${props.username}/archive-tags` : '/moon/tags'" class="_link" :class="$style.navChip">
						<i class="ti ti-hash"></i> {{ i18n.ts._moonArchive.openTagHub }}
					</MkA>
				</div>
				<MkButton v-if="isOwnArchive && $i" inline @click="copyPublicCushionsUrl">
					<i class="ti ti-link"></i> {{ i18n.ts._moonArchive.copyPublicCushionsUrl }}
				</MkButton>
			</div>

			<div :class="$style.filters">
				<MkInput v-model="searchQuery" type="search" :debounce="true" style="flex: 1; min-width: 200px;">
					<template #prefix><i class="ti ti-search"></i></template>
					<template #label>{{ i18n.ts.search }}</template>
				</MkInput>
				<MkSelect v-model="accessFilter" :items="accessFilterDef" style="min-width: 170px;">
					<template #label>{{ i18n.ts._moonArchive.cushionAccessMode }}</template>
				</MkSelect>
			</div>

			<div v-if="loading" :class="$style.empty">{{ i18n.ts.loading }}</div>
			<div v-else-if="cushions.length === 0" class="_panel" :class="$style.empty">
				{{ i18n.ts._moonArchive.noCushions }}
			</div>

			<div v-else :class="$style.grid">
				<article v-for="c in cushions" :key="c.id" class="_panel" :class="$style.card">
					<div :class="$style.cardHead">
						<span :class="$style.modeBadge">
							<i class="ti" :class="modeIcon(c.accessMode)"></i> {{ modeLabel(c.accessMode) }}
						</span>
						<span v-if="c.mediaCount > 0" :class="$style.metaChip">
							<i class="ti ti-photo-video"></i> {{ c.mediaCount }}
						</span>
						<span :class="$style.dateText">{{ formatMoonDateTimeShort(c.createdAt) }}</span>
					</div>

					<MkA :to="`/moon/cushions/${c.id}`" :class="$style.titleLink">
						{{ c.title }}
					</MkA>

					<div v-if="c.cautionText" :class="$style.cautionLine">
						<i class="ti ti-alert-triangle"></i> {{ c.cautionText }}
					</div>

					<div v-if="c.maskedPreview" :class="$style.maskLine">
						{{ c.maskedPreview }}
					</div>

					<div v-if="c.linkedSessions.length > 0 || c.linkedCharacters.length > 0" :class="$style.targetRow">
						<MkA
							v-for="s in c.linkedSessions"
							:key="`s-${s.id}`"
							:to="`/moon/sessions/${s.id}`"
							class="_link"
							:class="$style.miniChip"
						>
							<i class="ti" :class="s.entryType === 'memo' ? 'ti-calendar-event' : 'ti-notebook'"></i> {{ s.scenarioTitle }}
						</MkA>
						<MkA
							v-for="ch in c.linkedCharacters"
							:key="`c-${ch.id}`"
							:to="`/moon/characters/${ch.id}`"
							class="_link"
							:class="$style.miniChip"
						>
							<i class="ti ti-user"></i> {{ ch.name }}
						</MkA>
					</div>

					<div :class="$style.cardFoot">
						<MkA :to="`/moon/cushions/${c.id}`" class="_link" :class="$style.openLink">
							<i class="ti ti-arrow-right"></i> {{ i18n.ts._moonArchive.cushionOpenBtn }}
						</MkA>
						<div :class="$style.cardActions">
							<MkButton v-if="c.accessMode !== 'private'" inline :title="i18n.ts._moonArchive.cushionShareNoteBtn" @click="shareCushion(c)">
								<i class="ti ti-pencil-plus"></i>
							</MkButton>
							<MkButton v-if="c.accessMode !== 'private'" inline :title="i18n.ts.copyLink" @click="copyCushionUrl(c)">
								<i class="ti ti-link"></i>
							</MkButton>
							<MkButton v-if="isOwnArchive" inline :title="i18n.ts.edit" @click="openEdit(c)">
								<i class="ti ti-pencil"></i>
							</MkButton>
							<MkButton v-if="isOwnArchive" inline danger :title="i18n.ts.delete" @click="removeCushion(c)">
								<i class="ti ti-trash"></i>
							</MkButton>
						</div>
					</div>
				</article>
			</div>
		</div>
	</div>
</PageWithHeader>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue';
import MkButton from '@/components/MkButton.vue';
import MkInput from '@/components/MkInput.vue';
import MkSelect from '@/components/MkSelect.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { copyToClipboard } from '@/utility/copy-to-clipboard.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { definePage } from '@/page.js';
import { useMkSelect } from '@/composables/use-mkselect.js';
import { buildCushionNoteShareText, formatMoonDateTimeShort } from './types.js';
import type {
	MoonCushionAccessMode,
	MoonPackedCushionDetail,
	MoonPackedCushionSummary,
} from './types.js';

const props = defineProps<{
	username?: string;
}>();

const isOwnArchive = computed(() => $i != null && (!props.username || props.username.toLowerCase() === $i.username.toLowerCase()));

const loading = ref(false);
const cushions = ref<MoonPackedCushionSummary[]>([]);
const searchQuery = ref('');

const { model: accessFilter, def: accessFilterDef } = useMkSelect({
	items: computed(() => [
		{ label: i18n.ts.all, value: '' as '' | MoonCushionAccessMode },
		{ label: i18n.ts._moonArchive.cushionAccessPublic, value: 'public' as '' | MoonCushionAccessMode },
		{ label: i18n.ts._moonArchive.cushionAccessPassword, value: 'password' as '' | MoonCushionAccessMode },
		...(isOwnArchive.value
			? [{ label: i18n.ts._moonArchive.cushionAccessPrivate, value: 'private' as '' | MoonCushionAccessMode }]
			: []),
	]),
	initialValue: '' as '' | MoonCushionAccessMode,
});

function modeLabel(mode: MoonCushionAccessMode): string {
	switch (mode) {
		case 'password': return i18n.ts._moonArchive.cushionAccessPassword;
		case 'private': return i18n.ts._moonArchive.cushionAccessPrivate;
		default: return i18n.ts._moonArchive.cushionAccessPublic;
	}
}

function modeIcon(mode: MoonCushionAccessMode): string {
	switch (mode) {
		case 'password': return 'ti-lock';
		case 'private': return 'ti-eye-off';
		default: return 'ti-shield-check';
	}
}

async function fetchCushions() {
	loading.value = true;
	try {
		const params: Record<string, any> = { limit: 200 };
		if (props.username) params.username = props.username;
		if (accessFilter.value) params.accessMode = accessFilter.value;
		if (searchQuery.value.trim()) params.query = searchQuery.value.trim();
		cushions.value = await (misskeyApi as any)('moon/archive/cushions/list', params) as MoonPackedCushionSummary[];
	} catch (err: any) {
		cushions.value = [];
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	} finally {
		loading.value = false;
	}
}

function copyPublicCushionsUrl() {
	if (!$i) return;
	copyToClipboard(`${window.location.origin}/@${$i.username}/cushions`);
	os.success();
}

function copyCushionUrl(c: MoonPackedCushionSummary) {
	copyToClipboard(`${window.location.origin}/moon/cushions/${c.id}`);
	os.success();
}

async function shareCushion(c: MoonPackedCushionSummary) {
	await os.post({
		initialText: buildCushionNoteShareText(c, window.location.origin, i18n.ts._moonArchive.cushionPasswordHintLabel),
	});
}

async function openCreate() {
	const { dispose } = await os.popupAsyncWithDialog(import('./cushion-editor-dialog.vue').then(x => x.default), {
		cushion: null,
	}, {
		saved: () => {
			fetchCushions();
		},
		closed: () => dispose(),
	});
}

async function openEdit(summary: MoonPackedCushionSummary) {
	try {
		const detail = await (misskeyApi as any)('moon/archive/cushions/show', { id: summary.id }) as MoonPackedCushionDetail;
		const { dispose } = await os.popupAsyncWithDialog(import('./cushion-editor-dialog.vue').then(x => x.default), {
			cushion: detail,
		}, {
			saved: () => {
				fetchCushions();
			},
			closed: () => dispose(),
		});
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function removeCushion(c: MoonPackedCushionSummary) {
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.tsx.removeAreYouSure({ x: c.title }),
	});
	if (canceled) return;
	await (misskeyApi as any)('moon/archive/cushions/delete', { id: c.id });
	cushions.value = cushions.value.filter(x => x.id !== c.id);
}

watch([() => props.username, searchQuery, accessFilter], () => {
	fetchCushions();
});

onMounted(() => {
	fetchCushions();
});

const headerActions = computed(() => isOwnArchive.value ? [{
	icon: 'ti ti-plus',
	text: i18n.ts._moonArchive.newCushion,
	highlighted: true,
	handler: () => openCreate(),
}] : []);

definePage(() => ({
	title: props.username ? `@${props.username} - ${i18n.ts._moonArchive.cushionsTitle}` : i18n.ts._moonArchive.cushionsTitle,
	icon: 'ti ti-shield-lock',
}));
</script>

<style lang="scss" module>
.topBar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 8px;
	padding-bottom: 8px;
	border-bottom: 1px solid var(--MI_THEME-divider);
}

.navRow {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.navChip {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 5px 10px;
	border-radius: 8px;
	background: var(--MI_THEME-panel);
	border: 1px solid var(--MI_THEME-divider);
	font-size: 0.85em;
	font-weight: 600;
	text-decoration: none;
}

.filters {
	display: flex;
	gap: 10px;
	flex-wrap: wrap;
	align-items: flex-end;
}

.empty {
	padding: 36px;
	text-align: center;
	border-radius: 12px;
	opacity: 0.72;
}

.grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
	gap: 12px;
}

.card {
	padding: 14px 16px;
	border-radius: 12px;
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.cardHead {
	display: flex;
	align-items: center;
	gap: 6px;
	flex-wrap: wrap;
}

.modeBadge {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 2px 8px;
	border-radius: 999px;
	font-size: 0.75em;
	font-weight: 700;
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
}

.metaChip {
	font-size: 0.78em;
	opacity: 0.72;
}

.dateText {
	margin-left: auto;
	font-size: 0.76em;
	opacity: 0.62;
}

.titleLink {
	font-size: 1.04em;
	font-weight: 700;
	color: inherit;
	text-decoration: none;

	&:hover {
		color: var(--MI_THEME-accent);
	}
}

.cautionLine {
	font-size: 0.82em;
	padding: 5px 8px;
	border-radius: 7px;
	background: rgba(187, 128, 9, 0.14);
	border: 1px solid rgba(187, 128, 9, 0.3);
}

.maskLine {
	font-size: 0.84em;
	opacity: 0.82;
	display: -webkit-box;
	-webkit-line-clamp: 3;
	-webkit-box-orient: vertical;
	overflow: hidden;
	white-space: pre-wrap;
}

.targetRow {
	display: flex;
	flex-wrap: wrap;
	gap: 5px;
}

.miniChip {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 2px 8px;
	border-radius: 999px;
	font-size: 0.76em;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	text-decoration: none;
}

.cardFoot {
	margin-top: auto;
	padding-top: 8px;
	border-top: 1px solid var(--MI_THEME-divider);
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
}

.openLink {
	font-size: 0.84em;
	font-weight: 700;
}

.cardActions {
	display: inline-flex;
	gap: 4px;
}
</style>
