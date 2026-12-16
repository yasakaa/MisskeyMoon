<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :actions="headerActions">
	<MoonThemeScope :ownerId="cushion?.userId" :isOwner="isOwner">
	<div class="_spacer _gaps" style="--MI_SPACER-w: 1120px;">
		<MoonArchiveNav
			active="cushions"
			:username="cushion?.owner && !isOwner ? cushion.owner.username : undefined"
		/>

		<div v-if="loading" class="_panel" :class="$style.empty">{{ i18n.ts.loading }}</div>
		<div v-else-if="!cushion" class="_panel" :class="$style.empty">
			{{ i18n.ts._moonArchive.cushionNotFound }}
		</div>

		<div v-else class="_gaps">
			<article class="_panel" :class="$style.card">
				<!-- Header Meta -->
				<div :class="$style.headRow">
					<span
						:class="[
							$style.modeBadge,
							cushion.accessMode === 'password'
								? $style.modePassword
								: cushion.accessMode === 'private'
									? $style.modePrivate
									: $style.modePublic,
						]"
					>
						<i class="ti" :class="modeIcon"></i> {{ modeLabel }}
					</span>
					<span v-if="cushion.mediaCount > 0" :class="$style.metaChip">
						<i class="ti ti-photo-video"></i> {{ cushion.mediaCount }}
					</span>
					<span :class="$style.dateText">
						<MkTime :time="cushion.createdAt" mode="detail"/>
					</span>
				</div>

				<h1 :class="$style.title" class="_selectable">{{ cushion.title }}</h1>

				<div v-if="cushion.owner" :class="$style.ownerRow">
					<MkA :to="`/@${cushion.owner.username}/cushions`" class="_link">
						<i class="ti ti-shield-lock"></i> {{ cushion.owner.name || `@${cushion.owner.username}` }}
					</MkA>
				</div>

				<!-- Caution Banner (masked until revealed/unlocked!) -->
				<MkInfo v-if="displayedCautionText" warn>
					{{ displayedCautionText }}
				</MkInfo>

				<!-- Password Gate (non-owner locked OR owner testing password prompt) -->
				<div v-if="cushion.accessMode === 'password' && (!cushion.unlocked || previewAsGuest)" :class="$style.gateBox">
					<div :class="$style.gateTitle">
						<i class="ti ti-lock"></i> {{ i18n.ts._moonArchive.cushionPasswordGateTitle }}
					</div>
					<div v-if="isOwner && previewAsGuest" :class="$style.gateSubNote">
						{{ i18n.ts._moonArchive.cushionTestingAsGuestNote }}
					</div>
					<div v-if="cushion.passwordHint" :class="$style.hintLine" class="_selectable">
						<strong>{{ i18n.ts._moonArchive.cushionPasswordHintLabel }}:</strong> {{ cushion.passwordHint }}
					</div>
					<form :class="$style.pwForm" @submit.prevent="unlockWithPassword">
						<MkInput v-model="passwordInput" type="password" :placeholder="i18n.ts._moonArchive.cushionPasswordInputPlaceholder" style="flex: 1; min-width: 180px;"/>
						<MkButton primary :disabled="unlocking || !passwordInput.trim()" type="submit">
							<i class="ti ti-lock-open"></i> {{ unlocking ? i18n.ts.loading : i18n.ts._moonArchive.cushionUnlockBtn }}
						</MkButton>
					</form>
					<div v-if="passwordError" :class="$style.errorMsg">
						<i class="ti ti-alert-circle"></i> {{ passwordError }}
					</div>
					<MkButton v-if="isOwner && previewAsGuest" inline @click="exitGuestPreview">
						{{ i18n.ts._moonArchive.cushionExitGuestPreviewBtn }}
					</MkButton>
				</div>

				<!-- One-Cushion Confirmation Gate (public or unlocked owner) -->
				<div v-else-if="!revealed" :class="$style.gateBox">
					<div :class="$style.gateTitle">
						<i class="ti" :class="cushion.accessMode === 'password' ? 'ti-lock' : 'ti-shield-check'"></i>
						{{ cushion.accessMode === 'password' ? i18n.ts._moonArchive.cushionPasswordGateTitle : i18n.ts._moonArchive.cushionOneCushionGateTitle }}
					</div>
					<div v-if="isOwner && cushion.accessMode === 'password'" :class="$style.gateSubNote">
						{{ i18n.ts._moonArchive.cushionOwnerBypassNote }}
					</div>
					<div v-if="isOwner && cushion.accessMode === 'password' && cushion.passwordHint" :class="$style.hintLine" class="_selectable">
						<strong>{{ i18n.ts._moonArchive.cushionPasswordHintLabel }}:</strong> {{ cushion.passwordHint }}
					</div>
					<div class="_buttons" :class="$style.gateActions">
						<MkButton primary rounded @click="revealed = true">
							<i class="ti ti-eye"></i> {{ i18n.ts._moonArchive.cushionRevealBtn }}
						</MkButton>
						<MkButton v-if="isOwner && cushion.accessMode === 'password'" rounded @click="startGuestPreview">
							<i class="ti ti-key"></i> {{ i18n.ts._moonArchive.cushionTestPasswordBtn }}
						</MkButton>
					</div>
				</div>

				<!-- Revealed Body + Inline Media & Video -->
				<div v-else :class="$style.bodyArea" class="_gaps">
					<div :class="$style.bodyTopBar">
						<span :class="$style.openedBadge">
							<i class="ti ti-eye"></i> {{ i18n.ts._moonArchive.cushionRevealedBadge }}
						</span>
						<MkButton inline @click="revealed = false">
							<i class="ti ti-eye-off"></i> {{ i18n.ts._moonArchive.cushionHideBtn }}
						</MkButton>
					</div>

					<MoonRichText
						:text="cushion.bodyMarkdown"
						:mediaFiles="cushion.mediaFiles"
						:allowVideoEmbeds="true"
						:revealedSensitiveIds="revealedSensitiveIds"
						@revealSensitive="revealSensitive"
						@openImage="file => openLightboxForFile(file)"
					/>

					<!-- Unreferenced attachments (uploaded but not explicitly placed via [media:ID]) -->
					<div v-if="unreferencedMediaFiles.length > 0" :class="$style.extraMediaSection">
						<div :class="$style.sectionTitle">{{ i18n.ts._moonArchive.cushionAttachedMedia }}</div>
						<div :class="$style.extraMediaGrid">
							<div v-for="mf in unreferencedMediaFiles" :key="mf.id" :class="$style.extraMediaItem">
								<button
									v-if="mf.isSensitive && !revealedSensitiveIds.has(mf.id)"
									type="button"
									class="_button"
									:class="$style.sensitiveCover"
									@click="revealSensitive(mf.id)"
								>
									<i class="ti ti-eye-off"></i> {{ i18n.ts._moonArchive.hiddenImageLabel }}
								</button>
								<video
									v-else-if="mf.type.startsWith('video/')"
									:src="mf.url"
									controls
									playsinline
									preload="metadata"
									:class="$style.extraVideo"
								></video>
								<button
									v-else
									type="button"
									class="_button"
									:class="$style.extraImgBtn"
									@click="openLightboxForFile(mf)"
								>
									<img :src="mf.thumbnailUrl ?? mf.url" :alt="mf.name" loading="lazy" :class="$style.extraImg"/>
								</button>
							</div>
						</div>
					</div>
				</div>

				<!-- Action Footer -->
				<div class="_buttons" :class="$style.actionBar">
					<MkButton v-if="cushion.accessMode !== 'private'" inline primary @click="shareAsNote">
						<i class="ti ti-pencil-plus"></i> {{ i18n.ts._moonArchive.cushionShareNoteBtn }}
					</MkButton>
					<MkButton v-if="cushion.accessMode !== 'private'" inline @click="copyUrl">
						<i class="ti ti-link"></i> {{ i18n.ts.copyLink }}
					</MkButton>
					<MkButton v-if="isOwner" inline @click="openEdit">
						<i class="ti ti-pencil"></i> {{ i18n.ts.edit }}
					</MkButton>
					<MkButton v-if="isOwner" inline danger @click="deleteThis">
						<i class="ti ti-trash"></i> {{ i18n.ts.delete }}
					</MkButton>
				</div>
			</article>

			<!-- Linked Sessions & Characters -->
			<section v-if="cushion.linkedSessions.length > 0 || cushion.linkedCharacters.length > 0" class="_panel" :class="$style.linksCard">
				<div :class="$style.sectionTitle">{{ i18n.ts._moonArchive.cushionLinkedTargets }}</div>
				<div :class="$style.targetChipGrid">
					<MkA
						v-for="s in cushion.linkedSessions"
						:key="`s-${s.id}`"
						:to="`/moon/sessions/${s.id}`"
						class="_link"
						:class="$style.targetChip"
					>
						<i class="ti" :class="s.entryType === 'memo' ? 'ti-calendar-event' : 'ti-notebook'"></i>
						<span>{{ s.scenarioTitle }}</span>
						<span v-if="s.system" :class="$style.targetSub">{{ s.system }}</span>
					</MkA>
					<MkA
						v-for="ch in cushion.linkedCharacters"
						:key="`c-${ch.id}`"
						:to="`/moon/characters/${ch.id}`"
						class="_link"
						:class="$style.targetChip"
					>
						<img
							v-if="ch.avatarUrl"
							:src="ch.avatarUrl"
							:alt="ch.name"
							width="22"
							height="22"
							:class="$style.targetAvatar"
						/>
						<i v-else class="ti ti-user"></i>
						<span>{{ ch.name }}</span>
					</MkA>
				</div>
			</section>
		</div>
	</div>
	</MoonThemeScope>

	<MoonImageLightbox
		v-model:open="lightboxOpen"
		:images="lightboxImages"
		:initialIndex="lightboxIndex"
	/>
</PageWithHeader>
</template>

<script lang="ts" setup>
// NOTE: Do NOT call `useCssModule()` in Misskey SFCs — `rollup-plugin-unwind-css-module-class-name`
// strips `__cssModules` when `$style` is shadowed in `<script setup>` (see `pages/qr.show.vue`).
import { computed, onMounted, ref, watch } from 'vue';
import MkButton from '@/components/MkButton.vue';
import MkInput from '@/components/MkInput.vue';
import MkInfo from '@/components/MkInfo.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { copyToClipboard } from '@/utility/copy-to-clipboard.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { definePage } from '@/page.js';
import { mainRouter } from '@/router.js';
import MoonArchiveNav from './MoonArchiveNav.vue';
import MoonThemeScope from './MoonThemeScope.vue';
import MoonRichText from './MoonRichText.vue';
import MoonImageLightbox from './MoonImageLightbox.vue';
import { buildCushionNoteShareText, isMediaInsertedInCushionBody, unwrapCushionInlineSpoilers } from './types.js';
import type { MoonPackedCoverFile, MoonPackedCushionDetail } from './types.js';

const props = defineProps<{
	cushionId: string;
}>();

const loading = ref(false);
const cushion = ref<MoonPackedCushionDetail | null>(null);
const revealed = ref(false);
const previewAsGuest = ref(false);
const passwordInput = ref('');
const unlocking = ref(false);
const passwordError = ref('');
const revealedSensitiveIds = ref<Set<string>>(new Set());

const lightboxOpen = ref(false);
const lightboxImages = ref<MoonPackedCoverFile[]>([]);
const lightboxIndex = ref(0);

const isOwner = computed(() => $i != null && cushion.value != null && cushion.value.userId === $i.id);
const isBodyVisible = computed(() => Boolean(cushion.value?.unlocked && revealed.value && !previewAsGuest.value));
const displayedCautionText = computed(() => {
	if (!cushion.value) return '';
	if (isBodyVisible.value) {
		const raw = cushion.value.cautionRawText ?? cushion.value.cautionText ?? '';
		return unwrapCushionInlineSpoilers(raw);
	}
	return cushion.value.cautionText ?? '';
});

const modeLabel = computed(() => {
	switch (cushion.value?.accessMode) {
		case 'password': return i18n.ts._moonArchive.cushionAccessPassword;
		case 'private': return i18n.ts._moonArchive.cushionAccessPrivate;
		default: return i18n.ts._moonArchive.cushionAccessPublic;
	}
});

const modeIcon = computed(() => {
	switch (cushion.value?.accessMode) {
		case 'password': return 'ti-lock';
		case 'private': return 'ti-eye-off';
		default: return 'ti-shield-check';
	}
});

const unreferencedMediaFiles = computed(() => {
	if (!cushion.value || !cushion.value.unlocked) return [];
	const body = cushion.value.bodyMarkdown ?? '';
	return cushion.value.mediaFiles.filter(f => !isMediaInsertedInCushionBody(body, f.id));
});

function revealSensitive(id: string) {
	const next = new Set(revealedSensitiveIds.value);
	next.add(id);
	revealedSensitiveIds.value = next;
}

function openLightboxForFile(file: MoonPackedCoverFile) {
	if (!cushion.value) return;
	const imagesOnly = cushion.value.mediaFiles.filter(f =>
		!f.type.startsWith('video/')
		&& (!f.isSensitive || revealedSensitiveIds.value.has(f.id)),
	);
	const idx = imagesOnly.findIndex(f => f.id === file.id);
	lightboxImages.value = imagesOnly.length > 0 ? imagesOnly : [file];
	lightboxIndex.value = idx >= 0 ? idx : 0;
	lightboxOpen.value = true;
}

function startGuestPreview() {
	previewAsGuest.value = true;
	revealed.value = false;
	passwordInput.value = '';
	passwordError.value = '';
}

function exitGuestPreview() {
	previewAsGuest.value = false;
	passwordInput.value = '';
	passwordError.value = '';
}

async function fetchCushion() {
	loading.value = true;
	revealed.value = false;
	previewAsGuest.value = false;
	passwordInput.value = '';
	passwordError.value = '';
	try {
		const res = await (misskeyApi as any)('moon/archive/cushions/show', {
			id: props.cushionId,
		}) as MoonPackedCushionDetail;
		cushion.value = res;
		// Owner viewing private memo opens immediately; public/password always starts behind cushion!
		if (res.accessMode === 'private' && res.unlocked) {
			revealed.value = true;
		}
	} catch {
		cushion.value = null;
	} finally {
		loading.value = false;
	}
}

async function unlockWithPassword() {
	if (!cushion.value || !passwordInput.value.trim()) return;
	unlocking.value = true;
	passwordError.value = '';
	try {
		const res = await (misskeyApi as any)('moon/archive/cushions/show', {
			id: cushion.value.id,
			password: passwordInput.value.trim(),
		}) as MoonPackedCushionDetail;
		cushion.value = res;
		previewAsGuest.value = false;
		revealed.value = true;
	} catch (err: any) {
		if (err?.code === 'WRONG_CUSHION_PASSWORD') {
			passwordError.value = i18n.ts._moonArchive.cushionWrongPassword;
		} else {
			passwordError.value = err?.message ?? String(err);
		}
	} finally {
		unlocking.value = false;
	}
}

async function shareAsNote() {
	if (!cushion.value || cushion.value.accessMode === 'private') return;
	await os.post({
		initialText: buildCushionNoteShareText(cushion.value, window.location.origin, i18n.ts._moonArchive.cushionPasswordHintLabel),
	});
}

function copyUrl() {
	if (!cushion.value) return;
	copyToClipboard(`${window.location.origin}/moon/cushions/${cushion.value.id}`);
	os.success();
}

async function openEdit() {
	if (!cushion.value) return;
	const prevMode = cushion.value.accessMode;
	const { dispose } = await os.popupAsyncWithDialog(import('./cushion-editor-dialog.vue').then(x => x.default), {
		cushion: cushion.value,
	}, {
		saved: (updated: MoonPackedCushionDetail) => {
			cushion.value = updated;
			previewAsGuest.value = false;
			if (updated.accessMode === 'private') {
				revealed.value = true;
			} else if (prevMode === 'private') {
				revealed.value = false;
			}
		},
		closed: () => dispose(),
	});
}

async function deleteThis() {
	if (!cushion.value) return;
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.tsx.removeAreYouSure({ x: cushion.value.title }),
	});
	if (canceled) return;
	await (misskeyApi as any)('moon/archive/cushions/delete', { id: cushion.value.id });
	os.success();
	mainRouter.push('/moon/cushions');
}

watch(() => props.cushionId, () => {
	fetchCushion();
});

onMounted(() => {
	fetchCushion();
});

const headerActions = computed(() => [{
	icon: 'ti ti-list',
	text: i18n.ts._moonArchive.cushionsTitle,
	handler: () => {
		if (cushion.value?.owner && !isOwner.value) {
			mainRouter.push('/@:username/cushions', { params: { username: cushion.value.owner.username } });
		} else {
			mainRouter.push('/moon/cushions');
		}
	},
}]);

definePage(() => ({
	title: cushion.value?.title ?? i18n.ts._moonArchive.cushionsTitle,
	icon: 'ti ti-shield-lock',
}));
</script>

<style lang="scss" module>
.empty {
	padding: 32px var(--MI-margin);
	text-align: center;
	opacity: 0.78;
}

.card {
	padding: 20px var(--MI-margin);
	display: flex;
	flex-direction: column;
	gap: var(--MI-margin);
}

.headRow {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
}

.modeBadge {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 3px 10px;
	border-radius: 999px;
	font-size: 0.82em;
	font-weight: 700;
}

.modePublic {
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
}

.modePassword {
	background: var(--MI_THEME-infoWarnBg);
	color: var(--MI_THEME-infoWarnFg);
}

.modePrivate {
	background: var(--MI_THEME-bg);
	color: var(--MI_THEME-fg);
	border: 1px solid var(--MI_THEME-divider);
	opacity: 0.85;
}

.metaChip {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	font-size: 0.82em;
	opacity: 0.75;
}

.dateText {
	margin-left: auto;
	font-size: 0.82em;
	opacity: 0.68;
	font-variant-numeric: tabular-nums;
}

.title {
	margin: 0;
	font-size: 1.35em;
	line-height: 1.4;
}

.ownerRow {
	font-size: 0.88em;
	opacity: 0.85;
}

.gateBox {
	padding: 24px var(--MI-margin);
	border-radius: var(--MI-radius);
	background: var(--MI_THEME-bg);
	border: 1px dashed var(--MI_THEME-divider);
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 12px;
	text-align: center;
}

.gateTitle {
	font-weight: 700;
	font-size: 0.96em;
}

.gateSubNote {
	font-size: 0.84em;
	opacity: 0.78;
	line-height: 1.5;
}

.gateActions {
	justify-content: center;
}

.hintLine {
	font-size: 0.88em;
	opacity: 0.85;
}

.pwForm {
	display: flex;
	align-items: center;
	gap: 8px;
	width: 100%;
	max-width: 420px;
	flex-wrap: wrap;
}

.errorMsg {
	color: var(--MI_THEME-error);
	font-size: 0.86em;
	font-weight: 600;
}

.bodyArea {
	padding-top: var(--MI-margin);
	border-top: solid 0.5px var(--MI_THEME-divider);
}

.bodyTopBar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	flex-wrap: wrap;
}

.openedBadge {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	font-size: 0.84em;
	font-weight: 700;
	color: var(--MI_THEME-accent);
}

.extraMediaSection {
	padding-top: var(--MI-marginHalf);
	border-top: solid 0.5px var(--MI_THEME-divider);
}

.sectionTitle {
	font-size: 0.88em;
	font-weight: 700;
	opacity: 0.8;
	margin-bottom: 10px;
}

.extraMediaGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
	gap: var(--MI-marginHalf);
}

.extraMediaItem {
	border-radius: calc(var(--MI-radius) / 2);
	overflow: hidden;
	border: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-bg);
}

.extraVideo {
	width: 100%;
	max-height: 260px;
	display: block;
	background: #000;
}

.extraImgBtn {
	width: 100%;
	padding: 0;
	cursor: zoom-in;
}

.extraImg {
	width: 100%;
	aspect-ratio: 4 / 3;
	object-fit: cover;
	display: block;
}

.sensitiveCover {
	width: 100%;
	min-height: 140px;
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 6px;
	font-weight: 600;
}

.actionBar {
	padding-top: var(--MI-margin);
	border-top: solid 0.5px var(--MI_THEME-divider);
}

.linksCard {
	padding: var(--MI-margin);
}

.targetChipGrid {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.targetChip {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 6px 12px;
	border-radius: 999px;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	font-size: 0.86em;
	font-weight: 600;
	text-decoration: none;

	&:hover {
		border-color: var(--MI_THEME-accent);
	}
}

.targetSub {
	font-size: 0.82em;
	opacity: 0.68;
}

.targetAvatar {
	width: 22px;
	height: 22px;
	border-radius: 50%;
	object-fit: cover;
	object-position: center top;
	flex-shrink: 0;
}
</style>
