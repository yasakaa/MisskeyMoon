<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :actions="headerActions">
	<div class="_spacer" style="--MI_SPACER-w: 1280px;">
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
					<button
						type="button"
						class="_button"
						:class="[$style.viewTab, viewMode === 'board' ? $style.viewTabActive : null]"
						@click="viewMode = 'board'"
					>
						<i class="ti ti-layout-board-split"></i> {{ i18n.ts._moonArchive.viewBoard }}
					</button>
				</div>

				<div v-if="viewMode === 'gallery'" :class="$style.ratioSwitch">
					<span :class="$style.ratioLabel">{{ i18n.ts._moonArchive.cardRatioLabel }}</span>
					<button
						v-for="r in ratioOptions"
						:key="r"
						type="button"
						class="_button"
						:class="[$style.ratioBtn, cardRatio === r ? $style.ratioBtnActive : null]"
						@click="setCardRatio(r)"
					>
						{{ r }}
					</button>
				</div>

				<div :class="$style.shareActions">
					<MkA v-if="isOwnArchive" to="/moon/characters/chart" class="_link" :class="[$style.navChip, $style.chartChip]">
						<i class="ti ti-chart-dots"></i> {{ i18n.ts._moonArchive.chartMakerTitle }}
					</MkA>
					<MkA :to="props.username ? `/@${props.username}/calendar` : '/moon/calendar'" class="_link" :class="$style.navChip">
						<i class="ti ti-calendar-event"></i> {{ i18n.ts._moonArchive.calendarTitle }}
					</MkA>
					<MkA :to="props.username ? `/@${props.username}/sessions` : '/moon/sessions'" class="_link" :class="$style.navChip">
						<i class="ti ti-notebook"></i> {{ i18n.ts._moonArchive.title }}
					</MkA>
					<MkA :to="props.username ? `/@${props.username}/archive-tags` : '/moon/tags'" class="_link" :class="$style.navChip">
						<i class="ti ti-hash"></i> {{ i18n.ts._moonArchive.openTagHub }}
					</MkA>
					<MkA :to="props.username ? `/@${props.username}/cushions` : '/moon/cushions'" class="_link" :class="$style.navChip">
						<i class="ti ti-shield-lock"></i> {{ i18n.ts._moonArchive.cushionsTitle }}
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
				<MkSelect v-model="statusFilter" :items="statusFilterDef" style="min-width: 130px;">
					<template #label>{{ i18n.ts._moonArchive.characterStatus }}</template>
				</MkSelect>
				<MkSelect v-model="genderFilter" :items="genderFilterDef" style="min-width: 130px;">
					<template #label>{{ i18n.ts._moonArchive.gender }}</template>
				</MkSelect>
				<MkSelect v-model="sortOrder" :items="sortOrderDef" style="min-width: 190px;">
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

			<!-- Big Portrait Card Gallery View -->
			<div v-else-if="viewMode === 'gallery'" :class="$style.cardGrid">
				<article
					v-for="ch in characters"
					:key="ch.id"
					class="_panel"
					:class="$style.charCard"
					:style="ch.themeColor ? { '--moon-char-color': ch.themeColor } : undefined"
				>
					<div :class="$style.portraitWrap" :style="{ aspectRatio: portraitAspectRatio }">
						<MkA :to="`/moon/characters/${ch.id}`" :class="$style.portraitLink">
							<img
								v-if="getCharacterIconUrl(ch, false)"
								:src="getCharacterIconUrl(ch, false)!"
								:alt="ch.name"
								loading="lazy"
								:class="$style.portraitImg"
							/>
							<div v-else :class="$style.portraitPlaceholder" :style="ch.themeColor ? { background: `linear-gradient(135deg, ${ch.themeColor}55, var(--MI_THEME-bg))` } : undefined">
								<i class="ti ti-user"></i>
							</div>
						</MkA>
						<div v-if="isOwnArchive" :class="$style.cardOverlayActions">
							<button type="button" class="_button" :class="$style.iconActionBtn" :title="i18n.ts.edit" @click.stop="openEditor(ch)">
								<i class="ti ti-pencil"></i>
							</button>
						</div>
					</div>

					<div :class="$style.cardBody">
						<div v-if="ch.ruby" :class="$style.ruby">{{ ch.ruby }}</div>
						<MkA :to="`/moon/characters/${ch.id}`" :class="$style.nameLink">
							<span v-if="ch.themeColor" :class="$style.colorDot" :style="{ background: ch.themeColor }"></span>
							<span :class="$style.nameText">{{ ch.name }}</span>
						</MkA>

						<div v-if="ch.summary" :class="$style.summary">{{ ch.summary }}</div>

						<div v-if="formatCardSpecs(ch)" :class="$style.specLine">
							{{ formatCardSpecs(ch) }}
						</div>

						<div :class="$style.badges">
							<span v-if="ch.system" :class="$style.badgeSystem">{{ ch.system }}</span>
							<span :class="$style.badgeStatus">{{ statusLabel(ch.status) }}</span>
							<span v-if="ch.alignment" :class="$style.badgeAlign">{{ alignmentLabel(ch.alignment) }}</span>
							<span v-if="ch.arcana" :class="$style.badgeArcana">{{ arcanaLabel(ch) }}</span>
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

			<!-- Sortable Notion-style Table View -->
			<div v-else-if="viewMode === 'table'" class="_panel" :class="$style.tableWrap">
				<table :class="$style.table">
					<thead>
						<tr>
							<th>
								<button type="button" class="_button" :class="$style.sortThBtn" @click="sortOrder = 'name_asc'">
									{{ i18n.ts._moonArchive.characterName }}
									<i v-if="sortOrder === 'name_asc'" class="ti ti-arrow-up"></i>
								</button>
							</th>
							<th>{{ i18n.ts._moonArchive.system }}</th>
							<th>{{ i18n.ts._moonArchive.characterStatus }}</th>
							<th>{{ i18n.ts._moonArchive.gender }}</th>
							<th>
								<button type="button" class="_button" :class="$style.sortThBtn" @click="togglePairSort('age_asc', 'age_desc')">
									{{ i18n.ts._moonArchive.age }}
									<i v-if="sortOrder === 'age_asc'" class="ti ti-arrow-up"></i>
									<i v-else-if="sortOrder === 'age_desc'" class="ti ti-arrow-down"></i>
								</button>
							</th>
							<th>
								<button type="button" class="_button" :class="$style.sortThBtn" @click="togglePairSort('height_asc', 'height_desc')">
									{{ i18n.ts._moonArchive.heightCm }}
									<i v-if="sortOrder === 'height_asc'" class="ti ti-arrow-up"></i>
									<i v-else-if="sortOrder === 'height_desc'" class="ti ti-arrow-down"></i>
								</button>
							</th>
							<th>
								<button type="button" class="_button" :class="$style.sortThBtn" @click="togglePairSort('weight_asc', 'weight_desc')">
									{{ i18n.ts._moonArchive.weightKg }}
									<i v-if="sortOrder === 'weight_asc'" class="ti ti-arrow-up"></i>
									<i v-else-if="sortOrder === 'weight_desc'" class="ti ti-arrow-down"></i>
								</button>
							</th>
							<th>
								<button type="button" class="_button" :class="$style.sortThBtn" @click="togglePairSort('birthday_asc', 'birthday_desc')">
									{{ i18n.ts._moonArchive.birthday }}
									<i v-if="sortOrder === 'birthday_asc'" class="ti ti-arrow-up"></i>
									<i v-else-if="sortOrder === 'birthday_desc'" class="ti ti-arrow-down"></i>
								</button>
							</th>
							<th>{{ i18n.ts._moonArchive.alignment }}</th>
							<th>{{ i18n.ts._moonArchive.arcana }}</th>
							<th>{{ i18n.ts._moonArchive.sessionsTab }}</th>
							<th>{{ i18n.ts._moonArchive.tags }}</th>
							<th v-if="isOwnArchive"></th>
						</tr>
					</thead>
					<tbody>
						<tr v-for="ch in characters" :key="ch.id">
							<td :class="$style.tdTitle">
								<MkA :to="`/moon/characters/${ch.id}`" :class="$style.tableNameLink">
									<img v-if="getCharacterIconUrl(ch, true)" :src="getCharacterIconUrl(ch, true)!" :alt="ch.name" loading="lazy" :class="$style.tableAvatar"/>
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
							<td :class="$style.tdNowrap">{{ genderLabel(ch.gender) }}</td>
							<td :class="$style.tdNowrap">{{ ch.age != null ? `${ch.age}${i18n.ts._moonArchive.ageUnit}` : '' }}</td>
							<td :class="$style.tdNowrap">{{ ch.heightCm != null ? `${ch.heightCm} cm` : '' }}</td>
							<td :class="$style.tdNowrap">{{ ch.weightKg != null ? `${ch.weightKg} kg` : '' }}</td>
							<td :class="$style.tdNowrap">
								<span v-if="formatMoonBirthday(ch.birthdayMonth, ch.birthdayDay, ch.birthdayYear)">
									{{ formatMoonBirthday(ch.birthdayMonth, ch.birthdayDay, ch.birthdayYear) }}
									<span v-if="zodiacLabel(ch)" :class="$style.zodiacMini">{{ zodiacLabel(ch) }}</span>
									<i v-if="ch.showBirthdayOnCalendar" class="ti ti-calendar" :title="i18n.ts._moonArchive.showBirthdayOnCalendar"></i>
									<i v-if="ch.notifyBirthday" class="ti ti-bell" :title="i18n.ts._moonArchive.notifyBirthday"></i>
								</span>
							</td>
							<td :class="$style.tdNowrap">
								<span v-if="ch.alignment" :class="$style.badgeAlign">{{ alignmentLabel(ch.alignment) }}</span>
							</td>
							<td :class="$style.tdNowrap">
								<span v-if="ch.arcana" :class="$style.badgeArcana">{{ arcanaLabel(ch) }}</span>
							</td>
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

			<!-- Classification Board View (Alignment / Arcana / Zodiac / Custom) -->
			<CharacterBoardView
				v-else
				:characters="characters"
				:isOwnArchive="isOwnArchive"
				@edit="ch => openEditor(ch)"
				@createWithPreset="preset => openEditor(undefined, preset)"
			/>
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
import CharacterBoardView from './CharacterBoardView.vue';
import {
	formatMoonArcanaLabel,
	formatMoonBirthday,
	getCharacterIconUrl,
	getSavedCharacterCardRatio,
	getWesternZodiac,
	saveCharacterCardRatio,
} from './types.js';
import type {
	MoonArchiveVisibility,
	MoonCharacterAlignment,
	MoonCharacterArcanaPosition,
	MoonCharacterCardRatio,
	MoonCharacterGender,
	MoonCharacterSortOrder,
	MoonCharacterStatus,
	MoonPackedCharacter,
	MoonPackedTag,
} from './types.js';

const props = defineProps<{
	username?: string;
}>();

const isOwnArchive = computed(() => $i != null && (!props.username || props.username.toLowerCase() === $i.username.toLowerCase()));

const viewMode = ref<'gallery' | 'table' | 'board'>('gallery');
const ratioOptions: MoonCharacterCardRatio[] = ['1:1', '4:5', '16:9'];
const cardRatio = ref<MoonCharacterCardRatio>(getSavedCharacterCardRatio());
const portraitAspectRatio = computed(() => {
	switch (cardRatio.value) {
		case '1:1': return '1 / 1';
		case '16:9': return '16 / 9';
		case '4:5':
		default: return '4 / 5';
	}
});

function setCardRatio(r: MoonCharacterCardRatio) {
	cardRatio.value = r;
	saveCharacterCardRatio(r);
}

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

const { model: genderFilter, def: genderFilterDef } = useMkSelect({
	items: [
		{ label: i18n.ts.all, value: '' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderMale, value: 'male' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderFemale, value: 'female' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderAndrogynous, value: 'androgynous' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderIntersex, value: 'intersex' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderAgender, value: 'agender' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderUnknown, value: 'unknown' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderOther, value: 'other' as MoonCharacterGender },
	],
	initialValue: '' as MoonCharacterGender,
});

const { model: sortOrder, def: sortOrderDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.sortCharCreatedDesc, value: 'created_desc' as MoonCharacterSortOrder },
		{ label: i18n.ts._moonArchive.sortCharUpdatedDesc, value: 'updated_desc' as MoonCharacterSortOrder },
		{ label: i18n.ts._moonArchive.sortCharNameAsc, value: 'name_asc' as MoonCharacterSortOrder },
		{ label: i18n.ts._moonArchive.sortAgeAsc, value: 'age_asc' as MoonCharacterSortOrder },
		{ label: i18n.ts._moonArchive.sortAgeDesc, value: 'age_desc' as MoonCharacterSortOrder },
		{ label: i18n.ts._moonArchive.sortHeightAsc, value: 'height_asc' as MoonCharacterSortOrder },
		{ label: i18n.ts._moonArchive.sortHeightDesc, value: 'height_desc' as MoonCharacterSortOrder },
		{ label: i18n.ts._moonArchive.sortWeightAsc, value: 'weight_asc' as MoonCharacterSortOrder },
		{ label: i18n.ts._moonArchive.sortWeightDesc, value: 'weight_desc' as MoonCharacterSortOrder },
		{ label: i18n.ts._moonArchive.sortBirthdayAsc, value: 'birthday_asc' as MoonCharacterSortOrder },
		{ label: i18n.ts._moonArchive.sortBirthdayDesc, value: 'birthday_desc' as MoonCharacterSortOrder },
	],
	initialValue: 'created_desc' as MoonCharacterSortOrder,
});

const hasActiveFilters = computed(() => Boolean(
	searchQuery.value.trim()
	|| systemFilter.value
	|| statusFilter.value
	|| genderFilter.value
	|| selectedTagId.value,
));

function togglePairSort(asc: MoonCharacterSortOrder, desc: MoonCharacterSortOrder) {
	sortOrder.value = sortOrder.value === asc ? desc : asc;
}

function genderLabel(g: MoonCharacterGender): string {
	switch (g) {
		case 'male': return i18n.ts._moonArchive.genderMale;
		case 'female': return i18n.ts._moonArchive.genderFemale;
		case 'androgynous': return i18n.ts._moonArchive.genderAndrogynous;
		case 'intersex': return i18n.ts._moonArchive.genderIntersex;
		case 'agender': return i18n.ts._moonArchive.genderAgender;
		case 'unknown': return i18n.ts._moonArchive.genderUnknown;
		case 'other': return i18n.ts._moonArchive.genderOther;
		default: return '';
	}
}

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

function alignmentLabel(al: MoonCharacterAlignment): string {
	switch (al) {
		case 'lawful_good': return i18n.ts._moonArchive.alignLG;
		case 'neutral_good': return i18n.ts._moonArchive.alignNG;
		case 'chaotic_good': return i18n.ts._moonArchive.alignCG;
		case 'lawful_neutral': return i18n.ts._moonArchive.alignLN;
		case 'true_neutral': return i18n.ts._moonArchive.alignTN;
		case 'chaotic_neutral': return i18n.ts._moonArchive.alignCN;
		case 'lawful_evil': return i18n.ts._moonArchive.alignLE;
		case 'neutral_evil': return i18n.ts._moonArchive.alignNE;
		case 'chaotic_evil': return i18n.ts._moonArchive.alignCE;
		default: return '';
	}
}

function arcanaLabel(ch: MoonPackedCharacter): string {
	return formatMoonArcanaLabel(ch.arcana, ch.arcanaPosition, i18n.ts._moonArchive.arcanaUpright, i18n.ts._moonArchive.arcanaReversed);
}

function zodiacLabel(ch: MoonPackedCharacter): string {
	const z = getWesternZodiac(ch.birthdayMonth, ch.birthdayDay);
	return z ? `${z.symbol}${i18n.ts._moonArchive[z.key]}` : '';
}

function formatCardSpecs(ch: MoonPackedCharacter): string {
	const parts: string[] = [];
	const g = genderLabel(ch.gender);
	if (g) parts.push(g);
	if (ch.age != null) parts.push(`${ch.age}${i18n.ts._moonArchive.ageUnit}`);
	if (ch.heightCm != null) parts.push(`${ch.heightCm}cm`);
	if (ch.weightKg != null) parts.push(`${ch.weightKg}kg`);
	const bday = formatMoonBirthday(ch.birthdayMonth, ch.birthdayDay, ch.birthdayYear);
	if (bday) {
		const z = zodiacLabel(ch);
		parts.push(z ? `${bday} (${z})` : bday);
	}
	return parts.join(' / ');
}

function resetFilters() {
	searchQuery.value = '';
	systemFilter.value = '';
	statusFilter.value = '';
	genderFilter.value = '';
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
		if (genderFilter.value) params.gender = genderFilter.value;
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

watch([systemFilter, statusFilter, genderFilter, selectedTagId, sortOrder, searchQuery], () => {
	fetchCharacters();
});

onMounted(async () => {
	await fetchTags();
	await fetchCharacters();
});

async function openEditor(
	character?: MoonPackedCharacter,
	initialPreset?: {
		alignment?: MoonCharacterAlignment;
		arcana?: string;
		arcanaPosition?: MoonCharacterArcanaPosition;
		gender?: MoonCharacterGender;
		system?: string;
		status?: MoonCharacterStatus;
	},
) {
	const { dispose } = await os.popupAsyncWithDialog(import('./character-editor-dialog.vue').then(x => x.default), {
		character: character ?? null,
		tags: tags.value,
		initialPreset: initialPreset ?? null,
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

.ratioSwitch {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 3px 6px;
	border-radius: 10px;
	background: var(--MI_THEME-panel);
	border: 1px solid var(--MI_THEME-divider);
}

.ratioLabel {
	font-size: 0.78em;
	opacity: 0.72;
	padding: 0 4px;
}

.ratioBtn {
	padding: 4px 8px;
	border-radius: 6px;
	font-size: 0.8em;
	font-weight: 600;
	opacity: 0.75;
}

.ratioBtnActive {
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
	opacity: 1;
}

.zodiacMini {
	font-size: 0.85em;
	opacity: 0.8;
	margin-left: 4px;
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

.chartChip {
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
	border-color: color-mix(in srgb, var(--MI_THEME-accent) 35%, transparent);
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
	grid-template-columns: repeat(auto-fill, minmax(225px, 1fr));
	gap: 16px;
}

.charCard {
	border-radius: 14px;
	overflow: hidden;
	display: flex;
	flex-direction: column;
	border-top: 4px solid var(--moon-char-color, var(--MI_THEME-accent));
	transition: transform 0.12s ease;

	&:hover {
		transform: translateY(-2px);
	}
}

.portraitWrap {
	position: relative;
	aspect-ratio: 4 / 5;
	background: var(--MI_THEME-bg);
	overflow: hidden;
}

.portraitLink {
	display: block;
	width: 100%;
	height: 100%;
	text-decoration: none;
	color: inherit;
}

.portraitImg {
	width: 100%;
	height: 100%;
	object-fit: cover;
	object-position: center top;
	display: block;
}

.portraitPlaceholder {
	width: 100%;
	height: 100%;
	display: flex;
	align-items: center;
	justify-content: center;
	opacity: 0.45;
	font-size: 3em;
}

.cardOverlayActions {
	position: absolute;
	top: 8px;
	right: 8px;
}

.iconActionBtn {
	width: 30px;
	height: 30px;
	border-radius: 999px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	background: rgba(0, 0, 0, 0.65);
	color: #fff;

	&:hover {
		background: var(--MI_THEME-accent);
	}
}

.cardBody {
	padding: 11px 12px 13px;
	display: flex;
	flex-direction: column;
	gap: 5px;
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
	display: inline-flex;
	align-items: center;
	gap: 6px;
	font-weight: 700;
	font-size: 1.04em;
	color: inherit;
	text-decoration: none;
	min-width: 0;

	&:hover {
		text-decoration: underline;
	}
}

.nameText {
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.summary {
	font-size: 0.82em;
	opacity: 0.85;
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
}

.specLine {
	font-size: 0.78em;
	opacity: 0.72;
}

.badges {
	display: flex;
	flex-wrap: wrap;
	gap: 5px;
	margin-top: 2px;
}

.badgeSystem, .badgeStatus, .badgeAlign, .badgeArcana, .badgeCount, .visBadge {
	font-size: 0.73em;
	padding: 2px 7px;
	border-radius: 6px;
	background: var(--MI_THEME-accentedBg);
	max-width: 100%;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.badgeSystem {
	background: rgba(46, 160, 67, 0.22);
}

.badgeAlign {
	background: rgba(187, 128, 9, 0.22);
}

.badgeArcana {
	background: rgba(137, 87, 229, 0.22);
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
	padding-top: 2px;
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
		opacity: 0.8;
		white-space: nowrap;
		background: var(--MI_THEME-bg);
	}

	tbody tr:hover {
		background: var(--MI_THEME-accentedBg);
	}
}

.sortThBtn {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	font-weight: 700;
	color: inherit;
	padding: 0;
}

.tdNowrap {
	white-space: nowrap;
}

.tdTitle {
	min-width: 170px;
	font-weight: 600;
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
	width: 38px;
	height: 38px;
	border-radius: 8px;
	object-fit: cover;
	object-position: center top;
	flex-shrink: 0;
}

.colorDot {
	width: 10px;
	height: 10px;
	border-radius: 999px;
	flex-shrink: 0;
}
</style>
