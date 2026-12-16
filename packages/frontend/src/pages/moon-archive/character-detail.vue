<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :actions="headerActions">
	<MoonThemeScope :ownerId="character?.userId" :overrideAccent="character?.themeColor" :isOwner="isOwner">
	<div class="_spacer _gaps" style="--MI_SPACER-w: 1120px;">
		<MoonArchiveNav
			active="characters"
			:username="character?.owner && !isOwner ? character.owner.username : undefined"
		/>

		<div v-if="loading" class="_panel" :class="$style.empty">{{ i18n.ts.loading }}</div>
		<div v-else-if="!character" :class="$style.empty" class="_panel">
			{{ i18n.ts._moonArchive.characterNotFound }}
		</div>
		<div v-else class="_gaps">
			<article class="_panel" :class="$style.heroCard" :style="heroStyle">
				<div :class="$style.colorAccentBar"></div>
				<div :class="$style.heroLayout">
					<div :class="$style.portraitColumn">
						<button
							v-if="activeProfileImage"
							type="button"
							class="_button"
							:class="$style.portraitBtn"
							@click="openLightbox(allProfileImages, activeProfileIndex)"
						>
							<img :src="activeProfileImage.url" :alt="character.name" :class="$style.portraitImg"/>
						</button>
						<div v-else :class="$style.portraitPlaceholder" :style="character.themeColor ? { background: `linear-gradient(135deg, ${character.themeColor}55, var(--MI_THEME-bg))` } : undefined">
							<i class="ti ti-user"></i>
						</div>
						<div v-if="allProfileImages.length > 1" :class="$style.profileThumbRow">
							<button
								v-for="(img, idx) in allProfileImages"
								:key="img.id"
								type="button"
								class="_button"
								:class="[$style.profileThumbBtn, idx === activeProfileIndex ? $style.profileThumbBtnActive : null]"
								@click="activeProfileIndex = idx"
							>
								<img :src="img.thumbnailUrl ?? img.url" :alt="img.name" :class="$style.profileThumbImg"/>
							</button>
						</div>
					</div>

					<div :class="$style.heroInfo">
						<div :class="$style.badges">
							<span v-if="character.system" :class="$style.badgeSystem">{{ character.system }}</span>
							<span :class="$style.badgeStatus">{{ statusLabel(character.status) }}</span>
							<span :class="$style.visBadge">{{ visibilityLabel(character.visibility) }}</span>
						</div>

						<div v-if="character.ruby" :class="$style.ruby" class="_selectable">{{ character.ruby }}</div>
						<div :class="$style.nameRow">
							<button
								v-if="character.iconFile"
								type="button"
								class="_button"
								:class="$style.charIconBtn"
								:title="i18n.ts._moonArchive.characterIconTitle"
								@click="openLightbox([character.iconFile], 0)"
							>
								<img :src="character.iconFile.thumbnailUrl ?? character.iconFile.url" :alt="character.name" width="36" height="36" :class="$style.charIconImg"/>
							</button>
							<h2 :class="$style.name" class="_selectable">{{ character.name }}</h2>
						</div>
						<p v-if="character.summary" :class="$style.summary" class="_selectable">{{ character.summary }}</p>

						<button
							v-if="character.themeColor"
							type="button"
							class="_button"
							:class="$style.colorChipRow"
							:title="i18n.ts._moonArchive.copyColorCode"
							@click="copyThemeColor"
						>
							<span :class="$style.colorSwatch" :style="{ background: character.themeColor }"></span>
							<span :class="$style.colorLabel">{{ i18n.ts._moonArchive.imageColor }}:</span>
							<code :class="$style.colorCode">{{ character.themeColor }}</code>
							<i class="ti ti-copy" style="opacity: 0.7;"></i>
						</button>

						<div v-if="character.alignment || character.arcana" :class="$style.traitBadges">
							<span v-if="character.alignment" :class="$style.badgeAlign">
								<i class="ti ti-compass"></i> {{ alignmentLabel(character.alignment) }}
							</span>
							<span v-if="character.arcana" :class="$style.badgeArcana">
								<i class="ti ti-cards"></i> {{ arcanaLabel }}
							</span>
						</div>

						<dl v-if="hasSpecs" :class="$style.specsGrid">
							<div v-if="character.gender" :class="$style.specBox">
								<dt>{{ i18n.ts._moonArchive.gender }}</dt>
								<dd>{{ genderLabel(character.gender) }}</dd>
							</div>
							<div v-if="character.age != null" :class="$style.specBox">
								<dt>{{ i18n.ts._moonArchive.age }}</dt>
								<dd>{{ character.age }}{{ i18n.ts._moonArchive.ageUnit }}</dd>
							</div>
							<div v-if="character.heightCm != null" :class="$style.specBox">
								<dt>{{ i18n.ts._moonArchive.heightCm }}</dt>
								<dd>{{ character.heightCm }} cm</dd>
							</div>
							<div v-if="character.weightKg != null" :class="$style.specBox">
								<dt>{{ i18n.ts._moonArchive.weightKg }}</dt>
								<dd>{{ character.weightKg }} kg</dd>
							</div>
							<div v-if="birthdayText" :class="$style.specBox">
								<dt>{{ i18n.ts._moonArchive.birthday }}</dt>
								<dd>
									{{ birthdayText }}
									<i v-if="character.showBirthdayOnCalendar" class="ti ti-calendar" :title="i18n.ts._moonArchive.showBirthdayOnCalendar"></i>
									<i v-if="character.notifyBirthday" class="ti ti-bell" :title="i18n.ts._moonArchive.notifyBirthday"></i>
								</dd>
							</div>
							<div v-if="zodiacText" :class="$style.specBox">
								<dt>{{ i18n.ts._moonArchive.zodiac }}</dt>
								<dd>{{ zodiacText }}</dd>
							</div>
						</dl>

						<div v-if="character.owner" :class="$style.ownerLine">
							<MkA :to="`/@${character.owner.username}/characters`" class="_link">
								<i class="ti ti-users"></i> {{ character.owner.name || `@${character.owner.username}` }}
							</MkA>
						</div>
					</div>
				</div>

				<div v-if="character.profileFields.length > 0" :class="$style.section">
					<div :class="$style.sectionTitle">{{ i18n.ts._moonArchive.profileFields }}</div>
					<dl :class="$style.profileGrid">
						<div v-for="(pf, idx) in character.profileFields" :key="idx" :class="$style.profileItem">
							<dt :class="$style.profileKey">{{ pf.key }}</dt>
							<dd :class="$style.profileVal">{{ pf.value }}</dd>
						</div>
					</dl>
				</div>

				<div v-if="character.bioMarkdown" :class="$style.section">
					<div :class="$style.sectionTitle">{{ i18n.ts._moonArchive.bioMarkdown }}</div>
					<MoonRichText :text="character.bioMarkdown"/>
				</div>

				<!-- CW-style Spoiler Memo -->
				<div v-if="character.spoilerBody" :class="$style.section">
					<div :class="$style.cwBox">
						<div :class="$style.cwHeader">
							<div :class="$style.cwNotice">
								<i class="ti ti-alert-triangle"></i>
								<span>{{ character.spoilerNotice || i18n.ts._moonArchive.spoilerMemoSection }}</span>
							</div>
							<MkButton inline @click="spoilerOpen = !spoilerOpen">
								<i class="ti" :class="spoilerOpen ? 'ti-eye-off' : 'ti-eye'"></i>
								{{ spoilerOpen ? i18n.ts._moonArchive.spoilerHideBtn : i18n.ts._moonArchive.spoilerRevealBtn }}
							</MkButton>
						</div>
						<div v-if="spoilerOpen" :class="$style.cwBody">
							<MoonRichText :text="character.spoilerBody"/>
						</div>
					</div>
				</div>

				<div v-if="character.detailFiles.length > 0" :class="$style.section">
					<div :class="$style.sectionTitle">{{ i18n.ts._moonArchive.detailImages }}</div>
					<div :class="$style.detailGallery">
						<div v-for="df in character.detailFiles" :key="df.id" :class="$style.detailGalleryItem">
							<button
								v-if="df.isSensitive && !revealedFileIds.has(df.id)"
								type="button"
								class="_button"
								:class="$style.spoilerCoverBtn"
								@click="revealImage(df.id)"
							>
								<img :src="df.thumbnailUrl ?? df.url" :alt="df.name" loading="lazy" :class="[$style.detailGalleryImg, $style.detailBlurred]"/>
								<span :class="$style.spoilerOverlay">
									<i class="ti ti-eye-off" style="font-size: 1.5em;"></i>
									<strong>{{ i18n.ts._moonArchive.spoilerImageHidden }}</strong>
									<span :class="$style.spoilerSub">{{ i18n.ts._moonArchive.clickToReveal }}</span>
								</span>
							</button>
							<template v-else>
								<button type="button" class="_button" :class="$style.detailGalleryLink" @click="openDetailLightbox(df)">
									<img :src="df.thumbnailUrl ?? df.url" :alt="df.name" loading="lazy" :class="$style.detailGalleryImg"/>
								</button>
								<button
									v-if="df.isSensitive"
									type="button"
									class="_button"
									:class="$style.rehideBtn"
									@click="hideImage(df.id)"
								>
									<i class="ti ti-eye-off"></i> {{ i18n.ts._moonArchive.hideAgain }}
								</button>
							</template>
						</div>
					</div>
				</div>

				<MkFolder v-if="character.memo && isOwner" :class="$style.section">
					<template #label>{{ i18n.ts._moonArchive.privateMemo }}</template>
					<p :class="$style.memoText" class="_selectable">{{ character.memo }}</p>
				</MkFolder>

				<div v-if="character.clips && character.clips.length > 0" :class="$style.section">
					<div :class="$style.sectionTitle">{{ i18n.ts._moonArchive.relatedClipLabel }}</div>
					<div :class="$style.links">
						<MkA v-for="cl in character.clips" :key="cl.id" :to="`/clips/${cl.id}`" class="_link">
							<i class="ti ti-paperclip"></i> {{ cl.name }}
							<span v-if="!cl.isPublic" style="opacity: 0.7;">({{ i18n.ts._moonArchive.visibilityPrivate }})</span>
						</MkA>
					</div>
				</div>

				<div v-if="character.externalUrls.length > 0" :class="$style.links">
					<a v-for="(u, i) in character.externalUrls" :key="i" :href="u.url" target="_blank" rel="noopener noreferrer" class="_link">
						<i class="ti ti-external-link"></i> {{ u.label || u.url }}
					</a>
				</div>

				<div :class="$style.cardFooter">
					<div :class="$style.tagBar">
						<MkA
							v-for="t in character.tags"
							:key="t.id"
							:to="character.owner ? `/@${character.owner.username}/archive-tags?tag=${t.id}` : `/moon/tags?tag=${t.id}`"
							:class="$style.tagChip"
						>
							#{{ t.name }}
						</MkA>
					</div>
					<MkA :to="isOwner ? '/moon/characters' : (character.owner ? `/@${character.owner.username}/characters` : '/moon/characters')" class="_link">
						<i class="ti ti-arrow-left"></i> {{ i18n.ts._moonArchive.backToList }}
					</MkA>
				</div>
			</article>

			<!-- Relational table of linked TRPG sessions -->
			<section class="_panel" :class="$style.sessionsSection">
				<h3 :class="$style.sessionsHeading">
					<i class="ti ti-notebook"></i> {{ i18n.ts._moonArchive.characterSessionsTitle }} ({{ character.sessions.length }})
				</h3>
				<div v-if="character.sessions.length === 0" :class="$style.emptySmall">
					{{ i18n.ts._moonArchive.noLinkedSessions }}
				</div>
				<div v-else :class="$style.tableWrap">
					<table :class="$style.table">
						<thead>
							<tr>
								<th>{{ i18n.ts._moonArchive.tableDate }}</th>
								<th>{{ i18n.ts._moonArchive.tableTitle }}</th>
								<th>{{ i18n.ts._moonArchive.system }}</th>
								<th>{{ i18n.ts._moonArchive.tableResult }}</th>
								<th>GM / KP</th>
							</tr>
						</thead>
						<tbody>
							<tr v-for="s in character.sessions" :key="s.id">
								<td :class="$style.tdNowrap">{{ formatMoonSessionDateRange(s) }}</td>
								<td :class="$style.tdTitle">
									<MkA :to="`/moon/sessions/${s.id}`" :class="$style.tableTitleLink">
										<img v-if="s.coverFile" :src="s.coverFile.thumbnailUrl ?? s.coverFile.url" :alt="s.scenarioTitle" loading="lazy" :class="$style.tableThumb"/>
										<span>{{ s.scenarioTitle }}</span>
									</MkA>
								</td>
								<td :class="$style.tdNowrap">
									<span v-if="s.system" :class="$style.badgeSystem">{{ s.system }}</span>
								</td>
								<td>{{ s.outcome || '' }}</td>
								<td>{{ [s.kp, s.skp ? `SKP:${s.skp}` : ''].filter(Boolean).join(' / ') }}</td>
							</tr>
						</tbody>
					</table>
				</div>
			</section>

			<!-- Linked Cushion Memos (max 20) -->
			<MoonLinkedCushionsBox targetType="character" :targetId="character.id" :isOwner="isOwner"/>
		</div>
	</div>
	</MoonThemeScope>
	<MoonImageLightbox v-model:open="lightboxOpen" :images="lightboxImages" :initialIndex="lightboxIndex"/>
</PageWithHeader>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue';
import MkButton from '@/components/MkButton.vue';
import MkFolder from '@/components/MkFolder.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { copyToClipboard } from '@/utility/copy-to-clipboard.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { definePage } from '@/page.js';
import MoonArchiveNav from './MoonArchiveNav.vue';
import MoonThemeScope from './MoonThemeScope.vue';
import MoonRichText from './MoonRichText.vue';
import MoonImageLightbox from './MoonImageLightbox.vue';
import MoonLinkedCushionsBox from './MoonLinkedCushionsBox.vue';
import { formatMoonArcanaLabel, formatMoonBirthday, formatMoonSessionDateRange, getWesternZodiac } from './types.js';
import type {
	MoonArchiveVisibility,
	MoonCharacterAlignment,
	MoonCharacterGender,
	MoonCharacterStatus,
	MoonPackedCharacterDetail,
	MoonPackedCoverFile,
	MoonPackedTag,
} from './types.js';

const props = defineProps<{
	characterId: string;
}>();

const loading = ref(true);
const character = ref<MoonPackedCharacterDetail | null>(null);
const activeProfileIndex = ref(0);
const revealedFileIds = ref<Set<string>>(new Set());
const spoilerOpen = ref(false);
const lightboxOpen = ref(false);
const lightboxImages = ref<MoonPackedCoverFile[]>([]);
const lightboxIndex = ref(0);
const isOwner = computed(() => $i != null && character.value != null && character.value.userId === $i.id);

const allProfileImages = computed<MoonPackedCoverFile[]>(() => {
	if (!character.value) return [];
	return [
		...(character.value.avatarFile ? [character.value.avatarFile] : []),
		...(character.value.profileFiles ?? []),
	];
});

const activeProfileImage = computed(() => allProfileImages.value[activeProfileIndex.value] ?? allProfileImages.value[0] ?? null);

function openLightbox(images: MoonPackedCoverFile[], index: number) {
	if (images.length === 0) return;
	lightboxImages.value = images;
	lightboxIndex.value = index;
	lightboxOpen.value = true;
}

function openDetailLightbox(target: MoonPackedCoverFile) {
	const visibleDetails = (character.value?.detailFiles ?? [])
		.filter(f => !f.isSensitive || revealedFileIds.value.has(f.id));
	const idx = visibleDetails.findIndex(f => f.id === target.id);
	openLightbox(visibleDetails.length > 0 ? visibleDetails : [target], Math.max(0, idx));
}

function revealImage(id: string) {
	const next = new Set(revealedFileIds.value);
	next.add(id);
	revealedFileIds.value = next;
}

function hideImage(id: string) {
	const next = new Set(revealedFileIds.value);
	next.delete(id);
	revealedFileIds.value = next;
}

const birthdayText = computed(() => character.value ? formatMoonBirthday(character.value.birthdayMonth, character.value.birthdayDay, character.value.birthdayYear) : '');

const zodiacText = computed(() => {
	if (!character.value) return '';
	const z = getWesternZodiac(character.value.birthdayMonth, character.value.birthdayDay);
	return z ? `${z.symbol} ${i18n.ts._moonArchive[z.key]}` : '';
});

function copyThemeColor() {
	if (!character.value?.themeColor) return;
	copyToClipboard(character.value.themeColor);
	os.success();
}

const hasSpecs = computed(() => Boolean(
	character.value && (
		character.value.gender
		|| character.value.age != null
		|| character.value.heightCm != null
		|| character.value.weightKg != null
		|| birthdayText.value
	),
));

const arcanaLabel = computed(() => character.value
	? formatMoonArcanaLabel(character.value.arcana, character.value.arcanaPosition, i18n.ts._moonArchive.arcanaUpright, i18n.ts._moonArchive.arcanaReversed)
	: '',
);

const heroStyle = computed(() => {
	const color = character.value?.themeColor;
	return color ? { '--moon-char-color': color } : {};
});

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

async function fetchCharacter() {
	loading.value = true;
	try {
		character.value = await (misskeyApi as any)('moon/archive/characters/show', { id: props.characterId }) as MoonPackedCharacterDetail;
	} catch {
		character.value = null;
	} finally {
		loading.value = false;
	}
}

async function openEdit() {
	if (!character.value || !isOwner.value) return;
	const tags = await (misskeyApi as any)('moon/archive/tags/list', {}) as MoonPackedTag[];
	const { dispose } = await os.popupAsyncWithDialog(import('./character-editor-dialog.vue').then(x => x.default), {
		character: character.value,
		tags,
	}, {
		saved: () => {
			fetchCharacter();
		},
		closed: () => dispose(),
	});
}

watch(() => props.characterId, () => {
	activeProfileIndex.value = 0;
	spoilerOpen.value = false;
	revealedFileIds.value = new Set();
	fetchCharacter();
});

onMounted(() => {
	fetchCharacter();
});

const headerActions = computed(() => isOwner.value ? [{
	icon: 'ti ti-pencil',
	text: i18n.ts.edit,
	handler: openEdit,
}] : []);

definePage(() => ({
	title: character.value ? character.value.name : i18n.ts._moonArchive.charactersTitle,
	icon: 'ti ti-user',
}));
</script>

<style lang="scss" module>
.empty {
	padding: 32px;
	text-align: center;
	opacity: 0.75;
	border-radius: 12px;
}

.emptySmall {
	padding: 18px;
	text-align: center;
	opacity: 0.7;
}

.heroCard {
	border-radius: 14px;
	overflow: hidden;
}

.colorAccentBar {
	height: 8px;
	background: var(--moon-char-color, var(--MI_THEME-accent));
}

.heroLayout {
	display: flex;
	gap: 24px;
	padding: 22px;
	align-items: flex-start;
	flex-wrap: wrap;
}

.portraitColumn {
	display: flex;
	flex-direction: column;
	gap: 8px;
	max-width: 340px;
	flex-shrink: 0;
}

.portraitBtn {
	padding: 0;
	border-radius: 14px;
	overflow: hidden;
	background: var(--MI_THEME-bg);
	border: 2px solid var(--moon-char-color, var(--MI_THEME-divider));
	display: inline-flex;
	align-items: center;
	justify-content: center;
	cursor: zoom-in;
}

.portraitPlaceholder {
	width: 220px;
	max-width: 100%;
	aspect-ratio: 4 / 5;
	border-radius: 14px;
	overflow: hidden;
	background: var(--MI_THEME-bg);
	border: 2px solid var(--moon-char-color, var(--MI_THEME-divider));
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 3.5em;
	color: inherit;
	opacity: 0.5;
}

.portraitImg {
	display: block;
	width: auto;
	height: auto;
	max-width: 100%;
	max-height: 440px;
	object-fit: contain;
}

.profileThumbRow {
	display: flex;
	gap: 6px;
	flex-wrap: wrap;
}

.profileThumbBtn {
	width: 54px;
	height: 54px;
	padding: 0;
	border-radius: 8px;
	overflow: hidden;
	border: 2px solid var(--MI_THEME-divider);
	opacity: 0.72;
}

.profileThumbBtnActive {
	border-color: var(--moon-char-color, var(--MI_THEME-accent));
	opacity: 1;
}

.profileThumbImg {
	width: 100%;
	height: 100%;
	object-fit: cover;
	object-position: center top;
	display: block;
}

.heroInfo {
	flex: 1;
	min-width: 240px;
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.badges, .traitBadges {
	display: flex;
	gap: 6px;
	flex-wrap: wrap;
}

.badgeSystem, .badgeStatus, .visBadge, .badgeAlign, .badgeArcana {
	font-size: 0.8em;
	padding: 3px 10px;
	border-radius: 6px;
	background: var(--MI_THEME-accentedBg);
	display: inline-flex;
	align-items: center;
	gap: 4px;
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

.ruby {
	font-size: 0.84em;
	opacity: 0.72;
}

.name {
	margin: 0;
	font-size: 1.65em;
}

.summary {
	margin: 0;
	opacity: 0.9;
}

.colorChipRow {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	padding: 6px 11px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	align-self: flex-start;
	font-size: 0.88em;
}

.colorSwatch {
	width: 18px;
	height: 18px;
	border-radius: 5px;
	border: 1px solid var(--MI_THEME-divider);
}

.nameRow {
	display: flex;
	align-items: center;
	gap: 10px;
	flex-wrap: wrap;
}

.charIconBtn {
	width: 48px;
	height: 48px;
	border-radius: 50%;
	overflow: hidden;
	border: 2px solid var(--moon-char-color, var(--MI_THEME-accent));
	background: var(--MI_THEME-bg);
	padding: 0;
	flex-shrink: 0;
	cursor: pointer;
}

.charIconImg {
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
}

.colorLabel {
	opacity: 0.78;
}

.colorCode {
	font-family: monospace;
	font-weight: 700;
}

.specsGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
	gap: 8px;
	margin: 4px 0 0;
}

.specBox {
	padding: 8px 10px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);

	> dt {
		font-size: 0.75em;
		opacity: 0.7;
		font-weight: 700;
	}

	> dd {
		margin: 2px 0 0;
		font-weight: 700;
		font-size: 0.96em;
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
}

.ownerLine {
	font-size: 0.85em;
	opacity: 0.8;
	margin-top: 2px;
}

.section {
	padding: 14px 22px;
	border-top: 1px solid var(--MI_THEME-divider);
}

.sectionTitle {
	font-size: 0.82em;
	font-weight: 700;
	opacity: 0.72;
	margin-bottom: 10px;
}

.profileGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
	gap: 10px;
	margin: 0;
}

.profileItem {
	padding: 8px 12px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
}

.profileKey {
	font-size: 0.76em;
	opacity: 0.7;
	font-weight: 700;
}

.profileVal {
	margin: 2px 0 0;
	font-size: 0.95em;
	word-break: break-word;
}

.cwBox {
	padding: 12px 14px;
	border-radius: 10px;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.cwHeader {
	display: flex;
	justify-content: space-between;
	align-items: center;
	flex-wrap: wrap;
	gap: 10px;
}

.cwNotice {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	font-weight: 700;
}

.cwBody {
	padding-top: 10px;
	border-top: 1px dashed var(--MI_THEME-divider);
}

.mdBody {
	line-height: 1.7;
	word-break: break-word;

	:global(.moon-md-table-wrap) {
		overflow-x: auto;
		margin: 10px 0;
	}

	:global(table) {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.92em;
	}

	:global(th), :global(td) {
		border: 1px solid var(--MI_THEME-divider);
		padding: 7px 11px;
	}

	:global(th) {
		background: var(--MI_THEME-bg);
		font-weight: 700;
	}

	:global(blockquote) {
		margin: 8px 0;
		padding: 6px 12px;
		border-left: 4px solid var(--moon-char-color, var(--MI_THEME-accent));
		background: var(--MI_THEME-bg);
	}

	:global(code) {
		padding: 1px 5px;
		border-radius: 4px;
		background: var(--MI_THEME-bg);
	}
}

.detailGallery {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
	gap: 10px;
}

.detailGalleryItem {
	position: relative;
	display: block;
	overflow: hidden;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
}

.detailGalleryLink {
	display: block;
	width: 100%;
	padding: 0;
	cursor: zoom-in;
}

.detailGalleryImg {
	width: 100%;
	aspect-ratio: 16 / 10;
	object-fit: cover;
	display: block;
}

.detailBlurred {
	filter: blur(22px);
	transform: scale(1.1);
}

.spoilerCoverBtn {
	position: relative;
	display: block;
	width: 100%;
	padding: 0;
	overflow: hidden;
}

.spoilerOverlay {
	position: absolute;
	inset: 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 4px;
	padding: 12px;
	background: rgba(0, 0, 0, 0.56);
	color: #fff;
	font-size: 0.85em;
	text-align: center;
}

.spoilerSub {
	font-size: 0.88em;
	opacity: 0.85;
}

.rehideBtn {
	position: absolute;
	top: 6px;
	right: 6px;
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 3px 8px;
	border-radius: 6px;
	background: rgba(0, 0, 0, 0.68);
	color: #fff;
	font-size: 0.78em;
}

.memoText {
	margin: 0;
	white-space: pre-wrap;
}

.links {
	padding: 12px 22px;
	border-top: 1px solid var(--MI_THEME-divider);
	display: flex;
	flex-wrap: wrap;
	gap: 12px;
}

.cardFooter {
	padding: 12px 22px;
	border-top: 1px solid var(--MI_THEME-divider);
	display: flex;
	justify-content: space-between;
	align-items: center;
	flex-wrap: wrap;
	gap: 10px;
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
	color: inherit;
	text-decoration: none;

	&:hover {
		border-color: var(--MI_THEME-accent);
	}
}

.sessionsSection {
	padding: 18px 20px;
	border-radius: 14px;
}

.sessionsHeading {
	margin: 0 0 12px;
	font-size: 1.05em;
}

.tableWrap {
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
	min-width: 180px;
	font-weight: 600;
}

.tableTitleLink {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	color: inherit;
	text-decoration: none;

	&:hover {
		text-decoration: underline;
	}
}

.tableThumb {
	width: 44px;
	height: 26px;
	object-fit: cover;
	border-radius: 4px;
	flex-shrink: 0;
}
</style>
