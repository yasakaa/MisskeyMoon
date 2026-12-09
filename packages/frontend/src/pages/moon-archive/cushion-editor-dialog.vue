<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MkWindow
	ref="windowEl"
	:initialWidth="760"
	:initialHeight="820"
	:canResize="true"
	@close="windowEl?.close()"
	@closed="emit('closed')"
>
	<template #header>{{ props.cushion ? i18n.ts._moonArchive.editCushion : i18n.ts._moonArchive.newCushion }}</template>

	<div :class="$style.root">
		<div :class="$style.body" class="_gaps_m">
			<!-- Access Mode & Password -->
			<div class="_panel" :class="$style.box">
				<div :class="$style.grid2">
					<MkSelect v-model="accessMode" :items="accessModeDef">
						<template #label>{{ i18n.ts._moonArchive.cushionAccessMode }}</template>
					</MkSelect>
					<MkInput v-model="title" required :maxlength="128" :placeholder="i18n.ts._moonArchive.cushionTitlePlaceholder">
						<template #label>{{ i18n.ts._moonArchive.cushionTitle }}</template>
					</MkInput>
				</div>

				<div v-if="accessMode === 'password'" :class="$style.grid2">
					<MkInput
						v-model="password"
						type="text"
						autocomplete="off"
						:maxlength="128"
						:placeholder="props.cushion?.hasPassword ? i18n.ts._moonArchive.cushionPasswordKeepPlaceholder : i18n.ts._moonArchive.cushionPasswordPlaceholder"
					>
						<template #label>
							<span :class="$style.pwLabelRow">
								<span>{{ i18n.ts._moonArchive.cushionPasswordLabel }}</span>
								<span v-if="props.cushion?.hasPassword" :class="$style.pwSavedBadge">
									<i class="ti ti-check"></i> {{ i18n.ts._moonArchive.cushionPasswordSavedBadge }}
								</span>
							</span>
						</template>
						<template v-if="props.cushion?.hasPassword" #caption>
							{{ i18n.ts._moonArchive.cushionPasswordSavedCaption }}
						</template>
					</MkInput>
					<MkInput v-model="passwordHint" :maxlength="256" :placeholder="i18n.ts._moonArchive.cushionPasswordHintPlaceholder">
						<template #label>{{ i18n.ts._moonArchive.cushionPasswordHintLabel }}</template>
					</MkInput>
				</div>

				<div :class="$style.hint">{{ accessModeHint }}</div>

				<div class="_gaps_s">
					<div :class="$style.fieldHeaderRow">
						<span :class="$style.fieldLabel">{{ i18n.ts._moonArchive.cushionCautionLabel }} ({{ cautionText.length }} / 256)</span>
						<button type="button" class="_button" :class="$style.inlineToolBtn" @click="insertCautionSpoiler">
							<i class="ti ti-eye-closed"></i> {{ i18n.ts._moonArchive.fmtMaskSpoiler }}
						</button>
					</div>
					<textarea
						ref="cautionTextareaEl"
						v-model="cautionText"
						maxlength="256"
						rows="2"
						:placeholder="i18n.ts._moonArchive.cushionCautionPlaceholder"
						:class="$style.cautionTextarea"
					></textarea>
					<div :class="$style.hint">{{ i18n.ts._moonArchive.cushionCautionMaskHint }}</div>
					<div v-if="cautionHasMask" :class="$style.maskPreviewBox">
						<span :class="$style.maskPreviewTag">{{ i18n.ts._moonArchive.cushionCautionPreviewLabel }}</span>
						<span>{{ cautionMaskedPreview }}</span>
					</div>
				</div>
			</div>

			<!-- Body Markdown / MFM + Inline Media & Video -->
			<div class="_gaps_s">
				<div :class="$style.fieldHeaderRow">
					<span :class="$style.fieldLabel">{{ i18n.ts._moonArchive.cushionBodyLabel }}</span>
					<span :class="$style.charCount">{{ bodyMarkdown.length }} / 40000</span>
				</div>
				<MoonFormatToolbar :showCushionTools="true" @insert="snippet => insertAtCursor(snippet)"/>
				<textarea
					ref="bodyTextareaEl"
					v-model="bodyMarkdown"
					maxlength="40000"
					:placeholder="i18n.ts._moonArchive.cushionBodyPlaceholder"
					:class="$style.bodyTextarea"
					rows="10"
					@click="rememberCursor"
					@keyup="rememberCursor"
					@select="rememberCursor"
					@blur="rememberCursor"
				></textarea>
				<div :class="$style.hint">{{ i18n.ts._moonArchive.cushionInlineHint }}</div>
				<MkFolder v-if="bodyMarkdown.trim()">
					<template #label>{{ i18n.ts.preview }}</template>
					<MoonRichText
						:text="bodyMarkdown"
						:mediaFiles="mediaFiles"
						:allowVideoEmbeds="true"
					/>
				</MkFolder>
			</div>

			<!-- Media Attachments (Images & Videos, insertable at cursor position!) -->
			<MkFolder :defaultOpen="true">
				<template #label><i class="ti ti-photo-video"></i> {{ i18n.ts._moonArchive.cushionMediaSection }} ({{ mediaFiles.length }} / {{ MOON_MAX_CUSHION_MEDIA }})</template>
				<div class="_gaps_s">
					<div :class="$style.hint">{{ i18n.ts._moonArchive.cushionMediaHint }}</div>
					<div v-if="mediaFiles.length > 0" :class="$style.mediaGrid">
						<div v-for="(mf, idx) in mediaFiles" :key="mf.id" class="_panel" :class="$style.mediaCard">
							<div :class="$style.mediaThumbWrap">
								<div v-if="mf.type.startsWith('video/')" :class="$style.videoThumb">
									<i class="ti ti-video"></i>
									<span>{{ mf.name }}</span>
								</div>
								<img
									v-else
									:src="mf.thumbnailUrl ?? mf.url"
									:alt="mf.name"
									:class="[$style.mediaThumb, mf.isSensitive ? $style.mediaBlurred : null]"
								/>
								<span v-if="isInsertedInBody(mf.id)" :class="$style.insertedBadge">{{ i18n.ts._moonArchive.cushionInsertedBadge }}</span>
							</div>
							<div :class="$style.mediaCardActions">
								<MkButton inline primary @click="insertMediaAtCursor(mf)">
									<i class="ti ti-corner-down-left"></i> {{ i18n.ts._moonArchive.cushionInsertAtCursor }}
								</MkButton>
								<MkButton inline danger @click="removeMedia(idx)">
									<i class="ti ti-trash"></i>
								</MkButton>
							</div>
							<div :class="$style.mediaBlurRow">
								<MkSwitch :modelValue="mf.isSensitive" @update:modelValue="val => toggleMediaSensitive(mf, Boolean(val))">
									<template #label>{{ i18n.ts._moonArchive.spoilerBlurToggle }}</template>
								</MkSwitch>
							</div>
						</div>
					</div>
					<div v-if="mediaFiles.length < MOON_MAX_CUSHION_MEDIA" :class="$style.btnRow">
						<input
							ref="mediaInputEl"
							type="file"
							accept="image/webp,image/png,image/jpeg,image/avif,image/gif,video/mp4,video/webm,video/quicktime"
							multiple
							style="display: none;"
							@change="onMediaFilesInput"
						/>
						<MkButton inline primary :disabled="uploading" @click="mediaInputEl?.click()">
							<i class="ti ti-upload"></i> {{ uploading ? i18n.ts.loading : i18n.ts._moonArchive.cushionUploadMedia }}
						</MkButton>
						<MkButton inline :disabled="uploading" @click="pickMediaFromDrive">
							<i class="ti ti-cloud"></i> {{ i18n.ts._moonArchive.pickCoverFromDrive }}
						</MkButton>
					</div>
					<div v-if="mediaFiles.length > 0" :class="$style.hint">
						{{ i18n.ts._moonArchive.spoilerBlurImmediateHint }}
					</div>
				</div>
			</MkFolder>

			<!-- Link to Sessions & Characters (optional, max 20 per target & max 20 links per cushion) -->
			<MkFolder :defaultOpen="totalLinksCount > 0">
				<template #label><i class="ti ti-link"></i> {{ i18n.ts._moonArchive.cushionLinksSection }} ({{ totalLinksCount }} / 20)</template>
				<div class="_gaps_s">
					<div :class="$style.hint">{{ i18n.ts._moonArchive.cushionLinksHint }}</div>

					<!-- Selected targets summary (always visible & removable even when >40 items) -->
					<div v-if="totalLinksCount > 0" :class="$style.chipList">
						<button
							v-for="sid in selectedSessionIds"
							:key="`sel-s-${sid}`"
							type="button"
							class="_button"
							:class="[$style.linkChip, $style.linkChipActive]"
							@click="toggleSessionLink(sid)"
						>
							<i class="ti ti-notebook"></i>
							<span>{{ getSessionLabel(sid) }}</span>
							<i class="ti ti-x"></i>
						</button>
						<button
							v-for="cid in selectedCharacterIds"
							:key="`sel-c-${cid}`"
							type="button"
							class="_button"
							:class="[$style.linkChip, $style.linkChipActive]"
							@click="toggleCharLink(cid)"
						>
							<i class="ti ti-user"></i>
							<span>{{ getCharLabel(cid) }}</span>
							<i class="ti ti-x"></i>
						</button>
					</div>

					<div v-if="hasPrivateTargetLinked && accessMode !== 'private'" :class="$style.privateTargetWarn">
						<i class="ti ti-info-circle"></i> {{ i18n.ts._moonArchive.cushionPrivateTargetWarning }}
					</div>

					<!-- Sessions -->
					<div>
						<div :class="$style.subLabel">{{ i18n.ts._moonArchive.cushionLinkSessions }} ({{ selectedSessionIds.length }})</div>
						<MkInput v-model="sessionSearch" type="search" :placeholder="i18n.ts.search" style="margin-bottom: 6px;"/>
						<div v-if="loadingTargets" :class="$style.hint">{{ i18n.ts.loading }}</div>
						<div v-else-if="filteredSessions.length === 0" :class="$style.hint">{{ i18n.ts._moonArchive.noSessions }}</div>
						<div v-else :class="$style.chipList">
							<button
								v-for="s in filteredSessions"
								:key="s.id"
								type="button"
								class="_button"
								:disabled="!selectedSessionIds.includes(s.id) && totalLinksCount >= 20"
								:class="[$style.linkChip, selectedSessionIds.includes(s.id) ? $style.linkChipActive : null]"
								@click="toggleSessionLink(s.id)"
							>
								<i class="ti" :class="selectedSessionIds.includes(s.id) ? 'ti-check' : (s.effectiveVisibility !== 'public' ? 'ti-lock' : 'ti-notebook')"></i>
								<span>{{ s.scenarioTitle }}</span>
							</button>
						</div>
					</div>

					<!-- Characters -->
					<div>
						<div :class="$style.subLabel">{{ i18n.ts._moonArchive.cushionLinkCharacters }} ({{ selectedCharacterIds.length }})</div>
						<MkInput v-model="charSearch" type="search" :placeholder="i18n.ts.search" style="margin-bottom: 6px;"/>
						<div v-if="loadingTargets" :class="$style.hint">{{ i18n.ts.loading }}</div>
						<div v-else-if="filteredChars.length === 0" :class="$style.hint">{{ i18n.ts._moonArchive.noCharacters }}</div>
						<div v-else :class="$style.chipList">
							<button
								v-for="ch in filteredChars"
								:key="ch.id"
								type="button"
								class="_button"
								:disabled="!selectedCharacterIds.includes(ch.id) && totalLinksCount >= 20"
								:class="[$style.linkChip, selectedCharacterIds.includes(ch.id) ? $style.linkChipActive : null]"
								@click="toggleCharLink(ch.id)"
							>
								<i class="ti" :class="selectedCharacterIds.includes(ch.id) ? 'ti-check' : (ch.visibility !== 'public' ? 'ti-lock' : 'ti-user')"></i>
								<span>{{ ch.name }}</span>
							</button>
						</div>
					</div>
				</div>
			</MkFolder>
		</div>

		<div :class="$style.footer">
			<MkButton :disabled="saving" @click="windowEl?.close()">{{ i18n.ts.cancel }}</MkButton>
			<div :class="$style.footerRight">
				<MkButton v-if="accessMode !== 'private'" :disabled="saving || uploading" @click="save(true)">
					<i class="ti ti-pencil-plus"></i> {{ i18n.ts._moonArchive.cushionSaveAndShareNote }}
				</MkButton>
				<MkButton primary :disabled="saving || uploading" @click="save(false)">
					{{ i18n.ts.save }}
				</MkButton>
			</div>
		</div>
	</div>
</MkWindow>
</template>

<script lang="ts" setup>
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue';
import MkWindow from '@/components/MkWindow.vue';
import MkButton from '@/components/MkButton.vue';
import MkInput from '@/components/MkInput.vue';
import MkSelect from '@/components/MkSelect.vue';
import MkSwitch from '@/components/MkSwitch.vue';
import MkFolder from '@/components/MkFolder.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { chooseDriveFile } from '@/utility/drive.js';
import { i18n } from '@/i18n.js';
import { useMkSelect } from '@/composables/use-mkselect.js';
import MoonFormatToolbar from './MoonFormatToolbar.vue';
import MoonRichText from './MoonRichText.vue';
import { launchUploaderSafe } from './icon-cropper.js';
import {
	buildCushionNoteShareText,
	isMediaInsertedInCushionBody,
	maskCushionInlineSpoilers,
	MOON_CUSHION_MEDIA_TYPES,
	MOON_MAX_CUSHION_MEDIA,
} from './types.js';
import type {
	MoonCushionAccessMode,
	MoonPackedCharacter,
	MoonPackedCoverFile,
	MoonPackedCushionDetail,
	MoonPackedSession,
} from './types.js';

const props = defineProps<{
	cushion?: MoonPackedCushionDetail | null;
	initialSessionIds?: string[];
	initialCharacterIds?: string[];
}>();

const emit = defineEmits<{
	(ev: 'saved', cushion: MoonPackedCushionDetail): void;
	(ev: 'closed'): void;
}>();

const windowEl = useTemplateRef('windowEl');
const cautionTextareaEl = useTemplateRef('cautionTextareaEl');
const bodyTextareaEl = useTemplateRef('bodyTextareaEl');
const mediaInputEl = useTemplateRef('mediaInputEl');

const saving = ref(false);
const uploading = ref(false);
const loadingTargets = ref(false);

const { model: accessMode, def: accessModeDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.cushionAccessPublic, value: 'public' as MoonCushionAccessMode },
		{ label: i18n.ts._moonArchive.cushionAccessPassword, value: 'password' as MoonCushionAccessMode },
		{ label: i18n.ts._moonArchive.cushionAccessPrivate, value: 'private' as MoonCushionAccessMode },
	],
	initialValue: (props.cushion?.accessMode ?? 'public') as MoonCushionAccessMode,
});

const title = ref(props.cushion?.title ?? '');
const cautionText = ref(props.cushion?.cautionRawText ?? props.cushion?.cautionText ?? '');
const password = ref('');
const passwordHint = ref(props.cushion?.passwordHint ?? '');
const bodyMarkdown = ref(props.cushion?.bodyMarkdown ?? '');
const mediaFiles = ref<MoonPackedCoverFile[]>((props.cushion?.mediaFiles ?? []).map(f => ({ ...f })));

const lastCursorPos = ref<{ start: number; end: number } | null>(null);

function rememberCursor() {
	const el = bodyTextareaEl.value;
	if (!el) return;
	lastCursorPos.value = { start: el.selectionStart ?? bodyMarkdown.value.length, end: el.selectionEnd ?? bodyMarkdown.value.length };
}

const cautionHasMask = computed(() => /\|\|[\s\S]+?\|\|/.test(cautionText.value));
const cautionMaskedPreview = computed(() => maskCushionInlineSpoilers(cautionText.value.trim()));

function insertCautionSpoiler() {
	const el = cautionTextareaEl.value;
	const start = el?.selectionStart ?? cautionText.value.length;
	const end = el?.selectionEnd ?? start;
	const selected = cautionText.value.slice(start, end);
	const inner = selected || '伏せたい文字';
	const snippet = `||${inner}||`;
	const next = `${cautionText.value.slice(0, start)}${snippet}${cautionText.value.slice(end)}`.slice(0, 256);
	cautionText.value = next;
	if (el) {
		nextTick(() => {
			el.focus();
			const selStart = Math.min(start + 2, next.length);
			const selEnd = Math.min(selStart + inner.length, next.length);
			el.setSelectionRange(selStart, selEnd);
		});
	}
}

const accessModeHint = computed(() => {
	switch (accessMode.value) {
		case 'public': return i18n.ts._moonArchive.cushionAccessPublicHint;
		case 'password': return i18n.ts._moonArchive.cushionAccessPasswordHint;
		case 'private': return i18n.ts._moonArchive.cushionAccessPrivateHint;
	}
});

// Targets for linking
const allSessions = ref<MoonPackedSession[]>([]);
const allChars = ref<MoonPackedCharacter[]>([]);
const sessionSearch = ref('');
const charSearch = ref('');

const selectedSessionIds = ref<string[]>(
	props.cushion
		? props.cushion.linkedSessions.map(s => s.id)
		: [...new Set(props.initialSessionIds ?? [])],
);
const selectedCharacterIds = ref<string[]>(
	props.cushion
		? props.cushion.linkedCharacters.map(c => c.id)
		: [...new Set(props.initialCharacterIds ?? [])],
);

const totalLinksCount = computed(() => selectedSessionIds.value.length + selectedCharacterIds.value.length);

const hasPrivateTargetLinked = computed(() => {
	for (const sid of selectedSessionIds.value) {
		const s = allSessions.value.find(x => x.id === sid);
		if (s && s.effectiveVisibility !== 'public') return true;
	}
	for (const cid of selectedCharacterIds.value) {
		const c = allChars.value.find(x => x.id === cid);
		if (c && c.visibility !== 'public') return true;
	}
	return false;
});

function getSessionLabel(id: string): string {
	return allSessions.value.find(s => s.id === id)?.scenarioTitle
		?? props.cushion?.linkedSessions.find(s => s.id === id)?.scenarioTitle
		?? id;
}

function getCharLabel(id: string): string {
	return allChars.value.find(c => c.id === id)?.name
		?? props.cushion?.linkedCharacters.find(c => c.id === id)?.name
		?? id;
}

const filteredSessions = computed(() => {
	const q = sessionSearch.value.trim().toLowerCase();
	const list = q
		? allSessions.value.filter(s => `${s.scenarioTitle} ${s.system}`.toLowerCase().includes(q))
		: allSessions.value;
	return [...list].sort((a, b) => Number(selectedSessionIds.value.includes(b.id)) - Number(selectedSessionIds.value.includes(a.id))).slice(0, 40);
});

const filteredChars = computed(() => {
	const q = charSearch.value.trim().toLowerCase();
	const list = q
		? allChars.value.filter(c => `${c.name} ${c.ruby ?? ''} ${c.system}`.toLowerCase().includes(q))
		: allChars.value;
	return [...list].sort((a, b) => Number(selectedCharacterIds.value.includes(b.id)) - Number(selectedCharacterIds.value.includes(a.id))).slice(0, 40);
});

function toggleSessionLink(id: string) {
	if (selectedSessionIds.value.includes(id)) {
		selectedSessionIds.value = selectedSessionIds.value.filter(x => x !== id);
	} else if (totalLinksCount.value < 20) {
		selectedSessionIds.value = [...selectedSessionIds.value, id];
	}
}

function toggleCharLink(id: string) {
	if (selectedCharacterIds.value.includes(id)) {
		selectedCharacterIds.value = selectedCharacterIds.value.filter(x => x !== id);
	} else if (totalLinksCount.value < 20) {
		selectedCharacterIds.value = [...selectedCharacterIds.value, id];
	}
}

function insertAtCursor(snippet: string) {
	const el = bodyTextareaEl.value;
	const start = lastCursorPos.value ? Math.min(lastCursorPos.value.start, bodyMarkdown.value.length) : bodyMarkdown.value.length;
	const end = lastCursorPos.value ? Math.min(lastCursorPos.value.end, bodyMarkdown.value.length) : start;
	const cleaned = start === 0 ? snippet.replace(/^\n+/, '') : snippet;
	const before = bodyMarkdown.value.slice(0, start);
	const after = bodyMarkdown.value.slice(end);
	bodyMarkdown.value = `${before}${cleaned}${after}`;
	const pos = start + cleaned.length;
	lastCursorPos.value = { start: pos, end: pos };
	if (el) {
		nextTick(() => {
			el.focus();
			el.setSelectionRange(pos, pos);
		});
	}
}

function insertMediaAtCursor(mf: MoonPackedCoverFile) {
	insertAtCursor(`\n[media:${mf.id}]\n`);
}

function isInsertedInBody(fileId: string): boolean {
	return isMediaInsertedInCushionBody(bodyMarkdown.value, fileId);
}

function removeMedia(idx: number) {
	const removed = mediaFiles.value[idx];
	mediaFiles.value.splice(idx, 1);
	if (removed) {
		const escaped = removed.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		bodyMarkdown.value = bodyMarkdown.value.replace(new RegExp(`^\\s*\\[media:${escaped}\\]\\s*$\\n?`, 'gm'), '').replace(/\n{3,}/g, '\n\n');
	}
}

async function onMediaFilesInput(ev: Event) {
	const input = ev.target as HTMLInputElement;
	const rawFiles = Array.from(input.files ?? []);
	input.value = '';
	if (rawFiles.length === 0) return;

	const remaining = MOON_MAX_CUSHION_MEDIA - mediaFiles.value.length;
	if (remaining <= 0) return;
	const supported = rawFiles.filter(f => (MOON_CUSHION_MEDIA_TYPES as readonly string[]).includes(f.type));
	const skippedCount = rawFiles.length - Math.min(supported.length, remaining);
	const valid = supported.slice(0, remaining);
	if (valid.length === 0) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.cushionUnsupportedMediaType });
		return;
	}
	if (skippedCount > 0) {
		await os.alert({ type: 'info', text: i18n.tsx._moonArchive.cushionFilesSkippedWarning({ count: skippedCount }) });
	}

	uploading.value = true;
	try {
		const uploaded = await launchUploaderSafe(valid, { multiple: valid.length > 1 });
		for (const u of uploaded) {
			if (mediaFiles.value.length >= MOON_MAX_CUSHION_MEDIA) break;
			if (!mediaFiles.value.some(f => f.id === u.id)) {
				mediaFiles.value = [...mediaFiles.value, {
					id: u.id,
					url: u.url,
					thumbnailUrl: u.thumbnailUrl ?? null,
					name: u.name,
					type: u.type,
					size: u.size,
					blurhash: u.blurhash ?? null,
					isSensitive: u.isSensitive,
				}];
			}
		}
	} catch (err: any) {
		if (err != null) {
			await os.alert({ type: 'error', text: err?.message ?? String(err) });
		}
	} finally {
		uploading.value = false;
	}
}

async function pickMediaFromDrive() {
	const files = await chooseDriveFile({ multiple: true });
	for (const selected of files) {
		if (mediaFiles.value.length >= MOON_MAX_CUSHION_MEDIA) break;
		if (!(MOON_CUSHION_MEDIA_TYPES as readonly string[]).includes(selected.type)) {
			await os.alert({ type: 'error', text: i18n.ts._moonArchive.cushionUnsupportedMediaType });
			continue;
		}
		if (!mediaFiles.value.some(f => f.id === selected.id)) {
			mediaFiles.value = [...mediaFiles.value, {
				id: selected.id,
				url: selected.url,
				thumbnailUrl: selected.thumbnailUrl ?? null,
				name: selected.name,
				type: selected.type,
				size: selected.size,
				blurhash: selected.blurhash ?? null,
				isSensitive: selected.isSensitive,
			}];
		}
	}
}

async function toggleMediaSensitive(mf: MoonPackedCoverFile, next: boolean) {
	try {
		await misskeyApi('drive/files/update', {
			fileId: mf.id,
			isSensitive: next,
		});
		mf.isSensitive = next;
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function save(openNotePost: boolean) {
	if (!title.value.trim()) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.cushionTitleRequired });
		return;
	}
	if (accessMode.value === 'password' && !password.value.trim() && !props.cushion?.hasPassword) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.cushionPasswordRequired });
		return;
	}

	saving.value = true;
	try {
		const payload: Record<string, any> = {
			accessMode: accessMode.value,
			title: title.value.trim(),
			cautionText: cautionText.value.trim() || null,
			passwordHint: accessMode.value === 'password' ? (passwordHint.value.trim() || null) : null,
			bodyMarkdown: bodyMarkdown.value,
			mediaFileIds: mediaFiles.value.map(f => f.id),
			sessionIds: selectedSessionIds.value,
			characterIds: selectedCharacterIds.value,
		};
		if (accessMode.value === 'password' && password.value.trim()) {
			payload.password = password.value.trim();
		}

		const saved = props.cushion
			? await (misskeyApi as any)('moon/archive/cushions/update', { id: props.cushion.id, ...payload }) as MoonPackedCushionDetail
			: await (misskeyApi as any)('moon/archive/cushions/create', payload) as MoonPackedCushionDetail;

		emit('saved', saved);
		windowEl.value?.close();

		if (openNotePost && saved.accessMode !== 'private') {
			await os.post({
				initialText: buildCushionNoteShareText(saved, window.location.origin, i18n.ts._moonArchive.cushionPasswordHintLabel),
			});
		} else {
			os.success();
		}
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	} finally {
		saving.value = false;
	}
}

onMounted(async () => {
	loadingTargets.value = true;
	try {
		const [sessionsRes, charsRes] = await Promise.all([
			(misskeyApi as any)('moon/archive/sessions/list', { limit: 200, entryType: 'all' }) as Promise<MoonPackedSession[]>,
			(misskeyApi as any)('moon/archive/characters/list', { limit: 200, sort: 'name_asc' }) as Promise<MoonPackedCharacter[]>,
		]);
		allSessions.value = sessionsRes;
		allChars.value = charsRes;
	} catch {
		// ignore target preload failure
	} finally {
		loadingTargets.value = false;
	}
});
</script>

<style lang="scss" module>
.root {
	display: flex;
	flex-direction: column;
	min-height: 100%;
}

.body {
	flex: 1;
	padding: 18px 20px;
}

.box {
	padding: 14px;
	border-radius: 10px;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.grid2 {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
	gap: 10px;
}

.fieldHeaderRow {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 8px;
}

.fieldLabel {
	font-size: 0.85em;
	font-weight: 700;
	opacity: 0.85;
}

.subLabel {
	font-size: 0.82em;
	font-weight: 700;
	opacity: 0.8;
	margin-bottom: 5px;
}

.charCount {
	font-size: 0.78em;
	opacity: 0.68;
	font-variant-numeric: tabular-nums;
}

.hint {
	font-size: 0.8em;
	opacity: 0.72;
	line-height: 1.45;
}

.pwLabelRow {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	flex-wrap: wrap;
}

.pwSavedBadge {
	display: inline-flex;
	align-items: center;
	gap: 3px;
	padding: 1px 7px;
	border-radius: 999px;
	font-size: 0.85em;
	font-weight: 700;
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
}

.inlineToolBtn {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 3px 9px;
	border-radius: calc(var(--MI-radius) / 2);
	border: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-bg);
	color: var(--MI_THEME-fg);
	font-size: 0.78em;
	font-weight: 700;

	&:hover {
		border-color: var(--MI_THEME-accent);
		color: var(--MI_THEME-accent);
	}
}

.cautionTextarea {
	width: 100%;
	min-height: 58px;
	padding: 8px 12px;
	border-radius: calc(var(--MI-radius) / 1.5);
	border: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-bg);
	color: var(--MI_THEME-fg);
	font: inherit;
	font-size: 0.92em;
	line-height: 1.55;
	resize: vertical;
	box-sizing: border-box;

	&:focus {
		outline: 2px solid var(--MI_THEME-accent);
		outline-offset: -1px;
	}
}

.bodyTextarea {
	width: 100%;
	min-height: 220px;
	padding: 10px 12px;
	border-radius: 10px;
	border: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-panel);
	color: var(--MI_THEME-fg);
	font: inherit;
	line-height: 1.65;
	resize: vertical;
	box-sizing: border-box;

	&:focus {
		outline: 2px solid var(--MI_THEME-accent);
		outline-offset: -1px;
	}
}

.mediaGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
	gap: 10px;
}

.mediaCard {
	border-radius: 10px;
	overflow: hidden;
	display: flex;
	flex-direction: column;
}

.mediaThumbWrap {
	position: relative;
	aspect-ratio: 16 / 10;
	background: var(--MI_THEME-bg);
	overflow: hidden;
}

.mediaThumb {
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
}

.mediaBlurred {
	filter: blur(8px);
}

.videoThumb {
	width: 100%;
	height: 100%;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 4px;
	padding: 8px;
	box-sizing: border-box;
	font-size: 0.78em;
	text-align: center;
	opacity: 0.85;

	> i {
		font-size: 24px;
	}

	> span {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
}

.insertedBadge {
	position: absolute;
	top: 6px;
	left: 6px;
	padding: 2px 7px;
	border-radius: 6px;
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	font-size: 0.7em;
	font-weight: 700;
}

.mediaCardActions {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 4px;
	padding: 6px 8px;
}

.mediaBlurRow {
	padding: 0 8px 6px;
}

.btnRow {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.maskPreviewBox {
	display: flex;
	flex-wrap: wrap;
	align-items: baseline;
	gap: 6px;
	padding: 8px 12px;
	border-radius: calc(var(--MI-radius) / 1.5);
	background: var(--MI_THEME-infoWarnBg);
	color: var(--MI_THEME-infoWarnFg);
	white-space: pre-wrap;
	word-break: break-word;
	font-size: 0.86em;
	line-height: 1.55;
}

.maskPreviewTag {
	font-weight: 700;
	opacity: 0.85;
	flex-shrink: 0;
}

.chipList {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	max-height: 150px;
	overflow-y: auto;
}

.linkChip {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 4px 10px;
	border-radius: 999px;
	font-size: 0.82em;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
}

.linkChipActive {
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
	border-color: var(--MI_THEME-accent);
	font-weight: 700;
}

.privateTargetWarn {
	font-size: 0.84em;
	padding: 10px 12px;
	border-radius: var(--MI-radius);
	background: var(--MI_THEME-infoWarnBg);
	color: var(--MI_THEME-infoWarnFg);
}

.footer {
	position: sticky;
	bottom: 0;
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 10px;
	padding: 12px 20px;
	background: var(--MI_THEME-panel);
	border-top: 1px solid var(--MI_THEME-divider);
}

.footerRight {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
}
</style>
