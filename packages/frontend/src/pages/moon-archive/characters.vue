<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :actions="headerActions">
	<div class="_spacer" style="--MI_SPACER-w: 1240px;">
		<div class="_gaps_m">
			<div :class="$style.viewBar">
				<div :class="$style.viewSwitch">
					<button
						type="button"
						class="_button"
						:class="[$style.viewTab, viewMode === 'gallery' ? $style.viewTabActive : null]"
						@click="viewMode = 'gallery'"
					>
						<i class="ti ti-layout-grid"></i> {{ i18n.ts._moonArchive.viewGallery }}
					</button>
					<button
						type="button"
						class="_button"
						:class="[$style.viewTab, viewMode === 'table' ? $style.viewTabActive : null]"
						@click="viewMode = 'table'"
					>
						<i class="ti ti-table"></i> {{ i18n.ts._moonArchive.viewTable }}
					</button>
				</div>

				<div :class="$style.shareActions">
					<MkA :to="props.username ? `/@${props.username}/sessions` : '/moon/sessions'" class="_link" :class="$style.navChip">
						<i class="ti ti-notebook"></i> {{ i18n.ts._moonArchive.title }}
					</MkA>
					<MkA :to="props.username ? `/@${props.username}/archive-tags` : '/moon/tags'" class="_link" :class="$style.navChip">
						<i class="ti ti-hash"></i> {{ i18n.ts._moonArchive.openTagHub }}
					</MkA>
					<MkButton v-if="isOwnArchive && $i" inline @click="copyPublicCharactersUrl">
						<i class="ti ti-link"></i> {{ i18n.ts._moonArchive.copyPublicCharactersUrl }}
					</MkButton>
				</div>
			</div>

			<div :class="$style.filters">
				<MkInput v-model="searchQuery" type="search" :debounce="true" style="flex: 1; min-width: 200px;">
					<template #prefix><i class="ti ti-search"></i></template>
					<template #label>{{ i18n.ts.search }}</template>
				</MkInput>
				<MkSelect v-if="knownSystems.length > 0" v-model="systemFilter" :items="systemFilterDef" style="min-width: 140px;">
					<template #label>{{ i18n.ts._moonArchive.system }}</template>
				</MkSelect>
				<MkSelect v-model="statusFilter" :items="statusFilterDef" style="min-width: 140px;">
					<template #label>{{ i18n.ts._moonArchive.characterStatus }}</template>
				</MkSelect>
				<MkSelect v-model="sortOrder" :items="sortOrderDef" style="min-width: 150px;">
					<template #label>{{ i18n.ts._moonArchive.sortOrder }}</template>
				</MkSelect>
				<MkButton v-if="hasActiveFilters" inline @click="resetFilters">
					<i class="ti ti-refresh"></i> {{ i18n.ts._moonArchive.resetFilters }}
				</MkButton>
			</div>

			<div v-if="tags.length > 0" :class="$style.tagBar">
				<button
					type="button"
					class="_button"
					:class="[$style.tagChip, selectedTagId === '' ? $style.tagChipActive : null]"
					@click="selectedTagId = ''"
				>
					{{ i18n.ts.all }}
				</button>
				<button
					v-for="t in tags"
					:key="t.id"
					type="button"
					class="_button"
					:class="[$style.tagChip, selectedTagId === t.id ? $style.tagChipActive : null]"
					@click="selectedTagId = selectedTagId === t.id ? '' : t.id"
				>
					#{{ t.name }}
				</button>
			</div>

			<div v-if="loading" :class="$style.empty">{{ i18n.ts.loading }}</div>
			<div v-else-if="characters.length === 0" :class="$style.empty" class="_panel">
				{{ i18n.ts._moonArchive.noCharacters }}
			</div>

			<!-- Card Gallery View -->
			<div v-else-if="viewMode === 'gallery'" :class="$style.cardGrid">
				<article
					v-for="ch in characters"
					:key="ch.id"
					class="_panel"
					:class="$style.charCard"
					:style="ch.themeColor ? { '--moon-char-color': ch.themeColor } : undefined"
				>
					<div :class="$style.cardBanner" :style="cardBannerStyle(ch)">
						<MkA :to="`/moon/characters/${ch.id}`" :class="$style.cardBannerLink"/>
						<div v-if="isOwnArchive" :class="$style.cardOverlayActions">
							<button type="button" class="_button" :class="$style.iconActionBtn" :title="i18n.ts.edit" @click.stop="openEditor(ch)">
								<i class="ti ti-pencil"></i>
							</button>
						</div>
					</div>

					<div :class="$style.cardBody">
						<div :class="$style.cardIdentity">
							<MkA :to="`/moon/characters/${ch.id}`" :class="$style.avatarBox">
								<img v-if="ch.avatarFile" :src="ch.avatarFile.thumbnailUrl ?? ch.avatarFile.url" :alt="ch.name" loading="lazy" :class="$style.avatarImg"/>
								<div v-else :class="$style.avatarFallback" :style="{ background: ch.themeColor || 'var(--MI_THEME-accent)' }">
									<i class="ti ti-user"></i>
								</div>
							</MkA>
							<div :class="$style.nameWrap">
								<div v-if="ch.ruby" :class="$style.ruby">{{ ch.ruby }}</div>
								<MkA :to="`/moon/characters/${ch.id}`" :class="$style.nameLink">{{ ch.name }}</MkA>
							</div>
						</div>

						<div v-if="ch.summary" :class="$style.summary">{{ ch.summary }}</div>

						<div :class="$style.badges">
							<span v-if="ch.system" :class="$style.badgeSystem">{{ ch.system }}</span>
							<span :class="$style.badgeStatus">{{ statusLabel(ch.status) }}</span>
							<span v-if="ch.sessionCount > 0" :class="$style.badgeCount">
								<i class="ti ti-notebook"></i> {{ ch.sessionCount }}{{ i18n.ts._moonArchive.sessionCountUnit }}
							</span>
							<span v-if="isOwnArchive && ch.visibility !== 'public'" :class="$style.visBadge">
								{{ visibilityLabel(ch.visibility) }}
							</span>
						</div>

						<div v-if="ch.tags.length > 0" :class="$style.cardTags">
							<span v-for="t in ch.tags" :key="t.id" :class="$style.miniTag">#{{ t.name }}</span>
						</div>
					</div>
				</article>
			</div>

			<!-- Table View -->
			<div v-else class="_panel" :class="$style.tableWrap">
				<table :class="$style.table">
					<thead>
						<tr>
							<th>{{ i18n.ts._moonArchive.characterName }}</th>
							<th>{{ i18n.ts._moonArchive.system }}</th>
							<th>{{ i18n.ts._moonArchive.characterStatus }}</th>
							<th>{{ i18n.ts._moonArchive.characterSummary }}</th>
							<th>{{ i18n.ts._moonArchive.sessionsTab }}</th>
							<th>{{ i18n.ts._moonArchive.tags }}</th>
							<th v-if="isOwnArchive"></th>
						</tr>
					</thead>
					<tbody>
						<tr v-for="ch in characters" :key="ch.id">
							<td :class="$style.tdTitle">
								<MkA :to="`/moon/characters/${ch.id}`" :class="$style.tableNameLink">
									<img v-if="ch.avatarFile" :src="ch.avatarFile.thumbnailUrl ?? ch.avatarFile.url" :alt="ch.name" loading="lazy" :class="$style.tableAvatar"/>
									<span v-else :class="$style.colorDot" :style="{ background: ch.themeColor || 'var(--MI_THEME-accent)' }"></span>
									<span>{{ ch.name }}</span>
								</MkA>
							</td>
							<td :class="$style.tdNowrap">
								<span v-if="ch.system" :class="$style.badgeSystem">{{ ch.system }}</span>
							</td>
							<td :class="$style.tdNowrap">
								<span :class="$style.badgeStatus">{{ statusLabel(ch.status) }}</span>
							</td>
							<td :class="$style.tdClamp">{{ ch.summary || '' }}</td>
							<td :class="$style.tdNowrap">{{ ch.sessionCount }}{{ i18n.ts._moonArchive.sessionCountUnit }}</td>
							<td>
								<div :class="$style.cardTags">
									<span v-for="t in ch.tags" :key="t.id" :class="$style.miniTag">#{{ t.name }}</span>
								</div>
							</td>
							<td v-if="isOwnArchive" :class="$style.tdNowrap">
								<div style="display: inline-flex; gap: 4px;">
									<MkButton inline @click="openEditor(ch)"><i class="ti ti-pencil"></i></MkButton>
									<MkButton inline danger @click="removeCharacter(ch)"><i class="ti ti-trash"></i></MkButton>
								</div>
							</td>
						</tr>
					</tbody>
				</table>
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
import type {
	MoonArchiveVisibility,
	MoonCharacterSortOrder,
	MoonCharacterStatus,
	MoonPackedCharacter,
	MoonPackedTag,
} from './types.js';

const props = defineProps<{
	username?: string;
}>();

const isOwnArchive = computed(() => $i != null && (!props.username || props.username.toLowerCase() === $i.username.toLowerCase()));

const viewMode = ref<'gallery' | 'table'>('gallery');
const loading = ref(false);
const characters = ref<MoonPackedCharacter[]>([]);
const knownSystems = ref<string[]>([]);
const tags = ref<MoonPackedTag[]>([]);

const searchQuery = ref('');
const selectedTagId = ref('');

const { model: systemFilter, def: systemFilterDef } = useMkSelect({
	items: computed(() => [
		{ label: i18n.ts.all, value: '' },
		...knownSystems.value.map(sys => ({ label: sys, value: sys })),
	]),
	initialValue: '' as string,
});

const { model: statusFilter, def: statusFilterDef } = useMkSelect({
	items: [
		{ label: i18n.ts.all, value: '' as '' | MoonCharacterStatus },
		{ label: i18n.ts._moonArchive.charStatusAlive, value: 'alive' as '' | MoonCharacterStatus },
		{ label: i18n.ts._moonArchive.charStatusLost, value: 'lost' as '' | MoonCharacterStatus },
		{ label: i18n.ts._moonArchive.charStatusMissing, value: 'missing' as '' | MoonCharacterStatus },
		{ label: i18n.ts._moonArchive.charStatusRetired, value: 'retired' as '' | MoonCharacterStatus },
		{ label: i18n.ts._moonArchive.charStatusOther, value: 'other' as '' | MoonCharacterStatus },
	],
	initialValue: '' as '' | MoonCharacterStatus,
});

const { model: sortOrder, def: sortOrderDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.sortCharCreatedDesc, value: 'created_desc' as MoonCharacterSortOrder },
		{ label: i18n.ts._moonArchive.sortCharUpdatedDesc, value: 'updated_desc' as MoonCharacterSortOrder },
		{ label: i18n.ts._moonArchive.sortCharNameAsc, value: 'name_asc' as MoonCharacterSortOrder },
	],
	initialValue: 'created_desc' as MoonCharacterSortOrder,
});

const hasActiveFilters = computed(() => Boolean(
	searchQuery.value.trim()
	|| systemFilter.value
	|| statusFilter.value
	|| selectedTagId.value,
));

function statusLabel(st: MoonCharacterStatus): string {
	switch (st) {
		case 'alive': return i18n.ts._moonArchive.charStatusAlive;
		case 'lost': return i18n.ts._moonArchive.charStatusLost;
		case 'missing': return i18n.ts._moonArchive.charStatusMissing;
		case 'retired': return i18n.ts._moonArchive.charStatusRetired;
		case 'other': return i18n.ts._moonArchive.charStatusOther;
	}
}

function visibilityLabel(v: MoonArchiveVisibility): string {
	switch (v) {
		case 'public': return i18n.ts._moonArchive.visibilityPublic;
		case 'local': return i18n.ts._moonArchive.visibilityLocal;
		case 'private': return i18n.ts._moonArchive.visibilityPrivate;
	}
}

function cardBannerStyle(ch: MoonPackedCharacter) {
	if (ch.backgroundFile) {
		return { backgroundImage: `url(${ch.backgroundFile.thumbnailUrl ?? ch.backgroundFile.url})` };
	}
	if (ch.themeColor) {
		return { background: `linear-gradient(135deg, ${ch.themeColor}, rgba(20, 20, 30, 0.85))` };
	}
	return {};
}

function resetFilters() {
	searchQuery.value = '';
	systemFilter.value = '';
	statusFilter.value = '';
	selectedTagId.value = '';
}

function copyPublicCharactersUrl() {
	if (!$i) return;
	copyToClipboard(`${window.location.origin}/@${$i.username}/characters`);
	os.success();
}

async function fetchCharacters() {
	loading.value = true;
	try {
		const params: Record<string, any> = {
			limit: 200,
			sort: sortOrder.value,
		};
		if (props.username) params.username = props.username;
		if (systemFilter.value) params.system = systemFilter.value;
		if (statusFilter.value) params.status = statusFilter.value;
		if (selectedTagId.value) params.tagId = selectedTagId.value;
		if (searchQuery.value.trim()) params.query = searchQuery.value.trim();

		const list = await (misskeyApi as any)('moon/archive/characters/list', params) as MoonPackedCharacter[];
		characters.value = list;
		const sysSet = new Set(knownSystems.value);
		for (const c of list) {
			if (c.system.trim()) sysSet.add(c.system.trim());
		}
		knownSystems.value = [...sysSet].sort((a, b) => a.localeCompare(b));
	} finally {
		loading.value = false;
	}
}

async function fetchTags() {
	const target = props.username ? { username: props.username } : {};
	tags.value = await (misskeyApi as any)('moon/archive/tags/list', target) as MoonPackedTag[];
}

watch([systemFilter, statusFilter, selectedTagId, sortOrder, searchQuery], () => {
	fetchCharacters();
});

onMounted(async () => {
	await fetchTags();
	await fetchCharacters();
});

async function openEditor(character?: MoonPackedCharacter) {
	const { dispose } = await os.popupAsyncWithDialog(import('./character-editor-dialog.vue').then(x => x.default), {
		character: character ?? null,
		tags: tags.value,
	}, {
		saved: () => {
			fetchCharacters();
		},
		closed: () => dispose(),
	});
}

async function removeCharacter(ch: MoonPackedCharacter) {
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.tsx.removeAreYouSure({ x: ch.name }),
	});
	if (canceled) return;
	await (misskeyApi as any)('moon/archive/characters/delete', { id: ch.id });
	characters.value = characters.value.filter(c => c.id !== ch.id);
}

const headerActions = computed(() => isOwnArchive.value ? [{
	icon: 'ti ti-plus',
	text: i18n.ts._moonArchive.newCharacter,
	highlighted: true,
	handler: () => openEditor(),
}] : []);

definePage(() => ({
	title: props.username ? `@${props.username} - ${i18n.ts._moonArchive.charactersTitle}` : i18n.ts._moonArchive.charactersTitle,
	icon: 'ti ti-users',
}));
</script>

<style lang="scss" module>
.viewBar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 10px;
	padding-bottom: 8px;
	border-bottom: 1px solid var(--MI_THEME-divider);
}

.viewSwitch {
	display: inline-flex;
	gap: 4px;
	padding: 3px;
	border-radius: 10px;
	background: var(--MI_THEME-panel);
	border: 1px solid var(--MI_THEME-divider);
}

.viewTab {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 6px 12px;
	border-radius: 7px;
	font-size: 0.88em;
	font-weight: 600;
	opacity: 0.78;
}

.viewTabActive {
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
	opacity: 1;
}

.shareActions {
	margin-left: auto;
	display: flex;
	align-items: center;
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

.tagBar {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.tagChip {
	padding: 3px 10px;
	border-radius: 999px;
	border: 1px solid var(--MI_THEME-divider);
	font-size: 0.85em;
}

.tagChipActive {
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	border-color: var(--MI_THEME-accent);
}

.empty {
	padding: 32px;
	text-align: center;
	opacity: 0.75;
	border-radius: 12px;
}

.cardGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(245px, 1fr));
	gap: 14px;
}

.charCard {
	border-radius: 14px;
	overflow: hidden;
	display: flex;
	flex-direction: column;
	border-top: 3px solid var(--moon-char-color, var(--MI_THEME-accent));
	transition: transform 0.12s ease;

	&:hover {
		transform: translateY(-2px);
	}
}

.cardBanner {
	position: relative;
	height: 92px;
	background-size: cover;
	background-position: center;
	background-color: var(--MI_THEME-accentedBg);
}

.cardBannerLink {
	display: block;
	width: 100%;
	height: 100%;
}

.cardOverlayActions {
	position: absolute;
	top: 6px;
	right: 6px;
}

.iconActionBtn {
	width: 28px;
	height: 28px;
	border-radius: 999px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	background: rgba(0, 0, 0, 0.62);
	color: #fff;

	&:hover {
		background: var(--MI_THEME-accent);
	}
}

.cardBody {
	padding: 0 12px 13px;
	display: flex;
	flex-direction: column;
	gap: 7px;
	flex: 1;
}

.cardIdentity {
	display: flex;
	align-items: flex-end;
	gap: 10px;
	margin-top: -28px;
	position: relative;
}

.avatarBox {
	width: 60px;
	height: 60px;
	border-radius: 12px;
	overflow: hidden;
	border: 3px solid var(--MI_THEME-panel);
	background: var(--MI_THEME-bg);
	flex-shrink: 0;
	display: block;
	text-decoration: none;
}

.avatarImg {
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
}

.avatarFallback {
	width: 100%;
	height: 100%;
	display: flex;
	align-items: center;
	justify-content: center;
	color: #fff;
	font-size: 1.5em;
}

.nameWrap {
	padding-top: 30px;
	min-width: 0;
	flex: 1;
}

.ruby {
	font-size: 0.72em;
	opacity: 0.7;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.nameLink {
	display: block;
	font-weight: 700;
	color: inherit;
	text-decoration: none;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;

	&:hover {
		text-decoration: underline;
	}
}

.summary {
	font-size: 0.82em;
	opacity: 0.85;
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
}

.badges {
	display: flex;
	flex-wrap: wrap;
	gap: 5px;
}

.badgeSystem, .badgeStatus, .badgeCount, .visBadge {
	font-size: 0.74em;
	padding: 2px 7px;
	border-radius: 6px;
	background: var(--MI_THEME-accentedBg);
}

.badgeSystem {
	background: rgba(46, 160, 67, 0.22);
}

.badgeCount {
	background: rgba(31, 136, 120, 0.22);
}

.visBadge {
	opacity: 0.75;
}

.cardTags {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
	margin-top: auto;
}

.miniTag {
	font-size: 0.73em;
	opacity: 0.78;
	padding: 1px 6px;
	border-radius: 6px;
	border: 1px solid var(--MI_THEME-divider);
}

.tableWrap {
	border-radius: 12px;
	overflow-x: auto;
}

.table {
	width: 100%;
	border-collapse: collapse;
	font-size: 0.88em;

	th, td {
		padding: 9px 11px;
		text-align: left;
		border-bottom: 1px solid var(--MI_THEME-divider);
		vertical-align: middle;
	}

	th {
		font-size: 0.85em;
		font-weight: 700;
		opacity: 0.75;
		white-space: nowrap;
		background: var(--MI_THEME-bg);
	}

	tbody tr:hover {
		background: var(--MI_THEME-accentedBg);
	}
}

.tdNowrap {
	white-space: nowrap;
}

.tdTitle {
	min-width: 170px;
	font-weight: 600;
}

.tdClamp {
	max-width: 260px;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.tableNameLink {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	color: inherit;
	text-decoration: none;

	&:hover {
		text-decoration: underline;
	}
}

.tableAvatar {
	width: 30px;
	height: 30px;
	border-radius: 8px;
	object-fit: cover;
	flex-shrink: 0;
}

.colorDot {
	width: 10px;
	height: 10px;
	border-radius: 999px;
	flex-shrink: 0;
}
</style>
