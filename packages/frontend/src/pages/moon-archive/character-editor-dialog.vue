<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MkWindow
	ref="windowEl"
	:initialWidth="700"
	:initialHeight="780"
	:canResize="true"
	@close="windowEl?.close()"
	@closed="emit('closed')"
>
	<template #header>{{ props.character ? i18n.ts._moonArchive.editCharacter : i18n.ts._moonArchive.newCharacter }}</template>

	<div :class="$style.root">
		<div :class="$style.body" class="_gaps_m">
			<div :class="$style.notice">
				<i class="ti ti-info-circle"></i> {{ i18n.ts._moonArchive.characterRightsNotice }}
			</div>

			<div :class="$style.grid2">
				<MkInput v-model="name" required>
					<template #label>{{ i18n.ts._moonArchive.characterName }}</template>
				</MkInput>
				<MkInput v-model="ruby" placeholder="よみがな">
					<template #label>{{ i18n.ts._moonArchive.characterRuby }}</template>
				</MkInput>
			</div>

			<div :class="$style.grid3">
				<MkInput v-model="system" placeholder="CoC6 / 創作等">
					<template #label>{{ i18n.ts._moonArchive.system }}</template>
				</MkInput>
				<MkSelect v-model="status" :items="statusSelectDef">
					<template #label>{{ i18n.ts._moonArchive.characterStatus }}</template>
				</MkSelect>
				<MkSelect v-model="visibility" :items="visibilitySelectDef">
					<template #label>{{ i18n.ts._moonArchive.visibility }}</template>
				</MkSelect>
			</div>

			<div :class="$style.grid2">
				<MkInput v-model="summary" placeholder="例: 私立探偵 / 24歳">
					<template #label>{{ i18n.ts._moonArchive.characterSummary }}</template>
				</MkInput>
				<div :class="$style.colorPickerField">
					<div :class="$style.fieldLabel">{{ i18n.ts._moonArchive.themeColor }}</div>
					<div :class="$style.colorRow">
						<input v-model="themeColorPicker" type="color" :class="$style.colorSwatch" @input="onColorSwatchInput"/>
						<MkInput v-model="themeColor" placeholder="#66aa88" style="flex: 1;"/>
						<MkButton v-if="themeColor" inline @click="themeColor = ''"><i class="ti ti-x"></i></MkButton>
					</div>
				</div>
			</div>

			<div :class="$style.grid2">
				<!-- Avatar / Portrait -->
				<div class="_panel" :class="$style.imageBox">
					<div :class="$style.fieldLabel"><i class="ti ti-user-circle"></i> {{ i18n.ts._moonArchive.avatarImage }}</div>
					<div v-if="avatarFile" :class="$style.singlePreview">
						<img :src="avatarFile.thumbnailUrl ?? avatarFile.url" :alt="avatarFile.name" :class="$style.avatarPreviewImg"/>
						<div :class="$style.imgMetaRow">
							<span>{{ Math.max(1, Math.round(avatarFile.size / 1024)) }} KB</span>
							<MkButton inline danger @click="avatarFile = null"><i class="ti ti-x"></i></MkButton>
						</div>
					</div>
					<div :class="$style.imgBtns">
						<input ref="avatarInputEl" type="file" accept="image/webp,image/png,image/jpeg,image/avif" style="display: none;" @change="ev => onSingleImageInput(ev, 'avatar')"/>
						<MkButton inline primary :disabled="uploading" @click="avatarInputEl?.click()">
							<i class="ti ti-upload"></i> {{ i18n.ts._moonArchive.uploadCoverImage }}
						</MkButton>
						<MkButton inline :disabled="uploading" @click="pickSingleImageFromDrive('avatar')">
							<i class="ti ti-cloud"></i>
						</MkButton>
					</div>
				</div>

				<!-- Background image -->
				<div class="_panel" :class="$style.imageBox">
					<div :class="$style.fieldLabel"><i class="ti ti-photo"></i> {{ i18n.ts._moonArchive.backgroundImage }}</div>
					<div v-if="backgroundFile" :class="$style.singlePreview">
						<img :src="backgroundFile.thumbnailUrl ?? backgroundFile.url" :alt="backgroundFile.name" :class="$style.bgPreviewImg"/>
						<div :class="$style.imgMetaRow">
							<span>{{ Math.max(1, Math.round(backgroundFile.size / 1024)) }} KB</span>
							<MkButton inline danger @click="backgroundFile = null"><i class="ti ti-x"></i></MkButton>
						</div>
					</div>
					<div :class="$style.imgBtns">
						<input ref="bgInputEl" type="file" accept="image/webp,image/png,image/jpeg,image/avif" style="display: none;" @change="ev => onSingleImageInput(ev, 'bg')"/>
						<MkButton inline primary :disabled="uploading" @click="bgInputEl?.click()">
							<i class="ti ti-upload"></i> {{ i18n.ts._moonArchive.uploadCoverImage }}
						</MkButton>
						<MkButton inline :disabled="uploading" @click="pickSingleImageFromDrive('bg')">
							<i class="ti ti-cloud"></i>
						</MkButton>
					</div>
				</div>
			</div>

			<MkFolder :defaultOpen="detailFiles.length > 0">
				<template #label>{{ i18n.ts._moonArchive.detailImages }} ({{ detailFiles.length }} / {{ MOON_MAX_DETAIL_IMAGES }})</template>
				<div class="_gaps_s">
					<div :class="$style.hint">{{ i18n.ts._moonArchive.detailImagesLimitHint }}</div>
					<div v-if="detailFiles.length > 0" :class="$style.detailGrid">
						<div v-for="(df, idx) in detailFiles" :key="df.id" class="_panel" :class="$style.detailItem">
							<div :class="$style.detailThumbWrap">
								<img
									:src="df.thumbnailUrl ?? df.url"
									:alt="df.name"
									:class="[$style.detailThumb, df.isSensitive ? $style.detailBlurred : null]"
								/>
								<span v-if="df.isSensitive" :class="$style.detailBlurBadge">
									<i class="ti ti-eye-off"></i>
								</span>
							</div>
							<div :class="$style.imgMetaRow" style="padding: 6px 8px;">
								<span>{{ Math.max(1, Math.round(df.size / 1024)) }} KB</span>
								<div style="display: inline-flex; gap: 3px;">
									<MkButton inline :disabled="idx === 0" @click="moveDetail(idx, -1)"><i class="ti ti-arrow-left"></i></MkButton>
									<MkButton inline :disabled="idx === detailFiles.length - 1" @click="moveDetail(idx, 1)"><i class="ti ti-arrow-right"></i></MkButton>
									<MkButton inline danger @click="detailFiles.splice(idx, 1)"><i class="ti ti-trash"></i></MkButton>
								</div>
							</div>
							<div :class="$style.detailSpoilerRow">
								<MkSwitch :modelValue="df.isSensitive" @update:modelValue="val => toggleDetailSensitive(df, Boolean(val))">
									<template #label>{{ i18n.ts._moonArchive.spoilerBlurToggle }}</template>
								</MkSwitch>
							</div>
						</div>
					</div>
					<div v-if="detailFiles.length < MOON_MAX_DETAIL_IMAGES" :class="$style.imgBtns">
						<input ref="detailInputEl" type="file" accept="image/webp,image/png,image/jpeg,image/avif" multiple style="display: none;" @change="onDetailFilesInput"/>
						<MkButton inline primary :disabled="uploading" @click="detailInputEl?.click()">
							<i class="ti ti-photo-plus"></i> {{ i18n.ts._moonArchive.addDetailImage }}
						</MkButton>
						<MkButton inline :disabled="uploading" @click="pickDetailFromDrive">
							<i class="ti ti-cloud"></i> {{ i18n.ts._moonArchive.pickCoverFromDrive }}
						</MkButton>
					</div>
				</div>
			</MkFolder>

			<MkFolder :defaultOpen="true">
				<template #label>{{ i18n.ts._moonArchive.profileFields }} ({{ profileFields.length }})</template>
				<div class="_gaps_s">
					<div v-for="(pf, idx) in profileFields" :key="idx" :class="$style.row">
						<MkInput v-model="pf.key" :placeholder="i18n.ts._moonArchive.profileFieldKeyPlaceholder" style="width: 160px;"/>
						<MkInput v-model="pf.value" :placeholder="i18n.ts._moonArchive.profileFieldValuePlaceholder" style="flex: 1;"/>
						<MkButton inline :disabled="idx === 0" @click="moveProfileField(idx, -1)"><i class="ti ti-arrow-up"></i></MkButton>
						<MkButton inline :disabled="idx === profileFields.length - 1" @click="moveProfileField(idx, 1)"><i class="ti ti-arrow-down"></i></MkButton>
						<MkButton inline danger @click="profileFields.splice(idx, 1)"><i class="ti ti-trash"></i></MkButton>
					</div>
					<div>
						<MkButton inline @click="profileFields.push({ key: '', value: '' })">
							<i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addProfileField }}
						</MkButton>
					</div>
				</div>
			</MkFolder>

			<div class="_gaps_s">
				<MkTextarea v-model="bioMarkdown" :placeholder="i18n.ts._moonArchive.bioMarkdownPlaceholder">
					<template #label>{{ i18n.ts._moonArchive.bioMarkdown }}</template>
				</MkTextarea>
				<MkFolder v-if="bioMarkdown.trim()">
					<template #label>{{ i18n.ts.preview }}</template>
					<!-- eslint-disable-next-line vue/no-v-html -->
					<div :class="$style.mdPreview" v-html="renderedBio"></div>
				</MkFolder>
			</div>

			<MkFolder :defaultOpen="externalUrls.length > 0">
				<template #label>{{ i18n.ts._moonArchive.externalUrls }} ({{ externalUrls.length }})</template>
				<div class="_gaps_s">
					<div v-for="(u, idx) in externalUrls" :key="idx" :class="$style.row">
						<MkInput v-model="u.label" placeholder="いあきゃら等" style="width: 150px;"/>
						<MkInput v-model="u.url" placeholder="https://..." style="flex: 1;"/>
						<MkButton inline danger @click="externalUrls.splice(idx, 1)"><i class="ti ti-trash"></i></MkButton>
					</div>
					<div>
						<MkButton inline @click="externalUrls.push({ label: '', url: '' })">
							<i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addUrl }}
						</MkButton>
					</div>
				</div>
			</MkFolder>

			<MkFolder>
				<template #label>{{ i18n.ts._moonArchive.privateMemo }}</template>
				<MkTextarea v-model="memo"/>
			</MkFolder>

			<div v-if="tags.length > 0">
				<div :class="$style.fieldLabel">{{ i18n.ts._moonArchive.tags }}</div>
				<div :class="$style.tagList">
					<button
						v-for="tag in tags"
						:key="tag.id"
						type="button"
						class="_button"
						:class="[$style.tagChip, selectedTagIds.includes(tag.id) ? $style.tagChipActive : null]"
						@click="toggleTag(tag.id)"
					>
						#{{ tag.name }}
					</button>
				</div>
			</div>
		</div>

		<div :class="$style.footer">
			<MkButton :disabled="saving" @click="windowEl?.close()">{{ i18n.ts.cancel }}</MkButton>
			<MkButton primary :disabled="saving || uploading" @click="save">{{ i18n.ts.save }}</MkButton>
		</div>
	</div>
</MkWindow>
</template>

<script lang="ts" setup>
import { computed, ref, useTemplateRef } from 'vue';
import MkWindow from '@/components/MkWindow.vue';
import MkButton from '@/components/MkButton.vue';
import MkInput from '@/components/MkInput.vue';
import MkTextarea from '@/components/MkTextarea.vue';
import MkSelect from '@/components/MkSelect.vue';
import MkSwitch from '@/components/MkSwitch.vue';
import MkFolder from '@/components/MkFolder.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { chooseDriveFile, uploadFile } from '@/utility/drive.js';
import { i18n } from '@/i18n.js';
import { useMkSelect } from '@/composables/use-mkselect.js';
import {
	compressMoonArchiveImage,
	MOON_ALLOWED_IMAGE_TYPES,
	MOON_MAX_IMAGE_BYTES,
} from './image-compress.js';
import { renderMoonMarkdown } from './markdown-lite.js';
import { MOON_MAX_DETAIL_IMAGES } from './types.js';
import type {
	MoonArchiveVisibility,
	MoonCharacterProfileField,
	MoonCharacterStatus,
	MoonExternalUrl,
	MoonPackedCharacter,
	MoonPackedCoverFile,
	MoonPackedTag,
} from './types.js';

const props = defineProps<{
	character?: MoonPackedCharacter | null;
	tags: MoonPackedTag[];
}>();

const emit = defineEmits<{
	(ev: 'saved', character: MoonPackedCharacter): void;
	(ev: 'closed'): void;
}>();

const windowEl = useTemplateRef('windowEl');
const avatarInputEl = useTemplateRef('avatarInputEl');
const bgInputEl = useTemplateRef('bgInputEl');
const detailInputEl = useTemplateRef('detailInputEl');
const saving = ref(false);
const uploading = ref(false);

const name = ref(props.character?.name ?? '');
const ruby = ref(props.character?.ruby ?? '');
const system = ref(props.character?.system ?? 'CoC6');
const summary = ref(props.character?.summary ?? '');
const themeColor = ref(props.character?.themeColor ?? '');
const themeColorPicker = ref(props.character?.themeColor ?? '#66aa88');
const avatarFile = ref<MoonPackedCoverFile | null>(props.character?.avatarFile ?? null);
const backgroundFile = ref<MoonPackedCoverFile | null>(props.character?.backgroundFile ?? null);
const detailFiles = ref<MoonPackedCoverFile[]>((props.character?.detailFiles ?? []).map(f => ({ ...f })));
const profileFields = ref<MoonCharacterProfileField[]>(
	props.character?.profileFields.length
		? props.character.profileFields.map(pf => ({ ...pf }))
		: [
			{ key: '職業', value: '' },
			{ key: '年齢', value: '' },
			{ key: '身長', value: '' },
		],
);
const bioMarkdown = ref(props.character?.bioMarkdown ?? '');
const externalUrls = ref<MoonExternalUrl[]>((props.character?.externalUrls ?? []).map(u => ({ ...u })));
const memo = ref(props.character?.memo ?? '');
const selectedTagIds = ref<string[]>((props.character?.tags ?? []).map(t => t.id));

const renderedBio = computed(() => renderMoonMarkdown(bioMarkdown.value));

const { model: status, def: statusSelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.charStatusAlive, value: 'alive' as MoonCharacterStatus },
		{ label: i18n.ts._moonArchive.charStatusLost, value: 'lost' as MoonCharacterStatus },
		{ label: i18n.ts._moonArchive.charStatusMissing, value: 'missing' as MoonCharacterStatus },
		{ label: i18n.ts._moonArchive.charStatusRetired, value: 'retired' as MoonCharacterStatus },
		{ label: i18n.ts._moonArchive.charStatusOther, value: 'other' as MoonCharacterStatus },
	],
	initialValue: (props.character?.status ?? 'alive') as MoonCharacterStatus,
});

const { model: visibility, def: visibilitySelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.visibilityLocal, value: 'local' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityPublic, value: 'public' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityPrivate, value: 'private' as MoonArchiveVisibility },
	],
	initialValue: (props.character?.visibility ?? 'local') as MoonArchiveVisibility,
});

function onColorSwatchInput() {
	themeColor.value = themeColorPicker.value;
}

async function uploadCompressed(rawFile: File): Promise<MoonPackedCoverFile> {
	const compressed = await compressMoonArchiveImage(rawFile);
	const { filePromise } = uploadFile(compressed, { name: compressed.name });
	const uploaded = await filePromise;
	return {
		id: uploaded.id,
		url: uploaded.url,
		thumbnailUrl: uploaded.thumbnailUrl ?? null,
		name: uploaded.name,
		type: uploaded.type,
		size: uploaded.size,
		blurhash: uploaded.blurhash ?? null,
		isSensitive: uploaded.isSensitive,
	};
}

async function handleImageError(err: any) {
	const code = err?.message;
	if (code === 'UNSUPPORTED_MEDIA_TYPE') {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
	} else if (code === 'IMAGE_TOO_LARGE') {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverTooLarge });
	} else {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function onSingleImageInput(ev: Event, target: 'avatar' | 'bg') {
	const input = ev.target as HTMLInputElement;
	const rawFile = input.files?.[0];
	input.value = '';
	if (!rawFile) return;
	uploading.value = true;
	try {
		const packed = await uploadCompressed(rawFile);
		if (target === 'avatar') avatarFile.value = packed;
		else backgroundFile.value = packed;
	} catch (err) {
		await handleImageError(err);
	} finally {
		uploading.value = false;
	}
}

async function pickSingleImageFromDrive(target: 'avatar' | 'bg') {
	const files = await chooseDriveFile({ multiple: false });
	const selected = files[0];
	if (!selected) return;
	if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(selected.type)) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		return;
	}
	if (selected.size > MOON_MAX_IMAGE_BYTES) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverDriveFileTooLarge });
		return;
	}
	const packed: MoonPackedCoverFile = {
		id: selected.id,
		url: selected.url,
		thumbnailUrl: selected.thumbnailUrl ?? null,
		name: selected.name,
		type: selected.type,
		size: selected.size,
		blurhash: selected.blurhash ?? null,
		isSensitive: selected.isSensitive,
	};
	if (target === 'avatar') avatarFile.value = packed;
	else backgroundFile.value = packed;
}

async function onDetailFilesInput(ev: Event) {
	const input = ev.target as HTMLInputElement;
	const rawFiles = Array.from(input.files ?? []);
	input.value = '';
	if (rawFiles.length === 0) return;
	const remaining = MOON_MAX_DETAIL_IMAGES - detailFiles.value.length;
	if (remaining <= 0) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.detailImagesLimitReached });
		return;
	}
	uploading.value = true;
	try {
		for (const rawFile of rawFiles.slice(0, remaining)) {
			const packed = await uploadCompressed(rawFile);
			if (!detailFiles.value.some(f => f.id === packed.id)) {
				detailFiles.value = [...detailFiles.value, packed];
			}
		}
	} catch (err) {
		await handleImageError(err);
	} finally {
		uploading.value = false;
	}
}

async function pickDetailFromDrive() {
	const files = await chooseDriveFile({ multiple: true });
	for (const selected of files) {
		if (detailFiles.value.length >= MOON_MAX_DETAIL_IMAGES) break;
		if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(selected.type)) {
			await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
			continue;
		}
		if (selected.size > MOON_MAX_IMAGE_BYTES) {
			await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverDriveFileTooLarge });
			continue;
		}
		if (!detailFiles.value.some(f => f.id === selected.id)) {
			detailFiles.value = [...detailFiles.value, {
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

function moveDetail(idx: number, delta: number) {
	const target = idx + delta;
	if (target < 0 || target >= detailFiles.value.length) return;
	const list = [...detailFiles.value];
	[list[idx], list[target]] = [list[target], list[idx]];
	detailFiles.value = list;
}

async function toggleDetailSensitive(df: MoonPackedCoverFile, next: boolean) {
	try {
		await misskeyApi('drive/files/update', {
			fileId: df.id,
			isSensitive: next,
		});
		df.isSensitive = next;
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

function moveProfileField(idx: number, delta: number) {
	const target = idx + delta;
	if (target < 0 || target >= profileFields.value.length) return;
	const list = [...profileFields.value];
	[list[idx], list[target]] = [list[target], list[idx]];
	profileFields.value = list;
}

function toggleTag(id: string) {
	if (selectedTagIds.value.includes(id)) {
		selectedTagIds.value = selectedTagIds.value.filter(x => x !== id);
	} else {
		selectedTagIds.value = [...selectedTagIds.value, id];
	}
}

async function save() {
	if (!name.value.trim()) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.characterNameRequired });
		return;
	}
	saving.value = true;
	try {
		const payload = {
			visibility: visibility.value,
			name: name.value.trim(),
			ruby: ruby.value.trim() || null,
			system: system.value.trim(),
			status: status.value,
			themeColor: themeColor.value.trim() || null,
			summary: summary.value.trim() || null,
			profileFields: profileFields.value.filter(pf => pf.key.trim() || pf.value.trim()),
			bioMarkdown: bioMarkdown.value.trim() || null,
			externalUrls: externalUrls.value.filter(u => u.url.trim().length > 0),
			avatarFileId: avatarFile.value?.id ?? null,
			backgroundFileId: backgroundFile.value?.id ?? null,
			detailFileIds: detailFiles.value.map(f => f.id),
			memo: memo.value.trim() || null,
			tagIds: selectedTagIds.value,
		};
		const saved = props.character
			? await (misskeyApi as any)('moon/archive/characters/update', { id: props.character.id, ...payload }) as MoonPackedCharacter
			: await (misskeyApi as any)('moon/archive/characters/create', payload) as MoonPackedCharacter;
		emit('saved', saved);
		os.success();
		windowEl.value?.close();
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	} finally {
		saving.value = false;
	}
}
</script>

<style lang="scss" module>
.root {
	display: flex;
	flex-direction: column;
	min-height: 100%;
}

.body {
	flex: 1;
	padding: 20px;
}

.notice {
	font-size: 0.84em;
	padding: 8px 12px;
	border-radius: 8px;
	background: var(--MI_THEME-accentedBg);
}

.grid2 {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
	gap: 10px;
}

.grid3 {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
	gap: 10px;
}

.row {
	display: flex;
	gap: 6px;
	align-items: center;
	flex-wrap: wrap;
}

.fieldLabel {
	font-size: 0.85em;
	opacity: 0.8;
	margin-bottom: 6px;
}

.hint {
	font-size: 0.8em;
	opacity: 0.72;
}

.colorPickerField {
	display: flex;
	flex-direction: column;
}

.colorRow {
	display: flex;
	align-items: center;
	gap: 8px;
}

.colorSwatch {
	width: 38px;
	height: 38px;
	border: none;
	background: transparent;
	cursor: pointer;
	padding: 0;
}

.imageBox {
	padding: 12px;
	border-radius: 10px;
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.singlePreview {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.avatarPreviewImg {
	width: 96px;
	height: 96px;
	object-fit: cover;
	border-radius: 12px;
	background: var(--MI_THEME-bg);
}

.bgPreviewImg {
	width: 100%;
	aspect-ratio: 16 / 9;
	object-fit: cover;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
}

.imgMetaRow {
	display: flex;
	justify-content: space-between;
	align-items: center;
	font-size: 0.8em;
	opacity: 0.82;
}

.imgBtns {
	display: flex;
	gap: 6px;
	flex-wrap: wrap;
}

.detailGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
	gap: 10px;
}

.detailItem {
	border-radius: 8px;
	overflow: hidden;
}

.detailThumbWrap {
	position: relative;
	overflow: hidden;
	background: var(--MI_THEME-bg);
}

.detailThumb {
	width: 100%;
	aspect-ratio: 16 / 10;
	object-fit: cover;
	display: block;
	transition: filter 0.15s ease;
}

.detailBlurred {
	filter: blur(12px);
	transform: scale(1.06);
}

.detailBlurBadge {
	position: absolute;
	top: 6px;
	left: 6px;
	padding: 2px 6px;
	border-radius: 6px;
	background: rgba(0, 0, 0, 0.72);
	color: #fff;
	font-size: 0.8em;
}

.detailSpoilerRow {
	padding: 4px 8px 8px;
	border-top: 1px solid var(--MI_THEME-divider);
	font-size: 0.8em;
}

.mdPreview {
	font-size: 0.92em;
	line-height: 1.65;

	:global(.moon-md-table-wrap) {
		overflow-x: auto;
		margin: 8px 0;
	}

	:global(table) {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9em;
	}

	:global(th), :global(td) {
		border: 1px solid var(--MI_THEME-divider);
		padding: 6px 10px;
	}

	:global(th) {
		background: var(--MI_THEME-bg);
	}
}

.tagList {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.tagChip {
	padding: 4px 10px;
	border-radius: 999px;
	border: 1px solid var(--MI_THEME-divider);
	font-size: 0.85em;
}

.tagChipActive {
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	border-color: var(--MI_THEME-accent);
}

.footer {
	position: sticky;
	bottom: 0;
	display: flex;
	justify-content: flex-end;
	gap: 10px;
	padding: 12px 20px;
	background: var(--MI_THEME-panel);
	border-top: 1px solid var(--MI_THEME-divider);
}
</style>
