<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :actions="headerActions">
	<div class="_spacer" style="--MI_SPACER-w: 940px;">
		<div v-if="loading" :class="$style.empty">{{ i18n.ts.loading }}</div>
		<div v-else-if="!character" :class="$style.empty" class="_panel">
			{{ i18n.ts._moonArchive.characterNotFound }}
		</div>
		<div v-else class="_gaps_m">
			<article class="_panel" :class="$style.heroCard" :style="heroStyle">
				<div :class="$style.heroBanner" :style="bannerStyle">
					<div :class="$style.heroOverlay"></div>
				</div>
				<div :class="$style.heroContent">
					<a
						v-if="character.avatarFile"
						:href="character.avatarFile.url"
						target="_blank"
						rel="noopener noreferrer"
						:class="$style.avatarLink"
					>
						<img :src="character.avatarFile.url" :alt="character.name" :class="$style.avatarImg"/>
					</a>
					<div v-else :class="$style.avatarPlaceholder" :style="{ background: character.themeColor || 'var(--MI_THEME-accent)' }">
						<i class="ti ti-user"></i>
					</div>

					<div :class="$style.heroInfo">
						<div :class="$style.badges">
							<span v-if="character.system" :class="$style.badgeSystem">{{ character.system }}</span>
							<span :class="$style.badgeStatus">{{ statusLabel(character.status) }}</span>
							<span :class="$style.visBadge">{{ visibilityLabel(character.visibility) }}</span>
						</div>
						<div v-if="character.ruby" :class="$style.ruby">{{ character.ruby }}</div>
						<h2 :class="$style.name">{{ character.name }}</h2>
						<p v-if="character.summary" :class="$style.summary">{{ character.summary }}</p>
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

				<div v-if="renderedBio" :class="$style.section">
					<div :class="$style.sectionTitle">{{ i18n.ts._moonArchive.bioMarkdown }}</div>
					<!-- eslint-disable-next-line vue/no-v-html -->
					<div :class="$style.mdBody" v-html="renderedBio"></div>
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
								<a :href="df.url" target="_blank" rel="noopener noreferrer" :class="$style.detailGalleryLink">
									<img :src="df.thumbnailUrl ?? df.url" :alt="df.name" loading="lazy" :class="$style.detailGalleryImg"/>
								</a>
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
					<p :class="$style.memoText">{{ character.memo }}</p>
				</MkFolder>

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
		</div>
	</div>
</PageWithHeader>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import MkFolder from '@/components/MkFolder.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { definePage } from '@/page.js';
import { renderMoonMarkdown } from './markdown-lite.js';
import { formatMoonSessionDateRange } from './types.js';
import type {
	MoonArchiveVisibility,
	MoonCharacterStatus,
	MoonPackedCharacterDetail,
	MoonPackedTag,
} from './types.js';

const props = defineProps<{
	characterId: string;
}>();

const loading = ref(true);
const character = ref<MoonPackedCharacterDetail | null>(null);
const revealedFileIds = ref<Set<string>>(new Set());
const isOwner = computed(() => $i != null && character.value != null && character.value.userId === $i.id);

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

const renderedBio = computed(() => renderMoonMarkdown(character.value?.bioMarkdown));

const heroStyle = computed(() => {
	const color = character.value?.themeColor;
	return color ? { '--moon-char-color': color } : {};
});

const bannerStyle = computed(() => {
	const bg = character.value?.backgroundFile?.url;
	const color = character.value?.themeColor;
	if (bg) {
		return { backgroundImage: `url(${bg})` };
	}
	if (color) {
		return { background: `linear-gradient(135deg, ${color}, rgba(20, 20, 30, 0.85))` };
	}
	return {};
});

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
	border-top: 4px solid var(--moon-char-color, var(--MI_THEME-accent));
}

.heroBanner {
	position: relative;
	height: 170px;
	background-size: cover;
	background-position: center;
	background-color: var(--MI_THEME-accentedBg);
}

.heroOverlay {
	position: absolute;
	inset: 0;
	background: linear-gradient(to top, rgba(0, 0, 0, 0.55), transparent 60%);
}

.heroContent {
	display: flex;
	align-items: flex-end;
	gap: 18px;
	padding: 0 22px 16px;
	margin-top: -54px;
	position: relative;
	flex-wrap: wrap;
}

.avatarLink, .avatarPlaceholder {
	width: 112px;
	height: 112px;
	border-radius: 16px;
	overflow: hidden;
	border: 4px solid var(--MI_THEME-panel);
	background: var(--MI_THEME-bg);
	flex-shrink: 0;
	display: flex;
	align-items: center;
	justify-content: center;
	color: #fff;
	font-size: 2.4em;
}

.avatarImg {
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
}

.heroInfo {
	flex: 1;
	min-width: 220px;
	padding-top: 58px;
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.badges {
	display: flex;
	gap: 6px;
	flex-wrap: wrap;
}

.badgeSystem, .badgeStatus, .visBadge {
	font-size: 0.76em;
	padding: 2px 9px;
	border-radius: 6px;
	background: var(--MI_THEME-accentedBg);
}

.badgeSystem {
	background: rgba(46, 160, 67, 0.22);
}

.ruby {
	font-size: 0.8em;
	opacity: 0.72;
}

.name {
	margin: 0;
	font-size: 1.5em;
}

.summary {
	margin: 2px 0 0;
	opacity: 0.88;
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
