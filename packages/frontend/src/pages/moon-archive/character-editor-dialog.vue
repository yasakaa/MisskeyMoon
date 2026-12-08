<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MkWindow
	ref="windowEl"
	:initialWidth="720"
	:initialHeight="800"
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
				<MkInput v-model="summary" placeholder="例: 私立探偵">
					<template #label>{{ i18n.ts._moonArchive.characterSummary }}</template>
				</MkInput>
				<div :class="$style.colorPickerField">
					<div :class="$style.fieldLabel">{{ i18n.ts._moonArchive.imageColor }}</div>
					<div :class="$style.colorRow">
						<input v-model="themeColorPicker" type="color" :class="$style.colorSwatch" @input="onColorSwatchInput"/>
						<MkInput v-model="themeColor" placeholder="#66aa88" style="flex: 1;"/>
						<MkButton v-if="themeColor" inline @click="themeColor = ''"><i class="ti ti-x"></i></MkButton>
					</div>
				</div>
			</div>

			<!-- Profile / Portrait images (up to 3, 1st = main list thumbnail) -->
			<div class="_panel" :class="$style.imageBox">
				<div :class="$style.imageBoxHeader">
					<div :class="$style.fieldLabel" style="margin-bottom: 0;">
						<i class="ti ti-user-circle"></i> {{ i18n.ts._moonArchive.profileImagesTitle }} ({{ profileImages.length }} / {{ MOON_MAX_PROFILE_IMAGES }})
					</div>
					<span :class="$style.hint">{{ i18n.ts._moonArchive.profileImagesHint }}</span>
				</div>
				<div v-if="profileImages.length > 0" :class="$style.profileImgGrid">
					<div v-for="(img, idx) in profileImages" :key="img.id" class="_panel" :class="$style.profileImgCard">
						<div :class="$style.profileThumbWrap">
							<img :src="img.thumbnailUrl ?? img.url" :alt="img.name" :class="$style.profilePreviewImg"/>
							<span v-if="idx === 0" :class="$style.mainBadge">{{ i18n.ts._moonArchive.mainThumbnailBadge }}</span>
						</div>
						<div :class="$style.imgMetaRow" style="padding: 6px 8px;">
							<span>{{ Math.max(1, Math.round(img.size / 1024)) }} KB</span>
							<div style="display: inline-flex; gap: 3px;">
								<MkButton inline :disabled="idx === 0" @click="moveProfileImage(idx, -1)"><i class="ti ti-arrow-left"></i></MkButton>
								<MkButton inline :disabled="idx === profileImages.length - 1" @click="moveProfileImage(idx, 1)"><i class="ti ti-arrow-right"></i></MkButton>
								<MkButton inline danger @click="profileImages.splice(idx, 1)"><i class="ti ti-trash"></i></MkButton>
							</div>
						</div>
					</div>
				</div>
				<div v-if="profileImages.length < MOON_MAX_PROFILE_IMAGES" :class="$style.imgBtns">
					<input ref="avatarInputEl" type="file" accept="image/webp,image/png,image/jpeg,image/avif" multiple style="display: none;" @change="onProfileImagesInput"/>
					<MkButton inline primary :disabled="uploading" @click="avatarInputEl?.click()">
						<i class="ti ti-upload"></i> {{ uploading ? i18n.ts.loading : i18n.ts._moonArchive.uploadCoverImage }}
					</MkButton>
					<MkButton inline :disabled="uploading" @click="pickProfileImagesFromDrive">
						<i class="ti ti-cloud"></i> {{ i18n.ts._moonArchive.pickCoverFromDrive }}
					</MkButton>
				</div>
			</div>

			<!-- Dedicated Character Icon (optional, 1 image, supports cropping for charts/badges) -->
			<div class="_panel" :class="$style.imageBox">
				<div :class="$style.imageBoxHeader">
					<div :class="$style.fieldLabel" style="margin-bottom: 0;">
						<i class="ti ti-face-id"></i> {{ i18n.ts._moonArchive.characterIconTitle }}
					</div>
					<span :class="$style.hint">{{ i18n.ts._moonArchive.characterIconHint }}</span>
				</div>
				<div :class="$style.iconEditorRow">
					<div :class="$style.iconPreviewBox">
						<img
							v-if="iconFile"
							:src="iconFile.thumbnailUrl ?? iconFile.url"
							:alt="iconFile.name"
							:class="$style.iconPreviewImg"
						/>
						<div v-else :class="$style.iconPreviewEmpty">
							<i class="ti ti-user-square-rounded"></i>
						</div>
					</div>
					<div :class="$style.iconControls">
						<input ref="iconCropInputEl" type="file" accept="image/webp,image/png,image/jpeg,image/avif" style="display: none;" @change="ev => onIconFileInput(ev, false)"/>
						<input ref="iconRawInputEl" type="file" accept="image/webp,image/png,image/jpeg,image/avif" style="display: none;" @change="ev => onIconFileInput(ev, true)"/>
						<div :class="$style.imgBtns">
							<MkButton inline primary :disabled="uploading" @click="iconCropInputEl?.click()">
								<i class="ti ti-crop"></i> {{ i18n.ts._moonArchive.uploadAndCropIcon }}
							</MkButton>
							<MkButton inline :disabled="uploading" @click="iconRawInputEl?.click()">
								<i class="ti ti-upload"></i> {{ i18n.ts._moonArchive.uploadIconDirect }}
							</MkButton>
							<MkButton inline :disabled="uploading" @click="pickIconFromDrive">
								<i class="ti ti-cloud"></i> {{ i18n.ts._moonArchive.pickCoverFromDrive }}
							</MkButton>
							<MkButton v-if="profileImages.length > 0" inline :disabled="uploading" @click="cropIconFromPortrait">
								<i class="ti ti-scissors"></i> {{ i18n.ts._moonArchive.cropIconFromPortrait }}
							</MkButton>
						</div>
						<div v-if="iconFile" :class="$style.imgBtns">
							<MkButton inline :disabled="uploading" @click="recropCurrentIcon">
								<i class="ti ti-crop"></i> {{ i18n.ts._moonArchive.recropIcon }}
							</MkButton>
							<MkButton inline danger :disabled="uploading" @click="iconFile = null">
								<i class="ti ti-trash"></i> {{ i18n.ts.delete }}
							</MkButton>
						</div>
					</div>
				</div>
			</div>

			<!-- Alignment & Arcana -->
			<div :class="$style.grid3">
				<MkSelect v-model="alignment" :items="alignmentSelectDef">
					<template #label>{{ i18n.ts._moonArchive.alignment }}</template>
				</MkSelect>
				<MkSelect v-model="arcana" :items="arcanaSelectDef">
					<template #label>{{ i18n.ts._moonArchive.arcana }}</template>
				</MkSelect>
				<MkSelect v-if="arcana" v-model="arcanaPosition" :items="arcanaPositionSelectDef">
					<template #label>{{ i18n.ts._moonArchive.arcanaPosition }}</template>
				</MkSelect>
			</div>

			<!-- Sortable Basic Specs + Birthday Calendar/Notify toggles -->
			<MkFolder :defaultOpen="true">
				<template #label>{{ i18n.ts._moonArchive.specsSection }}</template>
				<div class="_gaps_s">
					<div :class="$style.grid4">
						<MkSelect v-model="gender" :items="genderSelectDef">
							<template #label>{{ i18n.ts._moonArchive.gender }}</template>
						</MkSelect>
						<MkInput v-model="ageStr" type="text" placeholder="例: 24">
							<template #label>{{ i18n.ts._moonArchive.age }}</template>
						</MkInput>
						<MkInput v-model="heightStr" type="text" placeholder="例: 175">
							<template #label>{{ i18n.ts._moonArchive.heightCm }}</template>
						</MkInput>
						<MkInput v-model="weightStr" type="text" placeholder="例: 62">
							<template #label>{{ i18n.ts._moonArchive.weightKg }}</template>
						</MkInput>
					</div>
					<div :class="$style.birthdayRow">
						<MkInput v-model="birthdayYearStr" type="text" :placeholder="i18n.ts._moonArchive.birthdayYearPlaceholder" style="width: 120px;">
							<template #label>{{ i18n.ts._moonArchive.birthdayYear }}</template>
						</MkInput>
						<MkInput v-model="birthdayMonthStr" type="text" placeholder="1〜12" style="width: 90px;">
							<template #label>{{ i18n.ts._moonArchive.birthdayMonth }}</template>
						</MkInput>
						<MkInput v-model="birthdayDayStr" type="text" placeholder="1〜31" style="width: 90px;">
							<template #label>{{ i18n.ts._moonArchive.birthdayDay }}</template>
						</MkInput>
						<span v-if="liveZodiacLabel" :class="$style.zodiacChip">
							{{ liveZodiacLabel }}
						</span>
					</div>
					<div :class="$style.hint">{{ i18n.ts._moonArchive.birthdayAnnualHint }}</div>
					<div v-if="parsedBirthMonth != null && parsedBirthDay != null" :class="$style.birthdayToggles">
						<MkSwitch v-model="showBirthdayOnCalendar">
							<template #label>{{ i18n.ts._moonArchive.showBirthdayOnCalendar }}</template>
						</MkSwitch>
						<MkSwitch v-model="notifyBirthday">
							<template #label>{{ i18n.ts._moonArchive.notifyBirthday }}</template>
						</MkSwitch>
					</div>
				</div>
			</MkFolder>

			<!-- Additional Detail Images (max 4, with blur toggle) -->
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

			<!-- Custom Profile Fields (remembers previous labels!) -->
			<MkFolder :defaultOpen="true">
				<template #label>{{ i18n.ts._moonArchive.profileFields }} ({{ profileFields.length }})</template>
				<div class="_gaps_s">
					<div :class="$style.hint">{{ i18n.ts._moonArchive.profileFieldsMemoryHint }}</div>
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

			<!-- MFM + Table Bio -->
			<div class="_gaps_s">
				<div :class="$style.fieldHeaderRow">
					<span :class="$style.fieldLabel" style="margin-bottom: 0;">{{ i18n.ts._moonArchive.bioMarkdown }}</span>
					<span :class="$style.charCount">{{ bioMarkdown.length }} / 20000</span>
				</div>
				<MoonFormatToolbar @insert="snippet => appendBio(snippet)"/>
				<MkTextarea v-model="bioMarkdown" :placeholder="i18n.ts._moonArchive.bioMarkdownPlaceholder"/>
				<MkFolder v-if="bioMarkdown.trim()">
					<template #label>{{ i18n.ts.preview }}</template>
					<MoonRichText :text="bioMarkdown"/>
				</MkFolder>
			</div>

			<!-- CW-style Spoiler Memo -->
			<MkFolder :defaultOpen="Boolean(spoilerNotice || spoilerBody)">
				<template #label>{{ i18n.ts._moonArchive.spoilerMemoSection }}</template>
				<div class="_gaps_s">
					<div :class="$style.guidelineNotice">
						<i class="ti ti-alert-triangle"></i> {{ i18n.ts._moonArchive.spoilerGuidelineNotice }}
					</div>
					<MkInput v-model="spoilerNotice" :placeholder="i18n.ts._moonArchive.spoilerNoticePlaceholder">
						<template #label>{{ i18n.ts._moonArchive.spoilerNoticeLabel }} ({{ spoilerNotice.length }} / 256)</template>
					</MkInput>
					<div :class="$style.fieldHeaderRow">
						<span :class="$style.fieldLabel" style="margin-bottom: 0;">{{ i18n.ts._moonArchive.spoilerBodyLabel }}</span>
						<span :class="$style.charCount">{{ spoilerBody.length }} / 20000</span>
					</div>
					<MoonFormatToolbar @insert="snippet => appendSpoiler(snippet)"/>
					<MkTextarea v-model="spoilerBody"/>
					<MkFolder v-if="spoilerBody.trim()">
						<template #label>{{ i18n.ts.preview }}</template>
						<MoonRichText :text="spoilerBody"/>
					</MkFolder>
				</div>
			</MkFolder>

			<!-- External URLs -->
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

			<!-- Related Misskey Clips (max 5) -->
			<MkFolder v-if="availableClips.length > 0" :defaultOpen="selectedClipIds.length > 0">
				<template #label>{{ i18n.ts._moonArchive.relatedClipsTitle }} ({{ selectedClipIds.length }} / 5)</template>
				<div :class="$style.tagList">
					<button
						v-for="cl in availableClips"
						:key="cl.id"
						type="button"
						class="_button"
						:class="[$style.tagChip, selectedClipIds.includes(cl.id) ? $style.tagChipActive : null]"
						@click="toggleClip(cl.id)"
					>
						<i class="ti" :class="cl.isPublic ? 'ti-paperclip' : 'ti-lock'"></i> {{ cl.name }}
						<span v-if="!cl.isPublic" style="opacity: 0.72; font-size: 0.88em;">({{ i18n.ts._moonArchive.visibilityPrivate }})</span>
					</button>
				</div>
			</MkFolder>

			<!-- Private Memo (owner only) -->
			<MkFolder>
				<template #label>{{ i18n.ts._moonArchive.privateMemo }} ({{ memo.length }} / 20000)</template>
				<MkTextarea v-model="memo"/>
			</MkFolder>

			<!-- Tags -->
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
import { computed, onMounted, ref, useTemplateRef } from 'vue';
import type * as Misskey from 'misskey-js';
import MkWindow from '@/components/MkWindow.vue';
import MkButton from '@/components/MkButton.vue';
import MkInput from '@/components/MkInput.vue';
import MkTextarea from '@/components/MkTextarea.vue';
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
import { fetchImageUrlAsFile, launchUploaderSafe, uploadCharacterIconFile } from './icon-cropper.js';
import {
	getSavedDefaultVisibility,
	getSavedProfileFieldKeys,
	getWesternZodiac,
	MOON_ALLOWED_IMAGE_TYPES,
	MOON_MAJOR_ARCANA,
	MOON_MAX_DETAIL_IMAGES,
	MOON_MAX_PROFILE_IMAGES,
	saveDefaultVisibility,
	saveProfileFieldKeys,
} from './types.js';
import type {
	MoonArchiveVisibility,
	MoonCharacterAlignment,
	MoonCharacterArcanaPosition,
	MoonCharacterGender,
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
	initialPreset?: {
		alignment?: MoonCharacterAlignment;
		arcana?: string;
		arcanaPosition?: MoonCharacterArcanaPosition;
		gender?: MoonCharacterGender;
		system?: string;
		status?: MoonCharacterStatus;
	} | null;
}>();

const emit = defineEmits<{
	(ev: 'saved', character: MoonPackedCharacter): void;
	(ev: 'closed'): void;
}>();

const windowEl = useTemplateRef('windowEl');
const avatarInputEl = useTemplateRef('avatarInputEl');
const iconCropInputEl = useTemplateRef('iconCropInputEl');
const iconRawInputEl = useTemplateRef('iconRawInputEl');
const detailInputEl = useTemplateRef('detailInputEl');
const saving = ref(false);
const uploading = ref(false);

const name = ref(props.character?.name ?? '');
const ruby = ref(props.character?.ruby ?? '');
const system = ref(props.character?.system ?? props.initialPreset?.system ?? 'CoC6');
const summary = ref(props.character?.summary ?? '');
const themeColor = ref(props.character?.themeColor ?? '');
const themeColorPicker = ref(props.character?.themeColor ?? '#66aa88');
const profileImages = ref<MoonPackedCoverFile[]>([
	...(props.character?.avatarFile ? [{ ...props.character.avatarFile }] : []),
	...(props.character?.profileFiles ?? []).map(f => ({ ...f })),
].slice(0, MOON_MAX_PROFILE_IMAGES));
const iconFile = ref<MoonPackedCoverFile | null>(props.character?.iconFile ? { ...props.character.iconFile } : null);
const detailFiles = ref<MoonPackedCoverFile[]>((props.character?.detailFiles ?? []).map(f => ({ ...f })));

const ageStr = ref(props.character?.age != null ? String(props.character.age) : '');
const heightStr = ref(props.character?.heightCm != null ? String(props.character.heightCm) : '');
const weightStr = ref(props.character?.weightKg != null ? String(props.character.weightKg) : '');
const birthdayYearStr = ref(props.character?.birthdayYear != null ? String(props.character.birthdayYear) : '');
const birthdayMonthStr = ref(props.character?.birthdayMonth != null ? String(props.character.birthdayMonth) : '');
const birthdayDayStr = ref(props.character?.birthdayDay != null ? String(props.character.birthdayDay) : '');
const showBirthdayOnCalendar = ref(props.character?.showBirthdayOnCalendar ?? false);
const notifyBirthday = ref(props.character?.notifyBirthday ?? false);

const parsedBirthMonth = computed(() => {
	const m = parseOptionalInt(birthdayMonthStr.value);
	return m != null && m >= 1 && m <= 12 ? m : null;
});
const parsedBirthDay = computed(() => {
	const d = parseOptionalInt(birthdayDayStr.value);
	return d != null && d >= 1 && d <= 31 ? d : null;
});
const liveZodiacLabel = computed(() => {
	const z = getWesternZodiac(parsedBirthMonth.value, parsedBirthDay.value);
	return z ? `${z.symbol} ${i18n.ts._moonArchive[z.key]}` : '';
});

const profileFields = ref<MoonCharacterProfileField[]>(
	props.character
		? props.character.profileFields.map(pf => ({ ...pf }))
		: getSavedProfileFieldKeys().map(key => ({ key, value: '' })),
);
const bioMarkdown = ref(props.character?.bioMarkdown ?? '');
const spoilerNotice = ref(props.character?.spoilerNotice ?? '');
const spoilerBody = ref(props.character?.spoilerBody ?? '');
const externalUrls = ref<MoonExternalUrl[]>((props.character?.externalUrls ?? []).map(u => ({ ...u })));
const memo = ref(props.character?.memo ?? '');
const selectedTagIds = ref<string[]>((props.character?.tags ?? []).map(t => t.id));
const availableClips = ref<Misskey.entities.Clip[]>([]);
const selectedClipIds = ref<string[]>([...(props.character?.clipIds ?? [])]);

function toggleClip(id: string) {
	if (selectedClipIds.value.includes(id)) {
		selectedClipIds.value = selectedClipIds.value.filter(x => x !== id);
	} else if (selectedClipIds.value.length < 5) {
		selectedClipIds.value = [...selectedClipIds.value, id];
	}
}

onMounted(async () => {
	try {
		availableClips.value = await misskeyApi('clips/list', {});
	} catch {
		// ignore clip list error
	}
});

function appendBio(snippet: string) {
	bioMarkdown.value = bioMarkdown.value ? `${bioMarkdown.value}${snippet}` : snippet.replace(/^\n/, '');
}

function appendSpoiler(snippet: string) {
	spoilerBody.value = spoilerBody.value ? `${spoilerBody.value}${snippet}` : snippet.replace(/^\n/, '');
}

const { model: status, def: statusSelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.charStatusAlive, value: 'alive' as MoonCharacterStatus },
		{ label: i18n.ts._moonArchive.charStatusLost, value: 'lost' as MoonCharacterStatus },
		{ label: i18n.ts._moonArchive.charStatusMissing, value: 'missing' as MoonCharacterStatus },
		{ label: i18n.ts._moonArchive.charStatusRetired, value: 'retired' as MoonCharacterStatus },
		{ label: i18n.ts._moonArchive.charStatusOther, value: 'other' as MoonCharacterStatus },
	],
	initialValue: (props.character?.status ?? props.initialPreset?.status ?? 'alive') as MoonCharacterStatus,
});

const { model: gender, def: genderSelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts.none, value: '' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderMale, value: 'male' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderFemale, value: 'female' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderAndrogynous, value: 'androgynous' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderIntersex, value: 'intersex' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderAgender, value: 'agender' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderUnknown, value: 'unknown' as MoonCharacterGender },
		{ label: i18n.ts._moonArchive.genderOther, value: 'other' as MoonCharacterGender },
	],
	initialValue: (props.character?.gender ?? props.initialPreset?.gender ?? '') as MoonCharacterGender,
});

const { model: visibility, def: visibilitySelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.visibilityPublic, value: 'public' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityLocal, value: 'local' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityPrivate, value: 'private' as MoonArchiveVisibility },
	],
	initialValue: (props.character?.visibility ?? getSavedDefaultVisibility('character')) as MoonArchiveVisibility,
});

const { model: alignment, def: alignmentSelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts.none, value: '' as MoonCharacterAlignment },
		{ label: i18n.ts._moonArchive.alignLG, value: 'lawful_good' as MoonCharacterAlignment },
		{ label: i18n.ts._moonArchive.alignNG, value: 'neutral_good' as MoonCharacterAlignment },
		{ label: i18n.ts._moonArchive.alignCG, value: 'chaotic_good' as MoonCharacterAlignment },
		{ label: i18n.ts._moonArchive.alignLN, value: 'lawful_neutral' as MoonCharacterAlignment },
		{ label: i18n.ts._moonArchive.alignTN, value: 'true_neutral' as MoonCharacterAlignment },
		{ label: i18n.ts._moonArchive.alignCN, value: 'chaotic_neutral' as MoonCharacterAlignment },
		{ label: i18n.ts._moonArchive.alignLE, value: 'lawful_evil' as MoonCharacterAlignment },
		{ label: i18n.ts._moonArchive.alignNE, value: 'neutral_evil' as MoonCharacterAlignment },
		{ label: i18n.ts._moonArchive.alignCE, value: 'chaotic_evil' as MoonCharacterAlignment },
	],
	initialValue: (props.character?.alignment ?? props.initialPreset?.alignment ?? '') as MoonCharacterAlignment,
});

const { model: arcana, def: arcanaSelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts.none, value: '' as string },
		...MOON_MAJOR_ARCANA.map(a => ({ label: a.label, value: a.id as string })),
	],
	initialValue: (props.character?.arcana ?? props.initialPreset?.arcana ?? '') as string,
});

const { model: arcanaPosition, def: arcanaPositionSelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.arcanaUpright, value: 'upright' as MoonCharacterArcanaPosition },
		{ label: i18n.ts._moonArchive.arcanaReversed, value: 'reversed' as MoonCharacterArcanaPosition },
	],
	initialValue: (props.character?.arcanaPosition || props.initialPreset?.arcanaPosition || 'upright') as MoonCharacterArcanaPosition,
});

function onColorSwatchInput() {
	themeColor.value = themeColorPicker.value;
}

function parseOptionalInt(raw: string): number | null {
	const t = raw.trim();
	if (!t) return null;
	const n = Number(t);
	return Number.isFinite(n) ? Math.trunc(n) : null;
}

function parseOptionalNum(raw: string): number | null {
	const t = raw.trim();
	if (!t) return null;
	const n = Number(t);
	return Number.isFinite(n) ? n : null;
}

async function uploadWithNativeUploader(rawFiles: File[]): Promise<MoonPackedCoverFile[]> {
	const validFiles = rawFiles.filter(f => (MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(f.type));
	if (validFiles.length === 0) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		return [];
	}
	const uploadedFiles = await launchUploaderSafe(validFiles, { multiple: validFiles.length > 1 });
	return uploadedFiles
		.filter(f => (MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(f.type))
		.map(uploaded => ({
			id: uploaded.id,
			url: uploaded.url,
			thumbnailUrl: uploaded.thumbnailUrl ?? null,
			name: uploaded.name,
			type: uploaded.type,
			size: uploaded.size,
			blurhash: uploaded.blurhash ?? null,
			isSensitive: uploaded.isSensitive,
		}));
}

async function onProfileImagesInput(ev: Event) {
	const input = ev.target as HTMLInputElement;
	const rawFiles = Array.from(input.files ?? []);
	input.value = '';
	if (rawFiles.length === 0) return;
	const remaining = MOON_MAX_PROFILE_IMAGES - profileImages.value.length;
	if (remaining <= 0) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.profileImagesLimitReached });
		return;
	}
	uploading.value = true;
	try {
		const uploaded = await uploadWithNativeUploader(rawFiles.slice(0, remaining));
		for (const packed of uploaded) {
			if (profileImages.value.length >= MOON_MAX_PROFILE_IMAGES) break;
			if (!profileImages.value.some(f => f.id === packed.id)) {
				profileImages.value = [...profileImages.value, packed];
			}
		}
	} catch (err: any) {
		if (err?.message === 'UNSUPPORTED_IMAGE_TYPE') {
			await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		} else if (err != null) {
			await os.alert({ type: 'error', text: err?.message ?? String(err) });
		}
	} finally {
		uploading.value = false;
	}
}

async function pickProfileImagesFromDrive() {
	const files = await chooseDriveFile({ multiple: true });
	for (const selected of files) {
		if (profileImages.value.length >= MOON_MAX_PROFILE_IMAGES) break;
		if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(selected.type)) {
			await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
			continue;
		}
		if (!profileImages.value.some(f => f.id === selected.id)) {
			profileImages.value = [...profileImages.value, {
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

function moveProfileImage(idx: number, delta: number) {
	const target = idx + delta;
	if (target < 0 || target >= profileImages.value.length) return;
	const list = [...profileImages.value];
	[list[idx], list[target]] = [list[target], list[idx]];
	profileImages.value = list;
}

async function onIconFileInput(ev: Event, skipCrop: boolean) {
	const input = ev.target as HTMLInputElement;
	const file = input.files?.[0];
	input.value = '';
	if (!file) return;
	uploading.value = true;
	try {
		const uploaded = await uploadCharacterIconFile(file, { aspectRatio: 1, skipCrop });
		if (uploaded) {
			iconFile.value = uploaded;
		}
	} catch (err: any) {
		if (err?.message === 'UNSUPPORTED_IMAGE_TYPE') {
			await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		} else if (err != null) {
			await os.alert({ type: 'error', text: err?.message ?? String(err) });
		}
	} finally {
		uploading.value = false;
	}
}

async function pickIconFromDrive() {
	const files = await chooseDriveFile({ multiple: false });
	const selected = files[0];
	if (!selected) return;
	if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(selected.type)) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		return;
	}
	iconFile.value = {
		id: selected.id,
		url: selected.url,
		thumbnailUrl: selected.thumbnailUrl ?? null,
		name: selected.name,
		type: selected.type,
		size: selected.size,
		blurhash: selected.blurhash ?? null,
		isSensitive: selected.isSensitive,
	};
}

async function cropFromUrlToIcon(url: string, fallbackName: string) {
	uploading.value = true;
	try {
		const sourceFile = await fetchImageUrlAsFile(url, fallbackName);
		const uploaded = await uploadCharacterIconFile(sourceFile, { aspectRatio: 1, skipCrop: false });
		if (uploaded) {
			iconFile.value = uploaded;
		}
	} catch (err: any) {
		if (err?.message === 'UNSUPPORTED_IMAGE_TYPE') {
			await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		} else if (err != null) {
			await os.alert({ type: 'error', text: err?.message ?? String(err) });
		}
	} finally {
		uploading.value = false;
	}
}

async function cropIconFromPortrait() {
	const target = profileImages.value[0];
	if (!target) return;
	await cropFromUrlToIcon(target.url, `${(name.value.trim() || 'character')}-icon.png`);
}

async function recropCurrentIcon() {
	if (!iconFile.value) return;
	await cropFromUrlToIcon(iconFile.value.url, iconFile.value.name || 'character-icon.png');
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
		const uploaded = await uploadWithNativeUploader(rawFiles.slice(0, remaining));
		for (const packed of uploaded) {
			if (detailFiles.value.length >= MOON_MAX_DETAIL_IMAGES) break;
			if (!detailFiles.value.some(f => f.id === packed.id)) {
				detailFiles.value = [...detailFiles.value, packed];
			}
		}
	} catch (err: any) {
		if (err?.message === 'UNSUPPORTED_IMAGE_TYPE') {
			await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		} else if (err != null) {
			await os.alert({ type: 'error', text: err?.message ?? String(err) });
		}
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
		const bYear = parseOptionalInt(birthdayYearStr.value);
		const bMonth = parsedBirthMonth.value;
		const bDay = parsedBirthDay.value;
		const filteredProfileFields = profileFields.value.filter(pf => pf.key.trim() || pf.value.trim());

		saveDefaultVisibility('character', visibility.value);
		saveProfileFieldKeys(profileFields.value.map(pf => pf.key));

		const payload = {
			visibility: visibility.value,
			name: name.value.trim(),
			ruby: ruby.value.trim() || null,
			system: system.value.trim(),
			status: status.value,
			gender: gender.value,
			themeColor: themeColor.value.trim() || null,
			summary: summary.value.trim() || null,
			alignment: alignment.value,
			arcana: arcana.value,
			arcanaPosition: arcana.value ? arcanaPosition.value : ('' as MoonCharacterArcanaPosition),
			age: parseOptionalInt(ageStr.value),
			heightCm: parseOptionalNum(heightStr.value),
			weightKg: parseOptionalNum(weightStr.value),
			birthdayYear: bYear,
			birthdayMonth: bMonth != null && bDay != null ? bMonth : null,
			birthdayDay: bMonth != null && bDay != null ? bDay : null,
			showBirthdayOnCalendar: bMonth != null && bDay != null ? showBirthdayOnCalendar.value : false,
			notifyBirthday: bMonth != null && bDay != null ? notifyBirthday.value : false,
			profileFields: filteredProfileFields,
			bioMarkdown: bioMarkdown.value.trim() || null,
			spoilerNotice: spoilerNotice.value.trim() || null,
			spoilerBody: spoilerBody.value.trim() || null,
			externalUrls: externalUrls.value.filter(u => u.url.trim().length > 0),
			avatarFileId: profileImages.value[0]?.id ?? null,
			iconFileId: iconFile.value?.id ?? null,
			profileFileIds: profileImages.value.slice(1, MOON_MAX_PROFILE_IMAGES).map(f => f.id),
			backgroundFileId: null,
			detailFileIds: detailFiles.value.map(f => f.id),
			clipIds: selectedClipIds.value,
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

.grid4 {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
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
	gap: 10px;
}

.imageBoxHeader {
	display: flex;
	justify-content: space-between;
	align-items: center;
	flex-wrap: wrap;
	gap: 6px;
}

.profileImgGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(155px, 1fr));
	gap: 10px;
}

.profileImgCard {
	border-radius: 10px;
	overflow: hidden;
	display: flex;
	flex-direction: column;
}

.profileThumbWrap {
	position: relative;
	background: var(--MI_THEME-bg);
}

.profilePreviewImg {
	width: 100%;
	aspect-ratio: 4 / 5;
	object-fit: cover;
	object-position: center top;
	display: block;
}

.mainBadge {
	position: absolute;
	top: 6px;
	left: 6px;
	padding: 2px 7px;
	border-radius: 6px;
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	font-size: 0.72em;
	font-weight: 700;
}

.iconEditorRow {
	display: flex;
	align-items: center;
	gap: 12px;
	flex-wrap: wrap;
}

.iconPreviewBox {
	width: 78px;
	height: 78px;
	border-radius: 12px;
	overflow: hidden;
	flex-shrink: 0;
	border: 1px solid var(--MI_THEME-divider);
	background:
		repeating-conic-gradient(rgba(128, 128, 128, 0.12) 0% 25%, transparent 0% 50%)
		50% / 14px 14px;
	display: flex;
	align-items: center;
	justify-content: center;
}

.iconPreviewImg {
	width: 100%;
	height: 100%;
	object-fit: contain;
	display: block;
}

.iconPreviewEmpty {
	font-size: 28px;
	opacity: 0.35;
}

.iconControls {
	flex: 1;
	min-width: 220px;
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.birthdayRow {
	display: flex;
	align-items: flex-end;
	flex-wrap: wrap;
	gap: 8px;
}

.zodiacChip {
	padding: 6px 12px;
	border-radius: 8px;
	background: var(--MI_THEME-accentedBg);
	font-weight: 700;
	font-size: 0.88em;
}

.fieldHeaderRow {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 8px;
}

.charCount {
	font-size: 0.78em;
	opacity: 0.7;
	font-variant-numeric: tabular-nums;
}

.guidelineNotice {
	font-size: 0.82em;
	padding: 8px 10px;
	border-radius: 8px;
	background: rgba(187, 128, 9, 0.16);
	border: 1px solid rgba(187, 128, 9, 0.35);
}

.birthdayToggles {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding-top: 4px;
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
