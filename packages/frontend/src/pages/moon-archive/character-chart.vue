<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :actions="headerActions">
	<MoonThemeScope :ownerId="$i?.id" :isOwner="true">
	<div class="_spacer" style="--MI_SPACER-w: 1120px;">
		<div class="_gaps_m">
			<MoonArchiveNav active="chart"/>
			<!-- Top bar: Mode switch & Navigation -->
			<div :class="$style.topBar">
				<div :class="$style.modeTabs">
					<button
						type="button"
						class="_button"
						:class="[$style.modeTab, baseMode === 'quadrant' ? $style.modeTabActive : null]"
						@click="baseMode = 'quadrant'"
					>
						<i class="ti ti-axis-x"></i> {{ i18n.ts._moonArchive.chartModeQuadrant }}
					</button>
					<button
						type="button"
						class="_button"
						:class="[$style.modeTab, baseMode === 'grid' ? $style.modeTabActive : null]"
						@click="baseMode = 'grid'"
					>
						<i class="ti ti-grid-dots"></i> {{ i18n.ts._moonArchive.chartModeGrid }}
					</button>
					<button
						type="button"
						class="_button"
						:class="[$style.modeTab, baseMode === 'image' ? $style.modeTabActive : null]"
						@click="baseMode = 'image'"
					>
						<i class="ti ti-photo"></i> {{ i18n.ts._moonArchive.chartModeImage }}
					</button>
				</div>

				<div :class="$style.topActions">
					<MkA to="/moon/characters" class="_link" :class="$style.navChip">
						<i class="ti ti-arrow-left"></i> {{ i18n.ts._moonArchive.charactersTitle }}
					</MkA>
					<MkButton inline :disabled="exporting || !canExport" @click="copyChartToClipboard">
						<i class="ti ti-copy"></i> {{ i18n.ts._moonArchive.chartCopyImage }}
					</MkButton>
					<MkButton inline :disabled="exporting || !canExport" @click="postChartAsNote">
						<i class="ti ti-pencil-plus"></i> {{ i18n.ts._moonArchive.chartPostNote }}
					</MkButton>
					<MkButton inline primary :disabled="exporting || !canExport" @click="downloadChartPng">
						<i class="ti ti-download"></i> {{ exporting ? i18n.ts.loading : i18n.ts._moonArchive.chartDownloadPng }}
					</MkButton>
				</div>
			</div>

			<div :class="$style.workspace">
				<!-- Left Sidebar: Settings & Character Palette -->
				<aside :class="$style.sidebar" class="_gaps_s">
					<!-- Chart Base Settings -->
					<MkFolder :defaultOpen="true">
						<template #label><i class="ti ti-settings"></i> {{ i18n.ts._moonArchive.chartSettingsSection }}</template>
						<div class="_gaps_s">
							<template v-if="baseMode !== 'image'">
								<MkInput v-model="chartTitle">
									<template #label>{{ i18n.ts._moonArchive.chartTitleLabel }}</template>
								</MkInput>
								<div :class="$style.grid2">
									<MkInput v-model="authorText">
										<template #label>{{ i18n.ts._moonArchive.chartAuthorLabel }}</template>
									</MkInput>
									<MkInput v-model="creditText" :placeholder="i18n.ts._moonArchive.chartCreditPlaceholder">
										<template #label>{{ i18n.ts._moonArchive.chartCreditLabel }}</template>
									</MkInput>
								</div>

								<!-- Quadrant axes -->
								<template v-if="baseMode === 'quadrant'">
									<div :class="$style.presetChips">
										<button
											v-for="pr in quadrantPresets"
											:key="pr.id"
											type="button"
											class="_button"
											:class="$style.presetChip"
											@click="applyQuadrantPreset(pr)"
										>
											{{ pr.label }}
										</button>
									</div>
									<div :class="$style.grid2">
										<MkInput v-model="axisTop">
											<template #label>{{ i18n.ts._moonArchive.chartAxisTop }}</template>
										</MkInput>
										<MkInput v-model="axisBottom">
											<template #label>{{ i18n.ts._moonArchive.chartAxisBottom }}</template>
										</MkInput>
										<MkInput v-model="axisLeft">
											<template #label>{{ i18n.ts._moonArchive.chartAxisLeft }}</template>
										</MkInput>
										<MkInput v-model="axisRight">
											<template #label>{{ i18n.ts._moonArchive.chartAxisRight }}</template>
										</MkInput>
									</div>
								</template>

								<!-- Grid N x M axes -->
								<template v-else-if="baseMode === 'grid'">
									<div :class="$style.presetChips">
										<button type="button" class="_button" :class="$style.presetChip" @click="applyGridPreset('align_3x3')">
											{{ i18n.ts._moonArchive.chartGridPresetAlign }}
										</button>
										<button type="button" class="_button" :class="$style.presetChip" @click="applyGridPreset('tier_4')">
											{{ i18n.ts._moonArchive.chartGridPresetTier }}
										</button>
										<button type="button" class="_button" :class="$style.presetChip" @click="applyGridPreset('grid_2x2')">
											2 × 2
										</button>
									</div>
									<div>
										<div :class="$style.subLabel">{{ i18n.ts._moonArchive.chartGridCols }} ({{ gridCols.length }})</div>
										<div :class="$style.axisList">
											<div v-for="(_c, idx) in gridCols" :key="`c-${idx}`" :class="$style.axisListItem">
												<MkInput v-model="gridCols[idx]" style="flex: 1;"/>
												<MkButton inline danger :disabled="gridCols.length <= 1" @click="gridCols.splice(idx, 1)">
													<i class="ti ti-x"></i>
												</MkButton>
											</div>
											<MkButton v-if="gridCols.length < 6" inline @click="gridCols.push(`${i18n.ts._moonArchive.chartGridColDefault}${gridCols.length + 1}`)">
												<i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.chartGridAddCol }}
											</MkButton>
										</div>
									</div>
									<div>
										<div :class="$style.subLabel">{{ i18n.ts._moonArchive.chartGridRows }} ({{ gridRows.length }})</div>
										<div :class="$style.axisList">
											<div v-for="(_r, idx) in gridRows" :key="`r-${idx}`" :class="$style.axisListItem">
												<MkInput v-model="gridRows[idx]" style="flex: 1;"/>
												<MkButton inline danger :disabled="gridRows.length <= 1" @click="gridRows.splice(idx, 1)">
													<i class="ti ti-x"></i>
												</MkButton>
											</div>
											<MkButton v-if="gridRows.length < 6" inline @click="gridRows.push(`${i18n.ts._moonArchive.chartGridRowDefault}${gridRows.length + 1}`)">
												<i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.chartGridAddRow }}
											</MkButton>
										</div>
									</div>
									<MkButton v-if="isAlignment3x3Grid" inline @click="autoPlaceByAlignment">
										<i class="ti ti-sparkles"></i> {{ i18n.ts._moonArchive.chartAutoPlaceAlign }}
									</MkButton>
								</template>

								<!-- Theme palette -->
								<div :class="$style.themeRow">
									<span :class="$style.subLabel" style="margin: 0;">{{ i18n.ts._moonArchive.chartColorTheme }}</span>
									<div :class="$style.segBtns">
										<button type="button" class="_button" :class="[$style.segBtn, colorTheme === 'dark' ? $style.segBtnActive : null]" @click="setColorTheme('dark')">
											{{ i18n.ts._moonArchive.chartThemeDark }}
										</button>
										<button type="button" class="_button" :class="[$style.segBtn, colorTheme === 'light' ? $style.segBtnActive : null]" @click="setColorTheme('light')">
											{{ i18n.ts._moonArchive.chartThemeLight }}
										</button>
										<button type="button" class="_button" :class="[$style.segBtn, colorTheme === 'custom' ? $style.segBtnActive : null]" @click="colorTheme = 'custom'">
											{{ i18n.ts._moonArchive.chartThemeCustom }}
										</button>
									</div>
								</div>
								<div v-if="colorTheme === 'custom'" :class="$style.customColors">
									<label :class="$style.colorPickItem">
										<span>{{ i18n.ts._moonArchive.chartBgColor }}</span>
										<input v-model="bgColor" type="color"/>
									</label>
									<label :class="$style.colorPickItem">
										<span>{{ i18n.ts._moonArchive.chartPlotBgColor }}</span>
										<input v-model="plotBgColor" type="color"/>
									</label>
									<label :class="$style.colorPickItem">
										<span>{{ i18n.ts._moonArchive.chartTextColor }}</span>
										<input v-model="textColor" type="color"/>
									</label>
									<label :class="$style.colorPickItem">
										<span>{{ i18n.ts._moonArchive.chartAuthorColor }}</span>
										<input v-model="authorColor" type="color"/>
									</label>
									<label :class="$style.colorPickItem">
										<span>{{ i18n.ts._moonArchive.chartLineColor }}</span>
										<input v-model="lineColor" type="color"/>
									</label>
								</div>
							</template>

							<!-- Template image mode -->
							<template v-else>
								<div :class="$style.hint">{{ i18n.ts._moonArchive.chartImageModeHint }}</div>
								<input ref="templateFileInputEl" type="file" accept="image/webp,image/png,image/jpeg,image/avif" style="display: none;" @change="onTemplateFileInput"/>
								<div :class="$style.btnWrap">
									<MkButton inline primary @click="templateFileInputEl?.click()">
										<i class="ti ti-upload"></i> {{ i18n.ts._moonArchive.chartLoadTemplateLocal }}
									</MkButton>
									<MkButton inline @click="pickTemplateFromDrive">
										<i class="ti ti-cloud"></i> {{ i18n.ts._moonArchive.chartLoadTemplateDrive }}
									</MkButton>
									<MkButton v-if="templateImageUrl" inline danger @click="clearTemplateImage">
										<i class="ti ti-x"></i> {{ i18n.ts._moonArchive.chartClearTemplate }}
									</MkButton>
								</div>
							</template>
						</div>
					</MkFolder>

					<!-- Unified Icon Style Settings (applies to ALL placed characters!) -->
					<MkFolder :defaultOpen="true">
						<template #label><i class="ti ti-face-id"></i> {{ i18n.ts._moonArchive.chartIconStyleSection }}</template>
						<div class="_gaps_s">
							<div :class="$style.sliderField">
								<div :class="$style.sliderHead">
									<span>{{ i18n.ts._moonArchive.chartIconSize }}</span>
									<code>{{ iconSize }}px</code>
								</div>
								<input v-model.number="iconSize" type="range" min="52" max="220" step="2" :class="$style.rangeInput"/>
							</div>

							<div>
								<div :class="$style.subLabel">{{ i18n.ts._moonArchive.chartIconShape }}</div>
								<div :class="$style.segBtns">
									<button
										v-for="sh in shapeOptions"
										:key="sh.id"
										type="button"
										class="_button"
										:class="[$style.segBtn, iconShape === sh.id ? $style.segBtnActive : null]"
										@click="iconShape = sh.id"
									>
										{{ sh.label }}
									</button>
								</div>
							</div>

							<MkSwitch v-model="useThemeColorBorder">
								<template #label>{{ i18n.ts._moonArchive.chartUseThemeBorder }}</template>
							</MkSwitch>

							<MkSwitch v-model="showCharacterNames">
								<template #label>{{ i18n.ts._moonArchive.chartShowNames }}</template>
							</MkSwitch>

							<div :class="$style.themeRow">
								<span :class="$style.subLabel" style="margin: 0;">{{ i18n.ts._moonArchive.chartImageSource }}</span>
								<div :class="$style.segBtns">
									<button type="button" class="_button" :class="[$style.segBtn, preferIconImage ? $style.segBtnActive : null]" @click="preferIconImage = true">
										{{ i18n.ts._moonArchive.boardThumbIcon }}
									</button>
									<button type="button" class="_button" :class="[$style.segBtn, !preferIconImage ? $style.segBtnActive : null]" @click="preferIconImage = false">
										{{ i18n.ts._moonArchive.boardThumbPortrait }}
									</button>
								</div>
							</div>
						</div>
					</MkFolder>

					<!-- Free Text Overlays (for "やった人" or notes on template images) -->
					<MkFolder :defaultOpen="baseMode === 'image' || placedTexts.length > 0">
						<template #label><i class="ti ti-typography"></i> {{ i18n.ts._moonArchive.chartFreeTextSection }} ({{ placedTexts.length }})</template>
						<div class="_gaps_s">
							<div :class="$style.btnWrap">
								<MkButton inline @click="addFreeText(defaultAuthorLabel)">
									<i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.chartAddText }}
								</MkButton>
							</div>
							<div v-for="tx in placedTexts" :key="tx.id" class="_panel" :class="[$style.textItemCard, selectedTextId === tx.id ? $style.textItemSelected : null]" @click="selectText(tx.id)">
								<MkInput v-model="tx.text"/>
								<div :class="$style.textItemControls">
									<input v-model="tx.color" type="color" :title="i18n.ts._moonArchive.chartTextColor"/>
									<input v-model.number="tx.fontSize" type="range" min="16" max="72" step="2" style="flex: 1;"/>
									<code style="font-size: 0.78em;">{{ tx.fontSize }}</code>
									<MkButton inline danger @click.stop="removeFreeText(tx.id)">
										<i class="ti ti-trash"></i>
									</MkButton>
								</div>
							</div>
						</div>
					</MkFolder>

					<!-- Character Palette -->
					<div class="_panel" :class="$style.palettePanel">
						<div :class="$style.paletteHead">
							<span :class="$style.paletteTitle">
								<i class="ti ti-users"></i> {{ i18n.ts._moonArchive.chartPaletteTitle }} ({{ placedCharacters.length }} / {{ characters.length }})
							</span>
							<div :class="$style.paletteActions">
								<button type="button" class="_button" :class="$style.miniLinkBtn" @click="placeAllFiltered">
									{{ i18n.ts._moonArchive.chartAddAllFiltered }}
								</button>
								<button v-if="placedCharacters.length > 0" type="button" class="_button" :class="$style.miniLinkBtn" @click="clearPlacedCharacters">
									{{ i18n.ts._moonArchive.chartClearAll }}
								</button>
							</div>
						</div>

						<div :class="$style.paletteFilters">
							<MkInput v-model="paletteSearch" type="search" :placeholder="i18n.ts.search" style="flex: 1;"/>
							<MkSelect v-if="knownSystems.length > 0" v-model="paletteSystem" :items="paletteSystemDef" style="min-width: 110px;"/>
						</div>

						<div v-if="loadingChars" :class="$style.paletteEmpty">{{ i18n.ts.loading }}</div>
						<div v-else-if="filteredCharacters.length === 0" :class="$style.paletteEmpty">{{ i18n.ts._moonArchive.noCharacters }}</div>
						<div v-else :class="$style.paletteList">
							<div
								v-for="ch in filteredCharacters"
								:key="ch.id"
								:class="[$style.paletteItem, isPlaced(ch.id) ? $style.paletteItemPlaced : null]"
								@click="toggleCharacterPlacement(ch)"
							>
								<div :class="$style.paletteThumb">
									<img v-if="getCharacterIconUrl(ch, preferIconImage)" :src="getCharacterIconUrl(ch, preferIconImage)!" :alt="ch.name"/>
									<i v-else class="ti ti-user"></i>
								</div>
								<div :class="$style.paletteInfo">
									<div :class="$style.paletteName">
										<span v-if="ch.themeColor" :class="$style.colorDot" :style="{ background: ch.themeColor }"></span>
										<span>{{ ch.name }}</span>
									</div>
									<div :class="$style.paletteMeta">
										<span v-if="ch.iconFile" :class="$style.hasIconBadge">{{ i18n.ts._moonArchive.chartIconReady }}</span>
										<span v-else-if="ch.avatarFile">{{ i18n.ts._moonArchive.chartIconFallback }}</span>
										<span v-else>{{ i18n.ts._moonArchive.chartNoImage }}</span>
									</div>
								</div>
								<button
									type="button"
									class="_button"
									:class="$style.paletteCropBtn"
									:title="i18n.ts._moonArchive.chartCropIconTooltip"
									:disabled="croppingCharId === ch.id"
									@click.stop="openIconCropMenu(ch, $event)"
								>
									<i class="ti" :class="croppingCharId === ch.id ? 'ti-loader-2' : 'ti-crop'"></i>
								</button>
								<span :class="$style.paletteCheck">
									<i class="ti" :class="isPlaced(ch.id) ? 'ti-check' : 'ti-plus'"></i>
								</span>
							</div>
						</div>
					</div>
				</aside>

				<!-- Right Stage: Live Interactive Canvas -->
				<main :class="$style.stageArea">
					<div :class="$style.stageToolbar">
						<span :class="$style.stageHint">
							<i class="ti ti-hand-move"></i> {{ i18n.ts._moonArchive.chartDragHint }}
						</span>
						<div v-if="selectedCharacter" :class="$style.selectionBar">
							<span :class="$style.selectionName">{{ selectedCharacter.name }}</span>
							<MkButton inline @click="bringCharacterToFront(selectedCharacter.id)">
								<i class="ti ti-layers-selected"></i> {{ i18n.ts._moonArchive.chartBringFront }}
							</MkButton>
							<MkButton inline :disabled="croppingCharId === selectedCharacter.id" @click="openIconCropMenu(selectedCharacter, $event)">
								<i class="ti ti-crop"></i> {{ i18n.ts._moonArchive.chartSetIconBtn }}
							</MkButton>
							<MkButton inline danger @click="removePlacedCharacter(selectedCharacter.id)">
								<i class="ti ti-x"></i> {{ i18n.ts._moonArchive.chartRemoveFromCanvas }}
							</MkButton>
						</div>
					</div>

					<div :class="$style.stageViewport">
						<div
							ref="stageEl"
							:class="$style.stageCanvasWrap"
							:style="{ aspectRatio: `${canvasWidth} / ${canvasHeight}` }"
							@pointerdown="onStageBackgroundPointerDown"
						>
							<canvas
								ref="bgCanvasEl"
								:width="canvasWidth"
								:height="canvasHeight"
								:class="$style.bgCanvas"
							></canvas>

							<div v-if="baseMode === 'image' && !templateImageUrl" :class="$style.emptyTemplatePrompt">
								<i class="ti ti-photo-plus" style="font-size: 38px; opacity: 0.45;"></i>
								<div>{{ i18n.ts._moonArchive.chartEmptyTemplatePrompt }}</div>
								<MkButton inline primary @click="templateFileInputEl?.click()">
									<i class="ti ti-upload"></i> {{ i18n.ts._moonArchive.chartLoadTemplateLocal }}
								</MkButton>
							</div>

							<!-- Draggable Placed Characters -->
							<div
								v-for="item in placedCharacters"
								:key="item.characterId"
								:class="[$style.placedNode, selectedCharId === item.characterId ? $style.placedNodeSelected : null]"
								:style="getCharacterNodeStyle(item)"
								@pointerdown.stop="startDragCharacter(item, $event)"
							>
								<div :class="$style.nodeFrame" :style="getCharacterFrameStyle(item)">
									<img
										v-if="getPlacedCharImage(item.characterId)"
										:src="getPlacedCharImage(item.characterId)!"
										:alt="getCharacterById(item.characterId)?.name ?? ''"
										draggable="false"
										:class="$style.nodeImg"
										:style="getCharacterImgStyle(item)"
									/>
									<div v-else :class="$style.nodePlaceholder" :style="{ background: getCharacterById(item.characterId)?.themeColor || '#64748b' }">
										{{ (getCharacterById(item.characterId)?.name ?? '?').slice(0, 1) || '?' }}
									</div>
								</div>
								<div v-if="showCharacterNames" :class="$style.nodeNamePill" :style="getNamePillStyle(item)">
									{{ getCharacterById(item.characterId)?.name ?? '' }}
								</div>
							</div>

							<!-- Draggable Free Texts -->
							<div
								v-for="tx in placedTexts"
								:key="tx.id"
								:class="[$style.placedTextNode, selectedTextId === tx.id ? $style.placedNodeSelected : null]"
								:style="getTextNodeStyle(tx)"
								@pointerdown.stop="startDragText(tx, $event)"
							>
								{{ tx.text }}
							</div>
						</div>
					</div>
				</main>
			</div>

			<!-- Hidden file input for per-character icon crop from palette -->
			<input ref="charIconCropInputEl" type="file" accept="image/webp,image/png,image/jpeg,image/avif" style="display: none;" @change="onCharIconCropInput"/>
		</div>
	</div>
	</MoonThemeScope>
</PageWithHeader>
</template>

<script lang="ts" setup>
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue';
import MkButton from '@/components/MkButton.vue';
import MkInput from '@/components/MkInput.vue';
import MkSelect from '@/components/MkSelect.vue';
import MkSwitch from '@/components/MkSwitch.vue';
import MkFolder from '@/components/MkFolder.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { chooseDriveFile } from '@/utility/drive.js';
import MoonArchiveNav from './MoonArchiveNav.vue';
import MoonThemeScope from './MoonThemeScope.vue';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { definePage } from '@/page.js';
import { useMkSelect } from '@/composables/use-mkselect.js';
import { fetchImageUrlAsFile, launchUploaderSafe, uploadCharacterIconFile } from './icon-cropper.js';
import {
	getCharacterIconOriginalUrl,
	getCharacterIconUrl,
	MOON_ALLOWED_IMAGE_TYPES,
} from './types.js';
import type { MoonPackedCharacter } from './types.js';

type BaseMode = 'quadrant' | 'grid' | 'image';
type IconShape = 'raw' | 'circle' | 'rounded' | 'square';
type ColorTheme = 'dark' | 'light' | 'custom';

type PlacedCharacter = {
	characterId: string;
	xPct: number; // 0..1
	yPct: number; // 0..1
};

type PlacedText = {
	id: string;
	text: string;
	xPct: number;
	yPct: number;
	color: string;
	fontSize: number;
};

function getDraftStorageKey(): string | null {
	return $i ? `moonArchive:charChartDraftV1:${$i.id}` : null;
}

const stageEl = useTemplateRef('stageEl');
const bgCanvasEl = useTemplateRef('bgCanvasEl');
const templateFileInputEl = useTemplateRef('templateFileInputEl');
const charIconCropInputEl = useTemplateRef('charIconCropInputEl');

const loadingChars = ref(false);
const exporting = ref(false);
const characters = ref<MoonPackedCharacter[]>([]);
const knownSystems = ref<string[]>([]);

const baseMode = ref<BaseMode>('quadrant');
const chartTitle = ref(i18n.ts._moonArchive.chartDefaultTitle);
const defaultAuthorLabel = computed(() => {
	if (!$i) return '';
	return $i.name ? `${$i.name} @${$i.username}` : `@${$i.username}`;
});
const authorText = ref(defaultAuthorLabel.value);
const creditText = ref('');

const axisTop = ref(i18n.ts._moonArchive.chartDefaultAxisTop);
const axisBottom = ref(i18n.ts._moonArchive.chartDefaultAxisBottom);
const axisLeft = ref(i18n.ts._moonArchive.chartDefaultAxisLeft);
const axisRight = ref(i18n.ts._moonArchive.chartDefaultAxisRight);

const gridCols = ref<string[]>([
	i18n.ts._moonArchive.alignAxisLawful,
	i18n.ts._moonArchive.alignAxisNeutralCol,
	i18n.ts._moonArchive.alignAxisChaotic,
]);
const gridRows = ref<string[]>([
	i18n.ts._moonArchive.alignAxisGood,
	i18n.ts._moonArchive.alignAxisNeutralRow,
	i18n.ts._moonArchive.alignAxisEvil,
]);

const colorTheme = ref<ColorTheme>('dark');
const bgColor = ref('#1d1e20');
const plotBgColor = ref('#ffffff');
const textColor = ref('#f3f4f6');
const authorColor = ref('#b8bec8');
const lineColor = ref('#7a7d85');

// Template image state
const templateImageUrl = ref<string | null>(null);
const templateImgEl = ref<HTMLImageElement | null>(null);
const templateWidth = ref(1200);
const templateHeight = ref(1200);
let templateObjectUrl: string | null = null;

// Unified Icon Style Settings
const iconSize = ref(116);
const iconShape = ref<IconShape>('raw');
const useThemeColorBorder = ref(false);
const showCharacterNames = ref(false);
const preferIconImage = ref(true);

const shapeOptions = computed(() => [
	{ id: 'raw' as IconShape, label: i18n.ts._moonArchive.chartShapeRaw },
	{ id: 'circle' as IconShape, label: i18n.ts._moonArchive.chartShapeCircle },
	{ id: 'rounded' as IconShape, label: i18n.ts._moonArchive.chartShapeRounded },
	{ id: 'square' as IconShape, label: i18n.ts._moonArchive.chartShapeSquare },
]);

const quadrantPresets = computed(() => [
	{
		id: 'kasu',
		label: `${i18n.ts._moonArchive.chartDefaultAxisTop}/${i18n.ts._moonArchive.chartDefaultAxisBottom} × ${i18n.ts._moonArchive.chartDefaultAxisLeft}/${i18n.ts._moonArchive.chartDefaultAxisRight}`,
		top: i18n.ts._moonArchive.chartDefaultAxisTop,
		bottom: i18n.ts._moonArchive.chartDefaultAxisBottom,
		left: i18n.ts._moonArchive.chartDefaultAxisLeft,
		right: i18n.ts._moonArchive.chartDefaultAxisRight,
		title: i18n.ts._moonArchive.chartDefaultTitle,
	},
	{
		id: 'align',
		label: `${i18n.ts._moonArchive.alignAxisGood}/${i18n.ts._moonArchive.alignAxisEvil} × ${i18n.ts._moonArchive.alignAxisLawful}/${i18n.ts._moonArchive.alignAxisChaotic}`,
		top: i18n.ts._moonArchive.alignAxisGood,
		bottom: i18n.ts._moonArchive.alignAxisEvil,
		left: i18n.ts._moonArchive.alignAxisLawful,
		right: i18n.ts._moonArchive.alignAxisChaotic,
		title: i18n.ts._moonArchive.chartPresetAlignTitle,
	},
	{
		id: 'battle',
		label: `${i18n.ts._moonArchive.chartPresetReason}/${i18n.ts._moonArchive.chartPresetEmotion} × ${i18n.ts._moonArchive.chartPresetFront}/${i18n.ts._moonArchive.chartPresetBack}`,
		top: i18n.ts._moonArchive.chartPresetReason,
		bottom: i18n.ts._moonArchive.chartPresetEmotion,
		left: i18n.ts._moonArchive.chartPresetFront,
		right: i18n.ts._moonArchive.chartPresetBack,
		title: i18n.ts._moonArchive.chartPresetBattleTitle,
	},
]);

const canExport = computed(() => baseMode.value !== 'image' || templateImageUrl.value != null);

const placedCharacters = ref<PlacedCharacter[]>([]);
const placedTexts = ref<PlacedText[]>([]);
const selectedCharId = ref<string | null>(null);
const selectedTextId = ref<string | null>(null);

// Palette filter
const paletteSearch = ref('');
const { model: paletteSystem, def: paletteSystemDef } = useMkSelect({
	items: computed(() => [
		{ label: i18n.ts.all, value: '' },
		...knownSystems.value.map(s => ({ label: s, value: s })),
	]),
	initialValue: '' as string,
});

// Icon cropping state
const croppingCharId = ref<string | null>(null);
const pendingCropChar = ref<MoonPackedCharacter | null>(null);

// Live stage width tracking for exact proportional text/icon scaling
const stageRenderWidth = ref(720);
let resizeObserver: ResizeObserver | null = null;

const canvasWidth = computed(() => {
	if (baseMode.value === 'image' && templateImgEl.value) {
		return templateWidth.value;
	}
	return 1200;
});

const canvasHeight = computed(() => {
	if (baseMode.value === 'image' && templateImgEl.value) {
		return templateHeight.value;
	}
	return baseMode.value === 'quadrant' ? 1340 : 1260;
});

const stageScale = computed(() => stageRenderWidth.value / Math.max(1, canvasWidth.value));

const characterMap = computed(() => new Map(characters.value.map(c => [c.id, c])));

const selectedCharacter = computed(() => selectedCharId.value ? (characterMap.value.get(selectedCharId.value) ?? null) : null);

const filteredCharacters = computed(() => {
	const q = paletteSearch.value.trim().toLowerCase();
	return characters.value.filter(c => {
		if (paletteSystem.value && c.system.trim() !== paletteSystem.value) return false;
		if (q) {
			const hay = `${c.name} ${c.ruby ?? ''} ${c.system} ${c.summary ?? ''}`.toLowerCase();
			if (!hay.includes(q)) return false;
		}
		return true;
	});
});

const isAlignment3x3Grid = computed(() => baseMode.value === 'grid' && gridCols.value.length === 3 && gridRows.value.length === 3);

function getCharacterById(id: string): MoonPackedCharacter | undefined {
	return characterMap.value.get(id);
}

function getPlacedCharImage(characterId: string): string | null {
	const ch = characterMap.value.get(characterId);
	if (!ch) return null;
	return getCharacterIconUrl(ch, preferIconImage.value);
}

function isPlaced(characterId: string): boolean {
	return placedCharacters.value.some(p => p.characterId === characterId);
}

function setColorTheme(t: 'dark' | 'light') {
	colorTheme.value = t;
	if (t === 'dark') {
		bgColor.value = '#1d1e20';
		plotBgColor.value = '#ffffff';
		textColor.value = '#f3f4f6';
		authorColor.value = '#b8bec8';
		lineColor.value = '#7a7d85';
	} else {
		bgColor.value = '#f4f6f9';
		plotBgColor.value = '#ffffff';
		textColor.value = '#1e2430';
		authorColor.value = '#4b5563';
		lineColor.value = '#94a3b8';
	}
}

function applyQuadrantPreset(pr: { top: string; bottom: string; left: string; right: string; title: string }) {
	axisTop.value = pr.top;
	axisBottom.value = pr.bottom;
	axisLeft.value = pr.left;
	axisRight.value = pr.right;
	chartTitle.value = pr.title;
}

function applyGridPreset(kind: 'align_3x3' | 'tier_4' | 'grid_2x2') {
	if (kind === 'align_3x3') {
		chartTitle.value = i18n.ts._moonArchive.chartGridPresetAlign;
		gridCols.value = [
			i18n.ts._moonArchive.alignAxisLawful,
			i18n.ts._moonArchive.alignAxisNeutralCol,
			i18n.ts._moonArchive.alignAxisChaotic,
		];
		gridRows.value = [
			i18n.ts._moonArchive.alignAxisGood,
			i18n.ts._moonArchive.alignAxisNeutralRow,
			i18n.ts._moonArchive.alignAxisEvil,
		];
	} else if (kind === 'tier_4') {
		chartTitle.value = i18n.ts._moonArchive.chartGridPresetTier;
		gridCols.value = [i18n.ts._moonArchive.chartPaletteTitle];
		gridRows.value = ['S', 'A', 'B', 'C'];
	} else {
		gridCols.value = [`${i18n.ts._moonArchive.chartGridColDefault}1`, `${i18n.ts._moonArchive.chartGridColDefault}2`];
		gridRows.value = [`${i18n.ts._moonArchive.chartGridRowDefault}1`, `${i18n.ts._moonArchive.chartGridRowDefault}2`];
	}
}

function toggleCharacterPlacement(ch: MoonPackedCharacter) {
	const exists = placedCharacters.value.findIndex(p => p.characterId === ch.id);
	if (exists >= 0) {
		placedCharacters.value.splice(exists, 1);
		if (selectedCharId.value === ch.id) selectedCharId.value = null;
	} else {
		const idx = placedCharacters.value.length;
		// Spread newly placed characters neatly around the plot center so they don't stack invisibly
		const cols = 4;
		const xPct = 0.28 + ((idx % cols) * 0.145);
		const yPct = 0.34 + ((Math.floor(idx / cols) % 4) * 0.145);
		placedCharacters.value.push({
			characterId: ch.id,
			xPct: Math.min(0.86, Math.max(0.14, xPct)),
			yPct: Math.min(0.86, Math.max(0.2, yPct)),
		});
		selectedCharId.value = ch.id;
		selectedTextId.value = null;
	}
}

function placeAllFiltered() {
	let idx = placedCharacters.value.length;
	for (const ch of filteredCharacters.value) {
		if (isPlaced(ch.id)) continue;
		const cols = 5;
		const xPct = 0.22 + ((idx % cols) * 0.14);
		const yPct = 0.3 + ((Math.floor(idx / cols) % 5) * 0.13);
		placedCharacters.value.push({
			characterId: ch.id,
			xPct: Math.min(0.86, Math.max(0.14, xPct)),
			yPct: Math.min(0.86, Math.max(0.24, yPct)),
		});
		idx++;
	}
}

function clearPlacedCharacters() {
	placedCharacters.value = [];
	selectedCharId.value = null;
}

async function autoPlaceByAlignment() {
	const alignCoords: Record<string, { col: number; row: number }> = {
		lawful_good: { col: 0, row: 0 },
		neutral_good: { col: 1, row: 0 },
		chaotic_good: { col: 2, row: 0 },
		lawful_neutral: { col: 0, row: 1 },
		true_neutral: { col: 1, row: 1 },
		chaotic_neutral: { col: 2, row: 1 },
		lawful_evil: { col: 0, row: 2 },
		neutral_evil: { col: 1, row: 2 },
		chaotic_evil: { col: 2, row: 2 },
	};
	const geom = getGridGeometry(canvasWidth.value, canvasHeight.value);
	const cellCounters = new Map<string, number>();
	const next: PlacedCharacter[] = [];
	for (const ch of filteredCharacters.value) {
		const coord = alignCoords[ch.alignment];
		if (!coord) continue;
		const key = `${coord.col}-${coord.row}`;
		const n = cellCounters.get(key) ?? 0;
		cellCounters.set(key, n + 1);
		const cellW = geom.plotW / 3;
		const cellH = geom.plotH / 3;
		const subCol = n % 3;
		const subRow = Math.floor(n / 3);
		const cx = geom.plotX + coord.col * cellW + ((subCol + 0.5) / 3) * cellW;
		const cy = geom.plotY + coord.row * cellH + Math.min(0.85, 0.28 + subRow * 0.32) * cellH;
		next.push({
			characterId: ch.id,
			xPct: cx / canvasWidth.value,
			yPct: cy / canvasHeight.value,
		});
	}
	if (next.length === 0) {
		await os.alert({ type: 'info', text: i18n.ts._moonArchive.chartAutoPlaceAlignEmpty });
		return;
	}
	if (placedCharacters.value.length > 0) {
		const { canceled } = await os.confirm({
			type: 'warning',
			text: i18n.ts._moonArchive.chartAutoPlaceConfirm,
		});
		if (canceled) return;
	}
	placedCharacters.value = next;
	selectedCharId.value = null;
}

function bringCharacterToFront(characterId: string) {
	const idx = placedCharacters.value.findIndex(p => p.characterId === characterId);
	if (idx < 0 || idx === placedCharacters.value.length - 1) return;
	const [item] = placedCharacters.value.splice(idx, 1);
	placedCharacters.value.push(item);
}

function removePlacedCharacter(characterId: string) {
	placedCharacters.value = placedCharacters.value.filter(p => p.characterId !== characterId);
	if (selectedCharId.value === characterId) selectedCharId.value = null;
}

function addFreeText(initial = '') {
	const id = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
	placedTexts.value.push({
		id,
		text: initial || i18n.ts._moonArchive.chartDefaultFreeText,
		xPct: 0.5,
		yPct: 0.18,
		color: baseMode.value === 'image' ? '#d1d5db' : authorColor.value,
		fontSize: 34,
	});
	selectedTextId.value = id;
	selectedCharId.value = null;
}

function selectText(id: string) {
	selectedTextId.value = id;
	selectedCharId.value = null;
}

function removeFreeText(id: string) {
	placedTexts.value = placedTexts.value.filter(t => t.id !== id);
	if (selectedTextId.value === id) selectedTextId.value = null;
}

function onStageBackgroundPointerDown() {
	selectedCharId.value = null;
	selectedTextId.value = null;
}

// --- Drag & Drop (Pointer Events: Mouse + Touch) ---
function startDragPosition(
	ev: PointerEvent,
	getInitial: () => { xPct: number; yPct: number },
	apply: (xPct: number, yPct: number) => void,
) {
	const stage = stageEl.value;
	if (!stage) return;
	const rect = stage.getBoundingClientRect();
	if (rect.width <= 0 || rect.height <= 0) return;

	const startX = ev.clientX;
	const startY = ev.clientY;
	const init = getInitial();

	const onMove = (moveEv: PointerEvent) => {
		const dx = (moveEv.clientX - startX) / rect.width;
		const dy = (moveEv.clientY - startY) / rect.height;
		const nextX = Math.min(0.98, Math.max(0.02, init.xPct + dx));
		const nextY = Math.min(0.98, Math.max(0.02, init.yPct + dy));
		apply(nextX, nextY);
	};

	const onUp = () => {
		window.removeEventListener('pointermove', onMove);
		window.removeEventListener('pointerup', onUp);
		window.removeEventListener('pointercancel', onUp);
	};

	window.addEventListener('pointermove', onMove);
	window.addEventListener('pointerup', onUp);
	window.addEventListener('pointercancel', onUp);
}

function startDragCharacter(item: PlacedCharacter, ev: PointerEvent) {
	selectedCharId.value = item.characterId;
	selectedTextId.value = null;
	bringCharacterToFront(item.characterId);
	startDragPosition(
		ev,
		() => ({ xPct: item.xPct, yPct: item.yPct }),
		(x, y) => {
			item.xPct = x;
			item.yPct = y;
		},
	);
}

function startDragText(tx: PlacedText, ev: PointerEvent) {
	selectedTextId.value = tx.id;
	selectedCharId.value = null;
	startDragPosition(
		ev,
		() => ({ xPct: tx.xPct, yPct: tx.yPct }),
		(x, y) => {
			tx.xPct = x;
			tx.yPct = y;
		},
	);
}

// --- Node live preview styles (matched 1:1 with canvas export) ---
function getCharacterNodeStyle(item: PlacedCharacter) {
	return {
		left: `${item.xPct * 100}%`,
		top: `${item.yPct * 100}%`,
		width: `${(iconSize.value / canvasWidth.value) * 100}%`,
	};
}

function getCharacterFrameStyle(item: PlacedCharacter) {
	const ch = characterMap.value.get(item.characterId);
	const borderPx = Math.max(2, Math.round(4 * stageScale.value));
	const borderColor = ch?.themeColor || '#6c8cff';
	let borderRadius = '0px';
	if (iconShape.value === 'circle') borderRadius = '50%';
	else if (iconShape.value === 'rounded') borderRadius = `${Math.max(4, Math.round(iconSize.value * 0.16 * stageScale.value))}px`;
	return {
		borderRadius,
		border: useThemeColorBorder.value ? `${borderPx}px solid ${borderColor}` : 'none',
		background: iconShape.value !== 'raw' ? 'rgba(255,255,255,0.08)' : 'transparent',
	};
}

function isUsingPortraitFallback(ch: MoonPackedCharacter | undefined): boolean {
	return Boolean(ch && (!preferIconImage.value || !ch.iconFile) && ch.avatarFile);
}

function getCharacterImgStyle(item: PlacedCharacter) {
	const ch = characterMap.value.get(item.characterId);
	const usingPortraitFallback = isUsingPortraitFallback(ch);
	if (iconShape.value === 'raw') {
		return { objectFit: 'contain' as const, objectPosition: 'center center' };
	}
	return {
		objectFit: 'cover' as const,
		objectPosition: usingPortraitFallback ? 'center top' : 'center center',
	};
}

function getNamePillStyle(item: PlacedCharacter) {
	const ch = characterMap.value.get(item.characterId);
	const fs = Math.max(9, Math.round(Math.max(15, iconSize.value * 0.16) * stageScale.value));
	return {
		fontSize: `${fs}px`,
		borderColor: useThemeColorBorder.value && ch?.themeColor ? ch.themeColor : 'rgba(255,255,255,0.2)',
	};
}

function getTextNodeStyle(tx: PlacedText) {
	return {
		left: `${tx.xPct * 100}%`,
		top: `${tx.yPct * 100}%`,
		color: tx.color,
		fontSize: `${Math.max(10, Math.round(tx.fontSize * stageScale.value))}px`,
	};
}

// --- Per-character Icon Cropping (saves directly to Character Catalog!) ---
function openIconCropMenu(ch: MoonPackedCharacter, ev: MouseEvent) {
	const items: any[] = [
		{
			icon: 'ti ti-upload',
			text: i18n.ts._moonArchive.uploadAndCropIcon,
			action: () => {
				pendingCropChar.value = ch;
				charIconCropInputEl.value?.click();
			},
		},
		{
			icon: 'ti ti-cloud',
			text: i18n.ts._moonArchive.chartCropIconFromDrive,
			action: () => cropIconFromDriveForChar(ch),
		},
	];
	if (ch.avatarFile) {
		items.unshift({
			icon: 'ti ti-scissors',
			text: i18n.ts._moonArchive.cropIconFromPortrait,
			action: () => cropIconFromUrlForChar(ch, ch.avatarFile!.url, `${ch.name}-icon.png`),
		});
	}
	os.popupMenu(items, ev.currentTarget);
}

async function saveCroppedIconToCharacter(ch: MoonPackedCharacter, iconFileId: string) {
	const updated = await (misskeyApi as any)('moon/archive/characters/update', {
		id: ch.id,
		iconFileId,
	}) as MoonPackedCharacter;
	const idx = characters.value.findIndex(c => c.id === ch.id);
	if (idx >= 0) {
		characters.value[idx] = updated;
	}
	os.success();
}

async function onCharIconCropInput(ev: Event) {
	const input = ev.target as HTMLInputElement;
	const file = input.files?.[0];
	input.value = '';
	const ch = pendingCropChar.value;
	pendingCropChar.value = null;
	if (!file || !ch) return;

	croppingCharId.value = ch.id;
	try {
		const uploaded = await uploadCharacterIconFile(file, { aspectRatio: 1, skipCrop: false });
		if (uploaded) {
			await saveCroppedIconToCharacter(ch, uploaded.id);
		}
	} catch (err: any) {
		if (err?.message === 'UNSUPPORTED_IMAGE_TYPE') {
			await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		} else if (err != null) {
			await os.alert({ type: 'error', text: err?.message ?? String(err) });
		}
	} finally {
		croppingCharId.value = null;
	}
}

async function cropIconFromUrlForChar(ch: MoonPackedCharacter, url: string, fallbackName: string) {
	croppingCharId.value = ch.id;
	try {
		const sourceFile = await fetchImageUrlAsFile(url, fallbackName);
		const uploaded = await uploadCharacterIconFile(sourceFile, { aspectRatio: 1, skipCrop: false });
		if (uploaded) {
			await saveCroppedIconToCharacter(ch, uploaded.id);
		}
	} catch (err: any) {
		if (err?.message === 'UNSUPPORTED_IMAGE_TYPE') {
			await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		} else if (err != null) {
			await os.alert({ type: 'error', text: err?.message ?? String(err) });
		}
	} finally {
		croppingCharId.value = null;
	}
}

async function cropIconFromDriveForChar(ch: MoonPackedCharacter) {
	const files = await chooseDriveFile({ multiple: false });
	const selected = files[0];
	if (!selected) return;
	if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(selected.type)) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		return;
	}
	await cropIconFromUrlForChar(ch, selected.url, selected.name || `${ch.name}-icon.png`);
}

// --- Template Image Loader ---
async function loadTemplateFromUrl(url: string, revokePrev = false) {
	if (revokePrev && templateObjectUrl) {
		URL.revokeObjectURL(templateObjectUrl);
		templateObjectUrl = null;
	}
	const img = await loadImageSafe(url);
	const maxEdge = 1400;
	const minMaxEdge = 600;
	const longest = Math.max(img.naturalWidth, img.naturalHeight, 1);
	const scale = longest > maxEdge ? maxEdge / longest : (longest < minMaxEdge ? minMaxEdge / longest : 1);
	templateWidth.value = Math.max(1, Math.round(img.naturalWidth * scale));
	templateHeight.value = Math.max(1, Math.round(img.naturalHeight * scale));
	templateImgEl.value = img;
	templateImageUrl.value = url;
	await nextTick();
	renderBackgroundCanvas();
}

async function onTemplateFileInput(ev: Event) {
	const input = ev.target as HTMLInputElement;
	const file = input.files?.[0];
	input.value = '';
	if (!file) return;
	if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		return;
	}
	if (templateObjectUrl) URL.revokeObjectURL(templateObjectUrl);
	const objUrl = URL.createObjectURL(file);
	templateObjectUrl = objUrl;
	try {
		await loadTemplateFromUrl(objUrl, false);
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function pickTemplateFromDrive() {
	const files = await chooseDriveFile({ multiple: false });
	const selected = files[0];
	if (!selected) return;
	if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(selected.type)) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		return;
	}
	try {
		await loadTemplateFromUrl(selected.url, true);
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function clearTemplateImage() {
	if (templateObjectUrl) {
		URL.revokeObjectURL(templateObjectUrl);
		templateObjectUrl = null;
	}
	templateImgEl.value = null;
	templateImageUrl.value = null;
	await nextTick();
	renderBackgroundCanvas();
}

// --- Canvas Drawing (Shared between live preview & PNG export!) ---
function getQuadrantGeometry(w: number, h: number) {
	const marginX = 128;
	const plotTop = 308;
	const plotBottom = h - 108;
	const plotW = w - marginX * 2;
	const plotH = plotBottom - plotTop;
	return { plotX: marginX, plotY: plotTop, plotW, plotH };
}

function getGridGeometry(w: number, h: number) {
	const plotX = 152;
	const plotY = 296;
	const plotW = w - plotX - 56;
	const plotH = h - plotY - 56;
	return { plotX, plotY, plotW, plotH };
}

const VERTICAL_ROTATE_CHARS = new Set(['ー', '〜', '～', '（', '）', '(', ')', '「', '」', '【', '】', '『', '』', '-', '－', '―', '…', '・']);

function drawVerticalLabel(ctx: CanvasRenderingContext2D, text: string, x: number, centerY: number, baseFontSize: number, maxHeight: number) {
	const chars = Array.from(text.trim());
	if (chars.length === 0) return;
	const fittedSize = Math.max(18, Math.min(baseFontSize, Math.floor(maxHeight / (chars.length * 1.15))));
	const lineH = fittedSize * 1.15;
	const startY = centerY - ((chars.length - 1) * lineH) / 2;
	ctx.save();
	ctx.font = `700 ${fittedSize}px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif`;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	for (let i = 0; i < chars.length; i++) {
		const ch = chars[i];
		const cy = startY + i * lineH;
		if (VERTICAL_ROTATE_CHARS.has(ch)) {
			ctx.save();
			ctx.translate(x, cy);
			ctx.rotate(Math.PI / 2);
			ctx.fillText(ch, 0, 0);
			ctx.restore();
		} else {
			ctx.fillText(ch, x, cy);
		}
	}
	ctx.restore();
}

function drawChartBackground(ctx: CanvasRenderingContext2D, w: number, h: number) {
	ctx.clearRect(0, 0, w, h);

	if (baseMode.value === 'image') {
		ctx.fillStyle = '#1d1e20';
		ctx.fillRect(0, 0, w, h);
		if (templateImgEl.value) {
			ctx.drawImage(templateImgEl.value, 0, 0, w, h);
		}
		return;
	}

	const fontFamily = '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif';
	ctx.fillStyle = bgColor.value;
	ctx.fillRect(0, 0, w, h);

	// Title
	ctx.fillStyle = textColor.value;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	if (chartTitle.value.trim()) {
		ctx.font = `800 50px ${fontFamily}`;
		ctx.fillText(chartTitle.value.trim(), w / 2, 82, w - 100);
	}

	// Credit (top-right under title)
	if (creditText.value.trim()) {
		ctx.save();
		ctx.font = `500 20px ${fontFamily}`;
		ctx.textAlign = 'right';
		ctx.globalAlpha = 0.72;
		ctx.fillText(creditText.value.trim(), w - 72, 134, w - 140);
		ctx.restore();
	}

	// Author line ("やった人 ________")
	if (authorText.value.trim()) {
		ctx.save();
		const labelText = i18n.ts._moonArchive.chartAuthorPrefix;
		ctx.font = `600 28px ${fontFamily}`;
		ctx.textAlign = 'right';
		ctx.fillStyle = textColor.value;
		ctx.fillText(labelText, 412, 182);

		ctx.textAlign = 'center';
		ctx.font = `700 30px ${fontFamily}`;
		ctx.fillStyle = authorColor.value;
		ctx.fillText(authorText.value.trim(), 700, 178, 520);

		ctx.strokeStyle = lineColor.value;
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(432, 200);
		ctx.lineTo(968, 200);
		ctx.stroke();
		ctx.restore();
	}

	if (baseMode.value === 'quadrant') {
		const { plotX, plotY, plotW, plotH } = getQuadrantGeometry(w, h);
		// Plot rectangle
		ctx.fillStyle = plotBgColor.value;
		ctx.fillRect(plotX, plotY, plotW, plotH);

		// Center cross axes
		ctx.strokeStyle = lineColor.value;
		ctx.lineWidth = 2.5;
		ctx.beginPath();
		ctx.moveTo(plotX + plotW / 2, plotY);
		ctx.lineTo(plotX + plotW / 2, plotY + plotH);
		ctx.moveTo(plotX, plotY + plotH / 2);
		ctx.lineTo(plotX + plotW, plotY + plotH / 2);
		ctx.stroke();

		// Subtle border around plot
		ctx.strokeStyle = lineColor.value;
		ctx.lineWidth = 2;
		ctx.strokeRect(plotX, plotY, plotW, plotH);

		// Axis labels
		ctx.fillStyle = textColor.value;
		ctx.font = `700 42px ${fontFamily}`;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		if (axisTop.value.trim()) ctx.fillText(axisTop.value.trim(), w / 2, plotY - 40, plotW);
		if (axisBottom.value.trim()) ctx.fillText(axisBottom.value.trim(), w / 2, plotY + plotH + 50, plotW);
		if (axisLeft.value.trim()) drawVerticalLabel(ctx, axisLeft.value.trim(), plotX / 2, plotY + plotH / 2, 40, plotH - 24);
		if (axisRight.value.trim()) drawVerticalLabel(ctx, axisRight.value.trim(), plotX + plotW + (w - (plotX + plotW)) / 2, plotY + plotH / 2, 40, plotH - 24);
	} else if (baseMode.value === 'grid') {
		const cols = Math.max(1, gridCols.value.length);
		const rows = Math.max(1, gridRows.value.length);
		const { plotX, plotY, plotW, plotH } = getGridGeometry(w, h);
		const cellW = plotW / cols;
		const cellH = plotH / rows;

		ctx.fillStyle = plotBgColor.value;
		ctx.fillRect(plotX, plotY, plotW, plotH);

		// Subtle alternating cell tint for readability
		ctx.save();
		ctx.fillStyle = colorTheme.value === 'dark' ? 'rgba(0, 0, 0, 0.035)' : 'rgba(15, 23, 42, 0.03)';
		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < cols; c++) {
				if ((r + c) % 2 === 1) {
					ctx.fillRect(plotX + c * cellW, plotY + r * cellH, cellW, cellH);
				}
			}
		}
		ctx.restore();

		// Grid lines
		ctx.strokeStyle = lineColor.value;
		ctx.lineWidth = 2.5;
		ctx.strokeRect(plotX, plotY, plotW, plotH);
		ctx.beginPath();
		for (let c = 1; c < cols; c++) {
			ctx.moveTo(plotX + c * cellW, plotY);
			ctx.lineTo(plotX + c * cellW, plotY + plotH);
		}
		for (let r = 1; r < rows; r++) {
			ctx.moveTo(plotX, plotY + r * cellH);
			ctx.lineTo(plotX + plotW, plotY + r * cellH);
		}
		ctx.stroke();

		// Column headers
		ctx.fillStyle = textColor.value;
		ctx.font = `700 32px ${fontFamily}`;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		for (let c = 0; c < cols; c++) {
			const label = (gridCols.value[c] ?? '').trim();
			if (label) ctx.fillText(label, plotX + (c + 0.5) * cellW, plotY - 34, cellW - 14);
		}

		// Row headers
		for (let r = 0; r < rows; r++) {
			const label = (gridRows.value[r] ?? '').trim();
			if (label) {
				ctx.fillText(label, plotX / 2, plotY + (r + 0.5) * cellH, plotX - 20);
			}
		}
	}
}

function renderBackgroundCanvas() {
	const canvas = bgCanvasEl.value;
	if (!canvas) return;
	const ctx = canvas.getContext('2d');
	if (!ctx) return;
	drawChartBackground(ctx, canvasWidth.value, canvasHeight.value);
}

/**
 * CORS で canvas が汚染されないよう、可能な限り fetch -> ObjectURL 経由で画像を読み込む。
 */
async function loadImageSafe(url: string): Promise<HTMLImageElement> {
	if (url.startsWith('blob:') || url.startsWith('data:')) {
		return await new Promise((resolve, reject) => {
			const img = new Image();
			img.onload = () => resolve(img);
			img.onerror = () => reject(new Error('Failed to load image'));
			img.src = url;
		});
	}
	const res = await window.fetch(url, { credentials: 'same-origin' });
	if (!res.ok) throw new Error(`HTTP ${res.status}`);
	const blob = await res.blob();
	const objUrl = URL.createObjectURL(blob);
	try {
		return await new Promise((resolve, reject) => {
			const img = new Image();
			img.onload = () => resolve(img);
			img.onerror = () => reject(new Error('Failed to decode image'));
			img.src = objUrl;
		});
	} finally {
		URL.revokeObjectURL(objUrl);
	}
}

function drawRoundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
	const radius = Math.min(r, w / 2, h / 2);
	ctx.beginPath();
	ctx.moveTo(x + radius, y);
	ctx.arcTo(x + w, y, x + w, y + h, radius);
	ctx.arcTo(x + w, y + h, x, y + h, radius);
	ctx.arcTo(x, y + h, x, y, radius);
	ctx.arcTo(x, y, x + w, y, radius);
	ctx.closePath();
}

async function renderFinalChartBlob(): Promise<{ blob: Blob; failedNames: string[] }> {
	const w = canvasWidth.value;
	const h = canvasHeight.value;
	const offscreen = window.document.createElement('canvas');
	offscreen.width = w;
	offscreen.height = h;
	const ctx = offscreen.getContext('2d');
	if (!ctx) throw new Error('Canvas 2D context unavailable');

	drawChartBackground(ctx, w, h);

	const size = iconSize.value;
	const fontFamily = '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif';
	const failedNames: string[] = [];

	for (const item of placedCharacters.value) {
		const ch = characterMap.value.get(item.characterId);
		if (!ch) continue;
		const cx = item.xPct * w;
		const cy = item.yPct * h;
		const left = cx - size / 2;
		const top = cy - size / 2;
		const radius = iconShape.value === 'circle'
			? size / 2
			: iconShape.value === 'rounded'
				? Math.round(size * 0.16)
				: 0;

		const primaryUrl = getCharacterIconOriginalUrl(ch, preferIconImage.value);
		const fallbackUrl = getCharacterIconUrl(ch, preferIconImage.value);
		let img: HTMLImageElement | null = null;
		if (primaryUrl) {
			try {
				img = await loadImageSafe(primaryUrl);
			} catch {
				if (fallbackUrl && fallbackUrl !== primaryUrl) {
					try {
						img = await loadImageSafe(fallbackUrl);
					} catch {
						img = null;
					}
				}
				if (!img) {
					failedNames.push(ch.name);
				}
			}
		}

		ctx.save();
		if (iconShape.value === 'circle') {
			ctx.beginPath();
			ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
			ctx.closePath();
			ctx.clip();
		} else if (iconShape.value === 'rounded') {
			drawRoundedRectPath(ctx, left, top, size, size, radius);
			ctx.clip();
		} else if (iconShape.value === 'square') {
			ctx.beginPath();
			ctx.rect(left, top, size, size);
			ctx.clip();
		}

		if (img) {
			const iw = img.naturalWidth || 1;
			const ih = img.naturalHeight || 1;
			if (iconShape.value === 'raw') {
				// object-fit: contain (preserves full transparent silhouette!)
				const ratio = Math.min(size / iw, size / ih);
				const dw = iw * ratio;
				const dh = ih * ratio;
				ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
			} else {
				// object-fit: cover (top-anchored when falling back to portrait, matching preview CSS object-position: center top)
				const usingPortraitFallback = isUsingPortraitFallback(ch);
				const ratio = Math.max(size / iw, size / ih);
				const dw = iw * ratio;
				const dh = ih * ratio;
				const drawY = usingPortraitFallback ? top : cy - dh / 2;
				ctx.drawImage(img, cx - dw / 2, drawY, dw, dh);
			}
		} else {
			ctx.fillStyle = ch.themeColor || '#64748b';
			ctx.fillRect(left, top, size, size);
			ctx.fillStyle = '#ffffff';
			ctx.font = `700 ${Math.round(size * 0.36)}px ${fontFamily}`;
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillText(ch.name.slice(0, 1) || '?', cx, cy);
		}
		ctx.restore();

		// Theme color border
		if (useThemeColorBorder.value) {
			ctx.save();
			ctx.strokeStyle = ch.themeColor || '#6c8cff';
			ctx.lineWidth = 4;
			if (iconShape.value === 'circle') {
				ctx.beginPath();
				ctx.arc(cx, cy, size / 2 - 2, 0, Math.PI * 2);
				ctx.stroke();
			} else if (iconShape.value === 'rounded') {
				drawRoundedRectPath(ctx, left + 2, top + 2, size - 4, size - 4, radius);
				ctx.stroke();
			} else {
				ctx.strokeRect(left + 2, top + 2, size - 4, size - 4);
			}
			ctx.restore();
		}

		// Character name label pill below icon
		if (showCharacterNames.value && ch.name) {
			ctx.save();
			const fs = Math.max(15, Math.round(size * 0.16));
			ctx.font = `700 ${fs}px ${fontFamily}`;
			const metrics = ctx.measureText(ch.name);
			const pillW = Math.min(size * 1.6, metrics.width + 18);
			const pillH = fs + 10;
			const pillX = cx - pillW / 2;
			const pillY = top + size + 5;
			drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
			ctx.fillStyle = 'rgba(20, 22, 26, 0.84)';
			ctx.fill();
			if (useThemeColorBorder.value && ch.themeColor) {
				ctx.strokeStyle = ch.themeColor;
				ctx.lineWidth = 2;
				ctx.stroke();
			}
			ctx.fillStyle = '#ffffff';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillText(ch.name, cx, pillY + pillH / 2, pillW - 12);
			ctx.restore();
		}
	}

	// Free texts
	for (const tx of placedTexts.value) {
		if (!tx.text.trim()) continue;
		ctx.save();
		ctx.font = `700 ${tx.fontSize}px ${fontFamily}`;
		ctx.fillStyle = tx.color;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(tx.text, tx.xPct * w, tx.yPct * h);
		ctx.restore();
	}

	const blob = await new Promise<Blob>((resolve, reject) => {
		offscreen.toBlob(b => {
			if (b) resolve(b);
			else reject(new Error('Failed to encode PNG'));
		}, 'image/png');
	});
	return { blob, failedNames };
}

function makeOutputFilename(): string {
	const d = new Date();
	const pad = (n: number) => String(n).padStart(2, '0');
	return `character-chart-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}

async function warnIfPartialExport(failedNames: string[]) {
	if (failedNames.length > 0) {
		await os.alert({
			type: 'warning',
			text: i18n.tsx._moonArchive.chartExportPartialWarning({ names: failedNames.join(', ') }),
		});
	}
}

async function downloadChartPng() {
	if (!canExport.value) return;
	exporting.value = true;
	try {
		const { blob, failedNames } = await renderFinalChartBlob();
		const url = URL.createObjectURL(blob);
		const a = window.document.createElement('a');
		a.href = url;
		a.download = makeOutputFilename();
		window.document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
		if (failedNames.length > 0) {
			await warnIfPartialExport(failedNames);
		} else {
			os.success();
		}
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	} finally {
		exporting.value = false;
	}
}

async function copyChartToClipboard() {
	if (!canExport.value) return;
	if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
		await os.alert({ type: 'info', text: i18n.ts._moonArchive.chartClipboardUnsupported });
		return;
	}
	exporting.value = true;
	try {
		const { blob, failedNames } = await renderFinalChartBlob();
		await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
		if (failedNames.length > 0) {
			await warnIfPartialExport(failedNames);
		} else {
			os.success();
		}
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	} finally {
		exporting.value = false;
	}
}

async function postChartAsNote() {
	if (!canExport.value) return;
	exporting.value = true;
	try {
		const { blob, failedNames } = await renderFinalChartBlob();
		if (failedNames.length > 0) {
			await warnIfPartialExport(failedNames);
		}
		const file = new File([blob], makeOutputFilename(), { type: 'image/png' });
		const uploaded = await launchUploaderSafe([file], { multiple: false });
		const driveFile = uploaded[0];
		if (!driveFile) return;
		const titleText = baseMode.value !== 'image' && chartTitle.value.trim() ? chartTitle.value.trim() : '';
		await os.post({
			initialFiles: [driveFile],
			initialText: titleText,
		});
	} catch (err: any) {
		if (err != null) {
			await os.alert({ type: 'error', text: err?.message ?? String(err) });
		}
	} finally {
		exporting.value = false;
	}
}

// --- Draft persistence ---
function saveDraft() {
	try {
		const draft = {
			baseMode: baseMode.value,
			chartTitle: chartTitle.value,
			authorText: authorText.value,
			creditText: creditText.value,
			axisTop: axisTop.value,
			axisBottom: axisBottom.value,
			axisLeft: axisLeft.value,
			axisRight: axisRight.value,
			gridCols: gridCols.value,
			gridRows: gridRows.value,
			colorTheme: colorTheme.value,
			bgColor: bgColor.value,
			plotBgColor: plotBgColor.value,
			textColor: textColor.value,
			authorColor: authorColor.value,
			lineColor: lineColor.value,
			iconSize: iconSize.value,
			iconShape: iconShape.value,
			useThemeColorBorder: useThemeColorBorder.value,
			showCharacterNames: showCharacterNames.value,
			preferIconImage: preferIconImage.value,
			placedCharacters: placedCharacters.value,
			placedTexts: placedTexts.value,
		};
		const key = getDraftStorageKey();
		if (key) {
			window.localStorage.setItem(key, JSON.stringify(draft));
		}
	} catch {
		// ignore storage errors
	}
}

function loadDraft() {
	try {
		const key = getDraftStorageKey();
		const raw = key ? window.localStorage.getItem(key) : null;
		if (!raw) return;
		const d = JSON.parse(raw);
		if (d.baseMode === 'quadrant' || d.baseMode === 'grid' || d.baseMode === 'image') baseMode.value = d.baseMode;
		if (typeof d.chartTitle === 'string') chartTitle.value = d.chartTitle;
		if (typeof d.authorText === 'string') authorText.value = d.authorText;
		if (typeof d.creditText === 'string') creditText.value = d.creditText;
		if (typeof d.axisTop === 'string') axisTop.value = d.axisTop;
		if (typeof d.axisBottom === 'string') axisBottom.value = d.axisBottom;
		if (typeof d.axisLeft === 'string') axisLeft.value = d.axisLeft;
		if (typeof d.axisRight === 'string') axisRight.value = d.axisRight;
		if (Array.isArray(d.gridCols) && d.gridCols.length > 0) gridCols.value = d.gridCols.map(String);
		if (Array.isArray(d.gridRows) && d.gridRows.length > 0) gridRows.value = d.gridRows.map(String);
		if (d.colorTheme === 'dark' || d.colorTheme === 'light' || d.colorTheme === 'custom') colorTheme.value = d.colorTheme;
		if (typeof d.bgColor === 'string') bgColor.value = d.bgColor;
		if (typeof d.plotBgColor === 'string') plotBgColor.value = d.plotBgColor;
		if (typeof d.textColor === 'string') textColor.value = d.textColor;
		if (typeof d.authorColor === 'string') {
			authorColor.value = d.authorColor;
		} else {
			authorColor.value = colorTheme.value === 'light' ? '#4b5563' : '#b8bec8';
		}
		if (typeof d.lineColor === 'string') lineColor.value = d.lineColor;
		if (typeof d.iconSize === 'number') iconSize.value = Math.min(220, Math.max(52, d.iconSize));
		if (d.iconShape === 'raw' || d.iconShape === 'circle' || d.iconShape === 'rounded' || d.iconShape === 'square') iconShape.value = d.iconShape;
		if (typeof d.useThemeColorBorder === 'boolean') useThemeColorBorder.value = d.useThemeColorBorder;
		if (typeof d.showCharacterNames === 'boolean') showCharacterNames.value = d.showCharacterNames;
		if (typeof d.preferIconImage === 'boolean') preferIconImage.value = d.preferIconImage;
		if (Array.isArray(d.placedCharacters)) {
			placedCharacters.value = d.placedCharacters
				.filter((p: any) => p && typeof p.characterId === 'string' && typeof p.xPct === 'number' && typeof p.yPct === 'number')
				.map((p: any) => ({ characterId: p.characterId, xPct: p.xPct, yPct: p.yPct }));
		}
		if (Array.isArray(d.placedTexts)) {
			placedTexts.value = d.placedTexts
				.filter((t: any) => t && typeof t.id === 'string' && typeof t.text === 'string')
				.map((t: any) => ({
					id: t.id,
					text: t.text,
					xPct: typeof t.xPct === 'number' ? t.xPct : 0.5,
					yPct: typeof t.yPct === 'number' ? t.yPct : 0.2,
					color: typeof t.color === 'string' ? t.color : '#ffffff',
					fontSize: typeof t.fontSize === 'number' ? t.fontSize : 32,
				}));
		}
	} catch {
		// ignore corrupt drafts
	}
}

async function resetDraft() {
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.ts._moonArchive.chartResetConfirm,
	});
	if (canceled) return;
	const key = getDraftStorageKey();
	if (key) {
		window.localStorage.removeItem(key);
	}
	baseMode.value = 'quadrant';
	chartTitle.value = i18n.ts._moonArchive.chartDefaultTitle;
	authorText.value = defaultAuthorLabel.value;
	creditText.value = '';
	axisTop.value = i18n.ts._moonArchive.chartDefaultAxisTop;
	axisBottom.value = i18n.ts._moonArchive.chartDefaultAxisBottom;
	axisLeft.value = i18n.ts._moonArchive.chartDefaultAxisLeft;
	axisRight.value = i18n.ts._moonArchive.chartDefaultAxisRight;
	gridCols.value = [
		i18n.ts._moonArchive.alignAxisLawful,
		i18n.ts._moonArchive.alignAxisNeutralCol,
		i18n.ts._moonArchive.alignAxisChaotic,
	];
	gridRows.value = [
		i18n.ts._moonArchive.alignAxisGood,
		i18n.ts._moonArchive.alignAxisNeutralRow,
		i18n.ts._moonArchive.alignAxisEvil,
	];
	setColorTheme('dark');
	iconSize.value = 116;
	iconShape.value = 'raw';
	useThemeColorBorder.value = false;
	showCharacterNames.value = false;
	preferIconImage.value = true;
	placedCharacters.value = [];
	placedTexts.value = [];
	selectedCharId.value = null;
	selectedTextId.value = null;
	await clearTemplateImage();
}

async function fetchCharacters() {
	loadingChars.value = true;
	try {
		const list = await (misskeyApi as any)('moon/archive/characters/list', {
			limit: 200,
			sort: 'name_asc',
		}) as MoonPackedCharacter[];
		characters.value = list;
		knownSystems.value = [...new Set(list.map(c => c.system.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
		// Prune placed entries for deleted characters
		const validIds = new Set(list.map(c => c.id));
		placedCharacters.value = placedCharacters.value.filter(p => validIds.has(p.characterId));
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	} finally {
		loadingChars.value = false;
	}
}

// Restore draft synchronously before child MkFolder components mount
loadDraft();

watch(
	[
		baseMode,
		chartTitle,
		authorText,
		creditText,
		axisTop,
		axisBottom,
		axisLeft,
		axisRight,
		gridCols,
		gridRows,
		colorTheme,
		bgColor,
		plotBgColor,
		textColor,
		authorColor,
		lineColor,
	],
	async () => {
		await nextTick();
		renderBackgroundCanvas();
		saveDraft();
	},
	{ deep: true },
);

watch(
	[iconSize, iconShape, useThemeColorBorder, showCharacterNames, preferIconImage, placedCharacters, placedTexts],
	() => {
		saveDraft();
	},
	{ deep: true },
);

onMounted(async () => {
	await nextTick();
	renderBackgroundCanvas();
	if (stageEl.value) {
		stageRenderWidth.value = stageEl.value.clientWidth || 720;
		resizeObserver = new ResizeObserver(entries => {
			for (const entry of entries) {
				if (entry.contentRect.width > 0) {
					stageRenderWidth.value = entry.contentRect.width;
				}
			}
		});
		resizeObserver.observe(stageEl.value);
	}
	await fetchCharacters();
});

onUnmounted(() => {
	resizeObserver?.disconnect();
	if (templateObjectUrl) {
		URL.revokeObjectURL(templateObjectUrl);
	}
});

const headerActions = computed(() => [{
	icon: 'ti ti-refresh',
	text: i18n.ts._moonArchive.chartResetBtn,
	handler: () => resetDraft(),
}]);

definePage(() => ({
	title: i18n.ts._moonArchive.chartMakerTitle,
	icon: 'ti ti-chart-dots',
}));
</script>

<style lang="scss" module>
.topBar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 10px;
	padding-bottom: 8px;
	border-bottom: 1px solid var(--MI_THEME-divider);
}

.modeTabs {
	display: inline-flex;
	gap: 4px;
	padding: 3px;
	border-radius: 10px;
	background: var(--MI_THEME-panel);
	border: 1px solid var(--MI_THEME-divider);
	flex-wrap: wrap;
}

.modeTab {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 6px 12px;
	border-radius: 7px;
	font-size: 0.88em;
	font-weight: 600;
	opacity: 0.78;
}

.modeTabActive {
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	opacity: 1;
}

.topActions {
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

.workspace {
	display: grid;
	grid-template-columns: 360px minmax(0, 1fr);
	gap: 16px;
	align-items: start;

	@media (max-width: 980px) {
		grid-template-columns: 1fr;
	}
}

.sidebar {
	display: flex;
	flex-direction: column;
}

.grid2 {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 8px;
}

.presetChips {
	display: flex;
	flex-wrap: wrap;
	gap: 5px;
}

.presetChip {
	padding: 4px 9px;
	border-radius: 999px;
	font-size: 0.78em;
	font-weight: 600;
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);

	&:hover {
		opacity: 0.85;
	}
}

.subLabel {
	font-size: 0.82em;
	font-weight: 600;
	opacity: 0.78;
	margin-bottom: 5px;
}

.hint {
	font-size: 0.82em;
	opacity: 0.75;
	line-height: 1.45;
}

.axisList {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.axisListItem {
	display: flex;
	align-items: center;
	gap: 6px;
}

.themeRow {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	flex-wrap: wrap;
}

.segBtns {
	display: inline-flex;
	flex-wrap: wrap;
	gap: 3px;
	padding: 2px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
}

.segBtn {
	padding: 4px 9px;
	border-radius: 6px;
	font-size: 0.8em;
	font-weight: 600;
	opacity: 0.75;
}

.segBtnActive {
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	opacity: 1;
}

.customColors {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 8px;
}

.colorPickItem {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 6px;
	font-size: 0.82em;
	padding: 4px 8px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);

	> input[type='color'] {
		width: 28px;
		height: 24px;
		border: none;
		background: transparent;
		cursor: pointer;
		padding: 0;
	}
}

.btnWrap {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.sliderField {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.sliderHead {
	display: flex;
	justify-content: space-between;
	font-size: 0.84em;
	font-weight: 600;
}

.rangeInput {
	width: 100%;
	accent-color: var(--MI_THEME-accent);
}

.textItemCard {
	padding: 8px;
	border-radius: 8px;
	display: flex;
	flex-direction: column;
	gap: 6px;
	border: 1px solid var(--MI_THEME-divider);
}

.textItemSelected {
	border-color: var(--MI_THEME-accent);
}

.textItemControls {
	display: flex;
	align-items: center;
	gap: 8px;

	> input[type='color'] {
		width: 28px;
		height: 24px;
		border: none;
		background: transparent;
		cursor: pointer;
		padding: 0;
	}
}

/* Character Palette */
.palettePanel {
	padding: 12px;
	border-radius: 12px;
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.paletteHead {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 6px;
	flex-wrap: wrap;
}

.paletteTitle {
	font-weight: 700;
	font-size: 0.9em;
}

.paletteActions {
	display: inline-flex;
	gap: 8px;
}

.miniLinkBtn {
	font-size: 0.78em;
	color: var(--MI_THEME-accent);

	&:hover {
		text-decoration: underline;
	}
}

.paletteFilters {
	display: flex;
	gap: 6px;
	align-items: center;
}

.paletteEmpty {
	text-align: center;
	padding: 18px 8px;
	font-size: 0.85em;
	opacity: 0.65;
}

.paletteList {
	display: flex;
	flex-direction: column;
	gap: 5px;
	max-height: 400px;
	overflow-y: auto;
	padding-right: 2px;
}

.paletteItem {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 6px 8px;
	border-radius: 9px;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	cursor: pointer;
	transition: border-color 0.12s, background 0.12s;

	&:hover {
		border-color: var(--MI_THEME-accent);
	}
}

.paletteItemPlaced {
	background: color-mix(in srgb, var(--MI_THEME-accent) 14%, var(--MI_THEME-bg));
	border-color: var(--MI_THEME-accent);
}

.paletteThumb {
	width: 36px;
	height: 36px;
	border-radius: 8px;
	overflow: hidden;
	flex-shrink: 0;
	background:
		repeating-conic-gradient(rgba(128, 128, 128, 0.12) 0% 25%, transparent 0% 50%)
		50% / 10px 10px;
	display: flex;
	align-items: center;
	justify-content: center;

	> img {
		width: 100%;
		height: 100%;
		object-fit: contain;
		display: block;
	}
}

.paletteInfo {
	flex: 1;
	min-width: 0;
}

.paletteName {
	display: flex;
	align-items: center;
	gap: 5px;
	font-size: 0.86em;
	font-weight: 700;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.colorDot {
	width: 9px;
	height: 9px;
	border-radius: 50%;
	flex-shrink: 0;
}

.paletteMeta {
	font-size: 0.72em;
	opacity: 0.68;
}

.hasIconBadge {
	color: var(--MI_THEME-accent);
	font-weight: 700;
}

.paletteCropBtn {
	width: 28px;
	height: 28px;
	border-radius: 7px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	opacity: 0.75;

	&:hover {
		opacity: 1;
		background: var(--MI_THEME-accentedBg);
		color: var(--MI_THEME-accent);
	}
}

.paletteCheck {
	width: 22px;
	text-align: center;
	color: var(--MI_THEME-accent);
}

/* Interactive Stage */
.stageArea {
	display: flex;
	flex-direction: column;
	gap: 10px;
	min-width: 0;
}

.stageToolbar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 8px;
	padding: 8px 12px;
	border-radius: 10px;
	background: var(--MI_THEME-panel);
	border: 1px solid var(--MI_THEME-divider);
}

.stageHint {
	font-size: 0.84em;
	opacity: 0.78;
}

.selectionBar {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 6px;
}

.selectionName {
	font-weight: 700;
	font-size: 0.86em;
	padding-right: 4px;
}

.stageViewport {
	display: flex;
	justify-content: center;
	padding: 12px;
	border-radius: 14px;
	background: var(--MI_THEME-panel);
	border: 1px solid var(--MI_THEME-divider);
}

.stageCanvasWrap {
	position: relative;
	width: 100%;
	max-width: 780px;
	overflow: hidden;
	border-radius: 8px;
	box-shadow: 0 8px 28px rgba(0, 0, 0, 0.28);
	touch-action: none;
	user-select: none;
}

.bgCanvas {
	width: 100%;
	height: 100%;
	display: block;
}

.emptyTemplatePrompt {
	position: absolute;
	inset: 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 12px;
	background: #1d1e20;
	color: #e5e7eb;
	text-align: center;
	padding: 20px;
}

.placedNode {
	position: absolute;
	transform: translate(-50%, -50%);
	cursor: grab;
	display: flex;
	flex-direction: column;
	align-items: center;
	z-index: 2;

	&:active {
		cursor: grabbing;
	}
}

.placedNodeSelected {
	outline: 2px dashed var(--MI_THEME-accent);
	outline-offset: 3px;
	border-radius: 8px;
	z-index: 4;
}

.nodeFrame {
	width: 100%;
	aspect-ratio: 1 / 1;
	overflow: hidden;
	box-sizing: border-box;
	display: flex;
	align-items: center;
	justify-content: center;
}

.nodeImg {
	width: 100%;
	height: 100%;
	display: block;
	pointer-events: none;
}

.nodePlaceholder {
	width: 100%;
	height: 100%;
	display: flex;
	align-items: center;
	justify-content: center;
	background: rgba(100, 116, 139, 0.8);
	color: #fff;
	font-size: 1.5em;
}

.nodeNamePill {
	position: absolute;
	top: calc(100% + 3px);
	left: 50%;
	transform: translateX(-50%);
	padding: 2px 7px;
	border-radius: 999px;
	background: rgba(20, 22, 26, 0.84);
	color: #fff;
	border: 1px solid rgba(255, 255, 255, 0.2);
	font-weight: 700;
	white-space: nowrap;
	max-width: 160%;
	overflow: hidden;
	text-overflow: ellipsis;
	pointer-events: none;
}

.placedTextNode {
	position: absolute;
	transform: translate(-50%, -50%);
	cursor: grab;
	font-weight: 700;
	white-space: nowrap;
	padding: 2px 6px;
	z-index: 3;

	&:active {
		cursor: grabbing;
	}
}
</style>
