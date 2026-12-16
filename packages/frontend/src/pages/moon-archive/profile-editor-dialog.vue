<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MkWindow
	ref="windowEl"
	:initialWidth="820"
	:initialHeight="840"
	:canResize="true"
	@close="windowEl?.close()"
	@closed="emit('closed')"
>
	<template #header>{{ i18n.ts._moonArchive.profileEditTitle }}</template>

	<div :class="$style.root">
		<div :class="$style.body" class="_gaps_m">
			<!-- Basic Info & Theme -->
			<div class="_panel" :class="$style.box">
				<div :class="$style.boxTitle">{{ i18n.ts._moonArchive.profileBasicSection }}</div>
				<div :class="$style.grid2">
					<MkSelect v-model="visibility" :items="visibilityDef">
						<template #label>{{ i18n.ts._moonArchive.visibility }}</template>
					</MkSelect>
					<MkInput v-model="displayTitle" :maxlength="128" :placeholder="i18n.ts._moonArchive.profileDisplayTitlePlaceholder">
						<template #label>{{ i18n.ts._moonArchive.profileDisplayTitleLabel }}</template>
					</MkInput>
				</div>
				<MkInput v-model="subtitle" :maxlength="256" :placeholder="i18n.ts._moonArchive.profileSubtitlePlaceholder">
					<template #label>{{ i18n.ts._moonArchive.profileSubtitleLabel }}</template>
				</MkInput>

				<!-- Custom Banner -->
				<div class="_gaps_s">
					<span :class="$style.fieldLabel">{{ i18n.ts._moonArchive.profileBannerLabel }}</span>
					<div v-if="bannerPreviewUrl" :class="$style.bannerPreviewWrap">
						<img :src="bannerPreviewUrl" alt="" :class="$style.bannerPreview"/>
					</div>
					<div class="_buttons">
						<MkButton inline :disabled="uploadingBanner" @click="bannerInputEl?.click()">
							<i class="ti ti-upload"></i> {{ uploadingBanner ? i18n.ts.loading : i18n.ts._moonArchive.profileBannerUpload }}
						</MkButton>
						<MkButton inline @click="pickBannerFromDrive">
							<i class="ti ti-cloud"></i> {{ i18n.ts._moonArchive.profileBannerFromDrive }}
						</MkButton>
						<MkButton v-if="bannerFileId" inline @click="clearBanner">
							<i class="ti ti-refresh"></i> {{ i18n.ts._moonArchive.profileBannerClear }}
						</MkButton>
					</div>
					<input
						ref="bannerInputEl"
						type="file"
						accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
						style="display: none;"
						@change="onBannerFileInput"
					/>
					<div :class="$style.hint">{{ i18n.ts._moonArchive.profileBannerHint }}</div>
				</div>

				<!-- Pinned Notice -->
				<div class="_gaps_s">
					<div :class="$style.fieldHeaderRow">
						<span :class="$style.fieldLabel">{{ i18n.ts._moonArchive.profileNoticeLabel }}</span>
						<span :class="$style.charCount">{{ noticeText.length }} / 4000</span>
					</div>
					<MoonFormatToolbar @insert="snippet => insertNoticeSnippet(snippet)"/>
					<textarea
						ref="noticeTextareaEl"
						v-model="noticeText"
						maxlength="4000"
						rows="3"
						:placeholder="i18n.ts._moonArchive.profileNoticePlaceholder"
						:class="$style.textarea"
					></textarea>
				</div>
			</div>

			<!-- Theme Colors & Layout Preset -->
			<div class="_panel" :class="$style.box">
				<div :class="$style.fieldHeaderRow">
					<span :class="$style.boxTitle"><i class="ti ti-palette"></i> {{ i18n.ts._moonArchive.themeSectionTitle }}</span>
					<MkButton inline primary @click="syncFromMisskeyTheme">
						<i class="ti ti-color-picker"></i> {{ i18n.ts._moonArchive.themeSyncFromMisskeyBtn }}
					</MkButton>
				</div>
				<div :class="$style.hint">{{ i18n.ts._moonArchive.themeSectionHint }}</div>

				<div :class="$style.grid2">
					<MkSelect v-model="themeColorMode" :items="colorModeDef">
						<template #label>{{ i18n.ts._moonArchive.themeColorModeLabel }}</template>
					</MkSelect>
					<MkSelect v-model="themeLayoutPreset" :items="layoutPresetDef">
						<template #label>{{ i18n.ts._moonArchive.themeLayoutPresetLabel }}</template>
					</MkSelect>
				</div>

				<div :class="$style.colorField">
					<span :class="$style.fieldLabel">{{ i18n.ts._moonArchive.profileAccentColorLabel }}</span>
					<div :class="$style.colorRow">
						<input v-model="colorPickerVal" type="color" :class="$style.colorInput" @input="onPickAccentColor(colorPickerVal)"/>
						<MkInput v-model="accentColor" placeholder="#8b5cf6" style="flex: 1;"/>
						<MkButton v-if="accentColor" inline @click="accentColor = ''">
							<i class="ti ti-x"></i>
						</MkButton>
					</div>
				</div>

				<div v-if="themeBg && themePanel && themeFg" :class="$style.palettePreview">
					<div :class="$style.palettePreviewHead">
						<span v-if="themeName">{{ i18n.tsx._moonArchive.themeSyncedLabel({ name: themeName }) }}</span>
						<span v-else>{{ i18n.ts._moonArchive.themeCustomLabel }}</span>
					</div>
					<div :class="$style.swatchRow">
						<span :class="$style.swatchChip" :style="{ background: themeBg, color: themeFg }">BG {{ themeBg }}</span>
						<span :class="$style.swatchChip" :style="{ background: themePanel, color: themeFg }">Panel {{ themePanel }}</span>
						<span :class="$style.swatchChip" :style="{ background: accentColor || '#8b5cf6', color: '#ffffff' }">Accent {{ accentColor || '-' }}</span>
					</div>
					<div :class="$style.hint">
						{{ themeColorMode === 'full'
							? i18n.ts._moonArchive.themeSyncedPaletteHint
							: i18n.ts._moonArchive.themeSyncedAccentOnlyNotice }}
					</div>
				</div>
			</div>

			<!-- Collapsible Free Sections -->
			<div class="_panel" :class="$style.box">
				<div :class="$style.fieldHeaderRow">
					<span :class="$style.boxTitle">{{ i18n.ts._moonArchive.profileSectionsTitle }} ({{ sections.length }} / 20)</span>
					<div class="_buttons">
						<MkButton inline @click="applyTrpgTemplate">
							<i class="ti ti-sparkles"></i> {{ i18n.ts._moonArchive.profileApplyTemplateBtn }}
						</MkButton>
						<MkButton inline primary :disabled="sections.length >= 20" @click="addSection">
							<i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.profileAddSectionBtn }}
						</MkButton>
					</div>
				</div>
				<div :class="$style.hint">{{ i18n.ts._moonArchive.profileSectionsHint }}</div>

				<div v-if="sections.length > 0" class="_gaps_s">
					<div v-for="(sec, idx) in sections" :key="sec.id" :class="$style.sectionCard">
						<div :class="$style.sectionCardHead">
							<MkInput
								v-model="sec.title"
								:maxlength="100"
								:placeholder="i18n.ts._moonArchive.profileSectionTitlePlaceholder"
								style="flex: 1; min-width: 180px;"
							/>
							<div :class="$style.sectionControls">
								<button
									type="button"
									class="_button"
									:class="[$style.miniToggle, sec.layout === 'half' ? $style.miniToggleActive : null]"
									@click="sec.layout = sec.layout === 'half' ? 'full' : 'half'"
								>
									<i class="ti" :class="sec.layout === 'half' ? 'ti-columns-2' : 'ti-rectangle'"></i>
									{{ sec.layout === 'half' ? i18n.ts._moonArchive.profileSectionLayoutHalf : i18n.ts._moonArchive.profileSectionLayoutFull }}
								</button>
								<button
									type="button"
									class="_button"
									:class="[$style.miniToggle, sec.defaultOpen ? $style.miniToggleActive : null]"
									@click="sec.defaultOpen = !sec.defaultOpen"
								>
									<i class="ti" :class="sec.defaultOpen ? 'ti-chevron-down' : 'ti-chevron-right'"></i>
									{{ i18n.ts._moonArchive.profileSectionDefaultOpen }}
								</button>
								<MkButton inline :disabled="idx === 0" @click="moveSection(idx, -1)"><i class="ti ti-arrow-up"></i></MkButton>
								<MkButton inline :disabled="idx === sections.length - 1" @click="moveSection(idx, 1)"><i class="ti ti-arrow-down"></i></MkButton>
								<MkButton inline danger @click="removeSection(idx)"><i class="ti ti-trash"></i></MkButton>
							</div>
						</div>
						<textarea
							v-model="sec.body"
							maxlength="10000"
							rows="4"
							:placeholder="i18n.ts._moonArchive.profileSectionBodyPlaceholder"
							:class="$style.textarea"
						></textarea>
					</div>
				</div>
			</div>

			<!-- SNS & External Links (Misskey profile metadata style) -->
			<MkFolder :defaultOpen="true">
				<template #icon><i class="ti ti-link"></i></template>
				<template #label>{{ i18n.ts._moonArchive.profileLinksSection }} ({{ externalLinks.length }} / 12)</template>
				<div class="_gaps_s">
					<div :class="$style.hint">{{ i18n.ts._moonArchive.profileLinksHint }}</div>

					<MkDraggable
						v-if="externalLinks.length > 0"
						v-model="externalLinks"
						direction="vertical"
						withGaps
						manualDragStart
					>
						<template #default="{ item, dragStart }">
							<div :class="$style.linkDragItem">
								<button
									type="button"
									class="_button"
									:class="$style.dragHandle"
									tabindex="-1"
									:draggable="true"
									@dragstart.stop="dragStart"
								>
									<i class="ti ti-menu"></i>
								</button>
								<div :class="$style.linkDragForm">
									<FormSplit :minWidth="180">
										<MkInput
											v-model="item.label"
											small
											:placeholder="i18n.ts._moonArchive.profileLinkLabelPlaceholder"
										/>
										<MkInput
											v-model="item.url"
											small
											:placeholder="i18n.ts._moonArchive.profileLinkUrlPlaceholder"
										/>
									</FormSplit>
								</div>
								<button
									type="button"
									class="_button"
									:class="$style.linkRemoveBtn"
									:aria-label="i18n.ts.delete"
									@click="removeExternalLink(item.id)"
								>
									<i class="ti ti-x"></i>
								</button>
							</div>
						</template>
					</MkDraggable>

					<div :class="$style.linkPresetRow">
						<MkButton inline primary :disabled="externalLinks.length >= 12" @click="addExternalLink()">
							<i class="ti ti-plus"></i> {{ i18n.ts.add }}
						</MkButton>
						<button
							v-for="preset in LINK_PRESETS"
							:key="preset.label"
							type="button"
							class="_button"
							:class="$style.presetChip"
							:disabled="externalLinks.length >= 12"
							@click="addExternalLink(preset.label, preset.urlPrefix)"
						>
							+ {{ preset.label }}
						</button>
					</div>
				</div>
			</MkFolder>

			<!-- Display Modules & SNS Integration -->
			<div class="_panel" :class="$style.box">
				<div :class="$style.boxTitle">{{ i18n.ts._moonArchive.profileModulesSection }}</div>
				<div :class="$style.switchGrid">
					<MkSwitch v-model="showSnsLink">{{ i18n.tsx._moonArchive.profileShowSnsLink({ server: serverName }) }}</MkSwitch>
					<MkSwitch v-model="showCalendar">{{ i18n.ts._moonArchive.profileShowCalendar }}</MkSwitch>
					<MkSwitch v-model="showCharacters">{{ i18n.ts._moonArchive.profileShowCharacters }}</MkSwitch>
					<MkSwitch v-model="showSessions">{{ i18n.ts._moonArchive.profileShowSessions }}</MkSwitch>
					<MkSwitch v-model="showPlannedSessions">{{ i18n.ts._moonArchive.profileShowPlannedSessions }}</MkSwitch>
					<MkSwitch v-model="showCushions">{{ i18n.ts._moonArchive.profileShowCushions }}</MkSwitch>
					<MkSwitch v-model="showSnsProfileWidget">{{ i18n.ts._moonArchive.profileShowSnsWidget }}</MkSwitch>
				</div>
			</div>
		</div>

		<div :class="$style.footer">
			<MkButton inline @click="windowEl?.close()">{{ i18n.ts.cancel }}</MkButton>
			<MkButton primary rounded :disabled="saving" @click="save">
				<i class="ti ti-check"></i> {{ saving ? i18n.ts.loading : i18n.ts.save }}
			</MkButton>
		</div>
	</div>
</MkWindow>
</template>

<script lang="ts" setup>
// NOTE: Do NOT call `useCssModule()` in Misskey SFCs — `rollup-plugin-unwind-css-module-class-name`
// strips `__cssModules` when `$style` is shadowed in `<script setup>`.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import MkWindow from '@/components/MkWindow.vue';
import MkButton from '@/components/MkButton.vue';
import MkInput from '@/components/MkInput.vue';
import MkSelect from '@/components/MkSelect.vue';
import MkSwitch from '@/components/MkSwitch.vue';
import MkFolder from '@/components/MkFolder.vue';
import MkDraggable from '@/components/MkDraggable.vue';
import FormSplit from '@/components/form/split.vue';
import * as os from '@/os.js';
import { instance } from '@/instance.js';
import { genId } from '@/utility/id.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { chooseDriveFile } from '@/utility/drive.js';
import { i18n } from '@/i18n.js';
import { useMkSelect } from '@/composables/use-mkselect.js';
import MoonFormatToolbar from './MoonFormatToolbar.vue';
import { launchUploaderSafe } from './icon-cropper.js';
import { cacheMoonOwnerTheme, captureCurrentMisskeyTheme } from './moon-theme.js';
import type {
	MoonArchiveColorMode,
	MoonArchiveLayoutPreset,
	MoonArchiveVisibility,
	MoonPackedProfile,
	MoonProfileSection,
} from './types.js';

const props = defineProps<{
	profile: MoonPackedProfile;
}>();

const emit = defineEmits<{
	(ev: 'saved', profile: MoonPackedProfile): void;
	(ev: 'closed'): void;
}>();

const windowEl = useTemplateRef('windowEl');
const bannerInputEl = useTemplateRef('bannerInputEl');
const noticeTextareaEl = useTemplateRef('noticeTextareaEl');

const saving = ref(false);
const uploadingBanner = ref(false);

const { model: visibility, def: visibilityDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.visibilityPublic, value: 'public' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityLocal, value: 'local' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityPrivate, value: 'private' as MoonArchiveVisibility },
	],
	initialValue: props.profile.visibility,
});

const displayTitle = ref(props.profile.displayTitle ?? '');
const subtitle = ref(props.profile.subtitle ?? '');
const initialTheme = props.profile.themeConfig ?? {
	colorMode: props.profile.accentColor ? 'accent' : 'site',
	layoutPreset: 'standard',
	themeName: null,
	base: null,
	accent: props.profile.accentColor ?? null,
	bg: null,
	panel: null,
	fg: null,
	divider: null,
};

const { model: themeColorMode, def: colorModeDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.themeColorModeSite, value: 'site' as MoonArchiveColorMode },
		{ label: i18n.ts._moonArchive.themeColorModeAccent, value: 'accent' as MoonArchiveColorMode },
		{ label: i18n.ts._moonArchive.themeColorModeFull, value: 'full' as MoonArchiveColorMode },
	],
	initialValue: initialTheme.colorMode as MoonArchiveColorMode,
});

const { model: themeLayoutPreset, def: layoutPresetDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.themeLayoutStandard, value: 'standard' as MoonArchiveLayoutPreset },
		{ label: i18n.ts._moonArchive.themeLayoutEditorial, value: 'editorial' as MoonArchiveLayoutPreset },
		{ label: i18n.ts._moonArchive.themeLayoutMinimal, value: 'minimal' as MoonArchiveLayoutPreset },
	],
	initialValue: initialTheme.layoutPreset as MoonArchiveLayoutPreset,
});

const themeName = ref<string | null>(initialTheme.themeName ?? null);
const themeBase = ref<'light' | 'dark' | null>(initialTheme.base ?? null);
const themeBg = ref<string | null>(initialTheme.bg ?? null);
const themePanel = ref<string | null>(initialTheme.panel ?? null);
const themeFg = ref<string | null>(initialTheme.fg ?? null);
const themeDivider = ref<string | null>(initialTheme.divider ?? null);

const accentColor = ref(initialTheme.accent ?? props.profile.accentColor ?? '');
const colorPickerVal = ref(/^#[0-9a-fA-F]{6}$/.test(accentColor.value) ? accentColor.value : '#8b5cf6');
const noticeText = ref(props.profile.noticeText ?? '');
const bannerFileId = ref<string | null>(props.profile.bannerFileId);
const customBannerUrl = ref<string | null>(props.profile.bannerFileId ? props.profile.bannerUrl : null);

const bannerPreviewUrl = computed(() => customBannerUrl.value ?? props.profile.owner.bannerUrl);

watch(accentColor, val => {
	if (/^#[0-9a-fA-F]{6}$/.test(val.trim())) {
		colorPickerVal.value = val.trim();
	}
});

function onPickAccentColor(hex: string) {
	accentColor.value = hex;
	if (themeColorMode.value === 'site') {
		themeColorMode.value = 'accent';
	}
}

function syncFromMisskeyTheme() {
	const captured = captureCurrentMisskeyTheme();
	themeName.value = captured.themeName;
	themeBase.value = captured.base;
	themeBg.value = captured.bg;
	themePanel.value = captured.panel;
	themeFg.value = captured.fg;
	themeDivider.value = captured.divider;
	if (captured.accent) {
		accentColor.value = captured.accent;
		colorPickerVal.value = captured.accent;
	}
	if (captured.bg && captured.panel && captured.fg) {
		themeColorMode.value = 'full';
	} else if (themeColorMode.value === 'site') {
		themeColorMode.value = 'accent';
	}
	os.success();
}

let secCounter = props.profile.sections.length + 1;
const sections = ref<MoonProfileSection[]>(
	props.profile.sections.map(s => ({ ...s })),
);

type EditableExternalLink = {
	id: string;
	label: string;
	url: string;
};

const LINK_PRESETS = [
	{ label: 'X', urlPrefix: 'https://x.com/' },
	{ label: 'Bluesky', urlPrefix: 'https://bsky.app/profile/' },
	{ label: 'Fediverse', urlPrefix: 'https://' },
	{ label: 'Pixiv', urlPrefix: 'https://www.pixiv.net/users/' },
	{ label: 'BOOTH', urlPrefix: 'https://' },
	{ label: 'HP', urlPrefix: 'https://' },
] as const;

const serverName = computed(() => instance.name || window.location.hostname);

const externalLinks = ref<EditableExternalLink[]>(
	props.profile.externalLinks.map(u => ({ id: genId(), label: u.label, url: u.url })),
);

function addExternalLink(label = '', url = '') {
	if (externalLinks.value.length >= 12) return;
	externalLinks.value.push({ id: genId(), label, url });
}

function removeExternalLink(itemId: string) {
	externalLinks.value = externalLinks.value.filter(l => l.id !== itemId);
}

const showSnsLink = ref(props.profile.showSnsLink);
const showCalendar = ref(props.profile.showCalendar);
const showCharacters = ref(props.profile.showCharacters);
const showSessions = ref(props.profile.showSessions);
const showPlannedSessions = ref(props.profile.showPlannedSessions);
const showCushions = ref(props.profile.showCushions);
const showSnsProfileWidget = ref(props.profile.showSnsProfileWidget);

function insertNoticeSnippet(snippet: string) {
	const el = noticeTextareaEl.value;
	const start = el?.selectionStart ?? noticeText.value.length;
	const end = el?.selectionEnd ?? start;
	noticeText.value = `${noticeText.value.slice(0, start)}${snippet}${noticeText.value.slice(end)}`.slice(0, 4000);
	const pos = Math.min(start + snippet.length, noticeText.value.length);
	if (el) {
		nextTick(() => {
			el.focus();
			el.setSelectionRange(pos, pos);
		});
	}
}

function addSection() {
	if (sections.value.length >= 20) return;
	sections.value.push({
		id: `sec-${Date.now().toString(36)}-${secCounter++}`,
		title: '',
		body: '',
		defaultOpen: true,
		layout: 'full',
	});
}

function removeSection(idx: number) {
	sections.value.splice(idx, 1);
}

function moveSection(idx: number, delta: number) {
	const target = idx + delta;
	if (target < 0 || target >= sections.value.length) return;
	const copy = [...sections.value];
	const [item] = copy.splice(idx, 1);
	copy.splice(target, 0, item);
	sections.value = copy;
}

async function applyTrpgTemplate() {
	if (sections.value.length > 0) {
		const { canceled } = await os.confirm({
			type: 'question',
			text: i18n.ts._moonArchive.profileApplyTemplateConfirm,
		});
		if (canceled) return;
	}
	const templates: Omit<MoonProfileSection, 'id'>[] = [
		{
			title: 'About',
			body: '- 名前：\n- 傾向・ひとこと：',
			defaultOpen: true,
			layout: 'full',
		},
		{
			title: '時間帯・ツール',
			body: '- 活動時間帯：平日夜 21:00〜24:00 / 土日祝 応相談\n- ツール：ココフォリア / Discord',
			defaultOpen: true,
			layout: 'half',
		},
		{
			title: 'セッション形式',
			body: '- ボイセ：○ / 半テキ：○ / 完テキ：△ / 置き卓：○\n- PL・GM比率：',
			defaultOpen: true,
			layout: 'half',
		},
		{
			title: 'GM / KPをする場合（ハウスルール含）',
			body: '- 採用ルール：\n- 補正・成長など：',
			defaultOpen: false,
			layout: 'full',
		},
		{
			title: '好きなもの・傾向',
			body: '- 好きな展開：\n- 好きなPC傾向：',
			defaultOpen: true,
			layout: 'half',
		},
		{
			title: '気にするかもしれないこと・地雷',
			body: '- 事前に教えてほしい要素：',
			defaultOpen: false,
			layout: 'half',
		},
		{
			title: '所持ルルブ・サプリ',
			body: '- CoC6版 / 7版 / 2010 / 2015\n- その他：',
			defaultOpen: false,
			layout: 'full',
		},
	];
	for (const tpl of templates) {
		if (sections.value.length >= 20) break;
		sections.value.push({
			id: `tpl-${Date.now().toString(36)}-${secCounter++}`,
			...tpl,
		});
	}
}

async function onBannerFileInput(ev: Event) {
	const input = ev.target as HTMLInputElement;
	const file = input.files?.[0];
	input.value = '';
	if (!file) return;
	uploadingBanner.value = true;
	try {
		const uploaded = await launchUploaderSafe([file], { multiple: false });
		if (uploaded[0]) {
			bannerFileId.value = uploaded[0].id;
			customBannerUrl.value = uploaded[0].url;
		}
	} catch (err: any) {
		if (err != null) {
			await os.alert({ type: 'error', text: err?.message ?? String(err) });
		}
	} finally {
		uploadingBanner.value = false;
	}
}

async function pickBannerFromDrive() {
	const files = await chooseDriveFile({ multiple: false });
	const selected = files[0];
	if (selected && selected.type.startsWith('image/')) {
		bannerFileId.value = selected.id;
		customBannerUrl.value = selected.url;
	}
}

function clearBanner() {
	bannerFileId.value = null;
	customBannerUrl.value = null;
}

async function save() {
	saving.value = true;
	try {
		const cleanedLinks = externalLinks.value
			.map(l => ({ label: l.label.trim(), url: l.url.trim() }))
			.filter(l => l.url.length > 0);
		const cleanedSections = sections.value
			.map(s => ({
				id: s.id,
				title: s.title.trim(),
				body: s.body,
				defaultOpen: s.defaultOpen,
				layout: s.layout,
			}))
			.filter(s => s.title.length > 0 || s.body.trim().length > 0);

		const saved = await (misskeyApi as any)('moon/archive/profile/update', {
			visibility: visibility.value,
			displayTitle: displayTitle.value.trim() || null,
			subtitle: subtitle.value.trim() || null,
			noticeText: noticeText.value.trim() || null,
			bannerFileId: bannerFileId.value,
			accentColor: accentColor.value.trim() || null,
			themeConfig: {
				colorMode: themeColorMode.value,
				layoutPreset: themeLayoutPreset.value,
				themeName: themeName.value?.trim().slice(0, 64) || null,
				base: themeBase.value,
				accent: accentColor.value.trim().slice(0, 16) || null,
				bg: themeBg.value,
				panel: themePanel.value,
				fg: themeFg.value,
				divider: themeDivider.value,
			},
			externalLinks: cleanedLinks,
			sections: cleanedSections,
			showSnsLink: showSnsLink.value,
			showCalendar: showCalendar.value,
			showCharacters: showCharacters.value,
			showSessions: showSessions.value,
			showPlannedSessions: showPlannedSessions.value,
			showCushions: showCushions.value,
			showSnsProfileWidget: showSnsProfileWidget.value,
		}) as MoonPackedProfile;

		cacheMoonOwnerTheme(saved.userId, saved.owner.username, saved.themeConfig);
		emit('saved', saved);
		windowEl.value?.close();
		os.success();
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
	padding: var(--MI-margin);
}

.box {
	padding: var(--MI-margin);
	border-radius: var(--MI-radius);
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.boxTitle {
	font-size: 0.94em;
	font-weight: 700;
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
	flex-wrap: wrap;
	gap: 8px;
}

.fieldLabel {
	font-size: 0.85em;
	font-weight: 700;
	opacity: 0.85;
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

.colorField {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.colorRow {
	display: flex;
	align-items: center;
	gap: 8px;
}

.colorInput {
	width: 38px;
	height: 36px;
	border: 1px solid var(--MI_THEME-divider);
	border-radius: calc(var(--MI-radius) / 2);
	background: transparent;
	padding: 2px;
	cursor: pointer;
	flex-shrink: 0;
}

.palettePreview {
	padding: 10px 12px;
	border-radius: calc(var(--MI-radius) / 1.5);
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.palettePreviewHead {
	font-size: 0.82em;
	font-weight: 700;
}

.swatchRow {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.swatchChip {
	display: inline-flex;
	align-items: center;
	padding: 3px 9px;
	border-radius: 999px;
	border: 1px solid var(--MI_THEME-divider);
	font-size: 0.76em;
	font-weight: 700;
	font-family: monospace;
}

.bannerPreviewWrap {
	border-radius: calc(var(--MI-radius) / 1.5);
	overflow: hidden;
	border: 1px solid var(--MI_THEME-divider);
	max-height: 150px;
	background: var(--MI_THEME-bg);
}

.bannerPreview {
	width: 100%;
	height: 150px;
	object-fit: cover;
	display: block;
}

.textarea {
	width: 100%;
	padding: 8px 12px;
	border-radius: calc(var(--MI-radius) / 1.5);
	border: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-bg);
	color: var(--MI_THEME-fg);
	font: inherit;
	font-size: 0.92em;
	line-height: 1.6;
	resize: vertical;
	box-sizing: border-box;

	&:focus {
		outline: 2px solid var(--MI_THEME-accent);
		outline-offset: -1px;
	}
}

.sectionCard {
	padding: 12px;
	border-radius: calc(var(--MI-radius) / 1.5);
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.sectionCardHead {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
}

.sectionControls {
	display: inline-flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 4px;
}

.miniToggle {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 4px 9px;
	border-radius: 999px;
	border: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-panel);
	color: var(--MI_THEME-fg);
	font-size: 0.78em;
	font-weight: 600;
}

.miniToggleActive {
	background: var(--MI_THEME-accentedBg);
	border-color: var(--MI_THEME-accent);
	color: var(--MI_THEME-accent);
}

.linkDragItem {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 8px 10px;
	border-radius: calc(var(--MI-radius) / 1.5);
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
}

.dragHandle {
	cursor: grab;
	opacity: 0.6;
	padding: 4px;
	flex-shrink: 0;

	&:hover {
		opacity: 1;
	}
}

.linkDragForm {
	flex: 1;
	min-width: 0;
}

.linkRemoveBtn {
	padding: 4px 6px;
	opacity: 0.65;
	color: var(--MI_THEME-error);
	flex-shrink: 0;

	&:hover {
		opacity: 1;
	}
}

.linkPresetRow {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 6px;
}

.presetChip {
	display: inline-flex;
	align-items: center;
	padding: 4px 10px;
	border-radius: 999px;
	border: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-bg);
	color: var(--MI_THEME-fg);
	font-size: 0.8em;
	font-weight: 600;

	&:hover:not(:disabled) {
		border-color: var(--MI_THEME-accent);
		color: var(--MI_THEME-accent);
	}

	&:disabled {
		opacity: 0.45;
	}
}

.switchGrid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
	gap: 10px 16px;
}

.footer {
	position: sticky;
	bottom: 0;
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 10px;
	padding: 12px var(--MI-margin);
	background: var(--MI_THEME-panel);
	border-top: 1px solid var(--MI_THEME-divider);
}
</style>
