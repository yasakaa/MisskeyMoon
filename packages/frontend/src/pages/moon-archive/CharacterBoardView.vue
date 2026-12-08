<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div :class="$style.root" class="_gaps_s">
	<!-- Controls -->
	<div class="_panel" :class="$style.toolbar">
		<div :class="$style.presetRow">
			<button
				v-for="p in presetButtons"
				:key="p.id"
				type="button"
				class="_button"
				:class="[$style.presetBtn, boardPreset === p.id ? $style.presetBtnActive : null]"
				@click="boardPreset = p.id"
			>
				<i :class="p.icon"></i>
				<span>{{ p.label }}</span>
			</button>
		</div>

		<div v-if="boardPreset === 'custom'" :class="$style.customAxisRow">
			<MkSelect v-model="customXAxis" :items="axisSelectDef" style="min-width: 150px;">
				<template #label>{{ i18n.ts._moonArchive.boardXAxis }}</template>
			</MkSelect>
			<span :class="$style.axisTimes">×</span>
			<MkSelect v-model="customYAxis" :items="axisSelectDef" style="min-width: 150px;">
				<template #label>{{ i18n.ts._moonArchive.boardYAxis }}</template>
			</MkSelect>
		</div>

		<div :class="$style.optionRow">
			<label v-if="usesArcanaAxis" :class="$style.checkLabel">
				<input v-model="splitArcanaPosition" type="checkbox"/>
				<span>{{ i18n.ts._moonArchive.boardSplitArcanaPosition }}</span>
			</label>
			<label v-if="boardPreset !== 'align_3x3'" :class="$style.checkLabel">
				<input v-model="hideEmptyGroups" type="checkbox"/>
				<span>{{ i18n.ts._moonArchive.boardHideEmpty }}</span>
			</label>
			<label :class="$style.checkLabel">
				<input v-model="showUnassigned" type="checkbox"/>
				<span>{{ i18n.ts._moonArchive.boardShowUnassigned }}</span>
			</label>
			<div :class="$style.imgModeToggle">
				<button
					type="button"
					class="_button"
					:class="[$style.miniToggleBtn, preferIcon ? $style.miniToggleBtnActive : null]"
					@click="preferIcon = true"
				>
					{{ i18n.ts._moonArchive.boardThumbIcon }}
				</button>
				<button
					type="button"
					class="_button"
					:class="[$style.miniToggleBtn, !preferIcon ? $style.miniToggleBtnActive : null]"
					@click="preferIcon = false"
				>
					{{ i18n.ts._moonArchive.boardThumbPortrait }}
				</button>
			</div>
			<div v-if="is2AxisMatrix && matrixRows.length > 0" :class="$style.collapseActions">
				<button type="button" class="_button" :class="$style.miniLinkBtn" @click="expandAllRows">
					{{ i18n.ts._moonArchive.boardExpandAll }}
				</button>
				<button type="button" class="_button" :class="$style.miniLinkBtn" @click="collapseAllRows">
					{{ i18n.ts._moonArchive.boardCollapseAll }}
				</button>
			</div>
		</div>
	</div>

	<!-- 3x3 Classic Alignment Grid -->
	<div v-if="boardPreset === 'align_3x3'" class="_gaps_s">
		<div :class="$style.align3x3Grid">
			<div :class="$style.align3x3Corner"></div>
			<div :class="$style.align3x3AxisHead">{{ i18n.ts._moonArchive.alignAxisLawful }}</div>
			<div :class="$style.align3x3AxisHead">{{ i18n.ts._moonArchive.alignAxisNeutralCol }}</div>
			<div :class="$style.align3x3AxisHead">{{ i18n.ts._moonArchive.alignAxisChaotic }}</div>

			<template v-for="row in align3x3Rows" :key="row.key">
				<div :class="$style.align3x3RowHead" :style="{ '--cell-tint': row.tint }">
					<span>{{ row.label }}</span>
				</div>
				<div
					v-for="cell in row.cells"
					:key="cell.id"
					:class="$style.align3x3Cell"
					:style="{ '--cell-tint': cell.tint }"
				>
					<div :class="$style.cellHead">
						<span :class="$style.colPill" :style="{ '--pill-tint': cell.tint }">{{ cell.label }}</span>
						<span :class="$style.countBadge">{{ cell.chars.length }}</span>
					</div>
					<div :class="$style.cellCards">
						<div v-for="ch in cell.chars" :key="ch.id" :class="$style.charCard">
							<MkA :to="`/moon/characters/${ch.id}`" :class="$style.charCardLink">
								<div :class="[$style.charThumbWrap, isIconThumb(ch) ? $style.charThumbIconMode : null]">
									<img
										v-if="thumbUrl(ch)"
										:src="thumbUrl(ch)!"
										:alt="ch.name"
										loading="lazy"
										:class="$style.charThumb"
									/>
									<div v-else :class="$style.charThumbPlaceholder" :style="ch.themeColor ? { background: `${ch.themeColor}44` } : undefined">
										<i class="ti ti-user"></i>
									</div>
								</div>
								<div :class="$style.charCardFoot">
									<span :class="$style.heartDot" :style="{ color: ch.themeColor || 'var(--MI_THEME-accent)' }">♥</span>
									<span :class="$style.charName">{{ ch.name }}</span>
								</div>
							</MkA>
							<button
								v-if="isOwnArchive"
								type="button"
								class="_button"
								:class="$style.cardEditBtn"
								:title="i18n.ts.edit"
								@click.stop="emit('edit', ch)"
							>
								<i class="ti ti-pencil"></i>
							</button>
						</div>
					</div>
					<button
						v-if="isOwnArchive"
						type="button"
						class="_button"
						:class="$style.addCellBtn"
						@click="emit('createWithPreset', { alignment: cell.id })"
					>
						<i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.boardQuickAdd }}
					</button>
				</div>
			</template>
		</div>

		<div v-if="showUnassigned && unassignedAlignmentChars.length > 0" class="_panel" :class="$style.groupCard">
			<div :class="$style.groupCardHead">
				<span :class="$style.groupTitle">{{ i18n.ts._moonArchive.boardUnassigned }}</span>
				<span :class="$style.countBadge">{{ unassignedAlignmentChars.length }}</span>
			</div>
			<div :class="$style.groupCardGrid">
				<div v-for="ch in unassignedAlignmentChars" :key="ch.id" :class="$style.charCard">
					<MkA :to="`/moon/characters/${ch.id}`" :class="$style.charCardLink">
						<div :class="[$style.charThumbWrap, isIconThumb(ch) ? $style.charThumbIconMode : null]">
							<img v-if="thumbUrl(ch)" :src="thumbUrl(ch)!" :alt="ch.name" loading="lazy" :class="$style.charThumb"/>
							<div v-else :class="$style.charThumbPlaceholder"><i class="ti ti-user"></i></div>
						</div>
						<div :class="$style.charCardFoot">
							<span :class="$style.heartDot" :style="{ color: ch.themeColor || 'var(--MI_THEME-accent)' }">♥</span>
							<span :class="$style.charName">{{ ch.name }}</span>
						</div>
					</MkA>
					<button v-if="isOwnArchive" type="button" class="_button" :class="$style.cardEditBtn" :title="i18n.ts.edit" @click.stop="emit('edit', ch)">
						<i class="ti ti-pencil"></i>
					</button>
				</div>
			</div>
		</div>
	</div>

	<!-- 1-Axis Grouped View (Arcana / Zodiac) -->
	<div v-else-if="boardPreset === 'arcana' || boardPreset === 'zodiac'" :class="$style.singleAxisGrid">
		<div v-if="singleAxisGroups.length === 0" class="_panel" :class="$style.emptyNote">
			{{ i18n.ts._moonArchive.boardNoMatchingGroups }}
		</div>
		<section
			v-for="grp in singleAxisGroups"
			:key="grp.key"
			class="_panel"
			:class="$style.groupCard"
		>
			<div :class="$style.groupCardHead">
				<div :class="$style.groupHeadLeft">
					<span v-if="grp.badge" :class="$style.groupSymbol">{{ grp.badge }}</span>
					<span :class="$style.groupTitle">{{ grp.label }}</span>
					<span v-if="grp.sub" :class="$style.groupSub">{{ grp.sub }}</span>
				</div>
				<div :class="$style.groupHeadRight">
					<span :class="$style.countBadge">{{ grp.chars.length }}</span>
					<button
						v-if="isOwnArchive && grp.preset"
						type="button"
						class="_button"
						:class="$style.inlineAddBtn"
						:title="i18n.ts._moonArchive.boardQuickAdd"
						@click="emit('createWithPreset', grp.preset)"
					>
						<i class="ti ti-plus"></i>
					</button>
				</div>
			</div>
			<div v-if="grp.chars.length > 0" :class="$style.groupCardGrid">
				<div v-for="ch in grp.chars" :key="ch.id" :class="$style.charCard">
					<MkA :to="`/moon/characters/${ch.id}`" :class="$style.charCardLink">
						<div :class="[$style.charThumbWrap, isIconThumb(ch) ? $style.charThumbIconMode : null]">
							<img v-if="thumbUrl(ch)" :src="thumbUrl(ch)!" :alt="ch.name" loading="lazy" :class="$style.charThumb"/>
							<div v-else :class="$style.charThumbPlaceholder" :style="ch.themeColor ? { background: `${ch.themeColor}44` } : undefined">
								<i class="ti ti-user"></i>
							</div>
						</div>
						<div :class="$style.charCardFoot">
							<span :class="$style.heartDot" :style="{ color: ch.themeColor || 'var(--MI_THEME-accent)' }">♥</span>
							<span :class="$style.charName">{{ ch.name }}</span>
						</div>
					</MkA>
					<button v-if="isOwnArchive" type="button" class="_button" :class="$style.cardEditBtn" :title="i18n.ts.edit" @click.stop="emit('edit', ch)">
						<i class="ti ti-pencil"></i>
					</button>
				</div>
			</div>
			<div v-else :class="$style.emptyGroupText">—</div>
		</section>
	</div>

	<!-- 2-Axis Matrix Board (Notion-style Alignment x Arcana or Custom X x Y) -->
	<div v-else :class="$style.matrixScroller">
		<div v-if="matrixCols.length === 0 || matrixRows.length === 0" class="_panel" :class="$style.emptyNote">
			{{ i18n.ts._moonArchive.boardNoMatchingGroups }}
		</div>
		<div
			v-else
			:class="$style.matrixBoard"
			:style="{ '--col-count': matrixCols.length }"
		>
			<!-- Sticky Column Headers -->
			<div :class="$style.matrixHeaderRow">
				<div
					v-for="col in matrixCols"
					:key="col.key"
					:class="$style.matrixColHead"
				>
					<span :class="$style.colPill" :style="col.tint ? { '--pill-tint': col.tint } : undefined">
						{{ col.label }}
					</span>
					<span :class="$style.countBadge">{{ col.totalCount }}</span>
				</div>
			</div>

			<!-- Collapsible Swimlanes -->
			<div
				v-for="row in matrixRows"
				:key="row.key"
				:class="$style.swimlane"
			>
				<button
					type="button"
					class="_button"
					:class="$style.swimlaneHead"
					@click="toggleRowCollapsed(row.key)"
				>
					<i class="ti" :class="collapsedRows.has(row.key) ? 'ti-caret-right-filled' : 'ti-caret-down-filled'"></i>
					<span v-if="row.badge" :class="$style.groupSymbol">{{ row.badge }}</span>
					<span :class="$style.swimlaneTitle">{{ row.label }}</span>
					<span v-if="row.sub" :class="$style.groupSub">{{ row.sub }}</span>
					<span :class="$style.countBadge">{{ row.totalCount }}</span>
				</button>

				<div v-if="!collapsedRows.has(row.key)" :class="$style.swimlaneCells">
					<div
						v-for="col in matrixCols"
						:key="col.key"
						:class="$style.matrixCell"
						:style="col.tint ? { '--cell-tint': col.tint } : undefined"
					>
						<div
							v-for="ch in getMatrixCellChars(row.key, col.key)"
							:key="ch.id"
							:class="$style.charCard"
						>
							<MkA :to="`/moon/characters/${ch.id}`" :class="$style.charCardLink">
								<div :class="[$style.charThumbWrap, isIconThumb(ch) ? $style.charThumbIconMode : null]">
									<img v-if="thumbUrl(ch)" :src="thumbUrl(ch)!" :alt="ch.name" loading="lazy" :class="$style.charThumb"/>
									<div v-else :class="$style.charThumbPlaceholder" :style="ch.themeColor ? { background: `${ch.themeColor}44` } : undefined">
										<i class="ti ti-user"></i>
									</div>
								</div>
								<div :class="$style.charCardFoot">
									<span :class="$style.heartDot" :style="{ color: ch.themeColor || 'var(--MI_THEME-accent)' }">♥</span>
									<span :class="$style.charName">{{ ch.name }}</span>
								</div>
							</MkA>
							<button
								v-if="isOwnArchive"
								type="button"
								class="_button"
								:class="$style.cardEditBtn"
								:title="i18n.ts.edit"
								@click.stop="emit('edit', ch)"
							>
								<i class="ti ti-pencil"></i>
							</button>
						</div>

						<button
							v-if="isOwnArchive && canPresetCell(row, col)"
							type="button"
							class="_button"
							:class="$style.addCellBtn"
							@click="emit('createWithPreset', buildCellPreset(row, col))"
						>
							<i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.boardQuickAdd }}
						</button>
					</div>
				</div>
			</div>
		</div>
	</div>
</div>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import MkSelect from '@/components/MkSelect.vue';
import { useMkSelect } from '@/composables/use-mkselect.js';
import { i18n } from '@/i18n.js';
import {
	getCharacterIconUrl,
	getWesternZodiac,
	MOON_ALIGNMENTS,
	MOON_MAJOR_ARCANA,
	MOON_ZODIAC_SIGNS,
} from './types.js';
import type {
	MoonCharacterAlignment,
	MoonCharacterArcanaPosition,
	MoonCharacterGender,
	MoonCharacterStatus,
	MoonPackedCharacter,
} from './types.js';

type BoardPreset = 'align_arcana' | 'align_3x3' | 'arcana' | 'zodiac' | 'custom';
type AxisKey = 'alignment' | 'arcana' | 'zodiac' | 'system' | 'gender' | 'status';

type CharacterPresetPayload = {
	alignment?: MoonCharacterAlignment;
	arcana?: string;
	arcanaPosition?: MoonCharacterArcanaPosition;
	gender?: MoonCharacterGender;
	system?: string;
	status?: MoonCharacterStatus;
};

type AxisBucket = {
	key: string;
	label: string;
	badge?: string;
	sub?: string;
	tint?: string;
	preset?: CharacterPresetPayload | null;
	isUnassigned?: boolean;
};

const props = defineProps<{
	characters: MoonPackedCharacter[];
	isOwnArchive: boolean;
}>();

const emit = defineEmits<{
	(ev: 'edit', character: MoonPackedCharacter): void;
	(ev: 'createWithPreset', preset: CharacterPresetPayload): void;
}>();

const boardPreset = ref<BoardPreset>('align_arcana');
const splitArcanaPosition = ref(true);
const hideEmptyGroups = ref(true);
const showUnassigned = ref(true);
const preferIcon = ref(true);
const collapsedRows = ref<Set<string>>(new Set());

const presetButtons = computed(() => [
	{ id: 'align_arcana' as BoardPreset, icon: 'ti ti-layout-board-split', label: i18n.ts._moonArchive.boardPresetAlignArcana },
	{ id: 'align_3x3' as BoardPreset, icon: 'ti ti-grid-dots', label: i18n.ts._moonArchive.boardPresetAlign3x3 },
	{ id: 'arcana' as BoardPreset, icon: 'ti ti-cards', label: i18n.ts._moonArchive.boardPresetArcana },
	{ id: 'zodiac' as BoardPreset, icon: 'ti ti-zodiac-aries', label: i18n.ts._moonArchive.boardPresetZodiac },
	{ id: 'custom' as BoardPreset, icon: 'ti ti-adjustments-horizontal', label: i18n.ts._moonArchive.boardPresetCustom },
]);

const axisItems = computed(() => [
	{ label: i18n.ts._moonArchive.alignment, value: 'alignment' as AxisKey },
	{ label: i18n.ts._moonArchive.arcana, value: 'arcana' as AxisKey },
	{ label: i18n.ts._moonArchive.zodiac, value: 'zodiac' as AxisKey },
	{ label: i18n.ts._moonArchive.system, value: 'system' as AxisKey },
	{ label: i18n.ts._moonArchive.gender, value: 'gender' as AxisKey },
	{ label: i18n.ts._moonArchive.characterStatus, value: 'status' as AxisKey },
]);

const { model: customXAxis, def: axisSelectDef } = useMkSelect({
	items: axisItems,
	initialValue: 'alignment' as AxisKey,
});

const { model: customYAxis } = useMkSelect({
	items: axisItems,
	initialValue: 'zodiac' as AxisKey,
});

watch(customXAxis, (next, prev) => {
	if (next === customYAxis.value && prev && prev !== next) {
		customYAxis.value = prev;
	}
});

watch(customYAxis, (next, prev) => {
	if (next === customXAxis.value && prev && prev !== next) {
		customXAxis.value = prev;
	}
});

watch([boardPreset, customYAxis, splitArcanaPosition], () => {
	collapsedRows.value = new Set();
});

const activeXAxis = computed<AxisKey>(() => boardPreset.value === 'custom' ? customXAxis.value : 'alignment');
const activeYAxis = computed<AxisKey>(() => boardPreset.value === 'custom' ? customYAxis.value : 'arcana');

const is2AxisMatrix = computed(() => boardPreset.value === 'align_arcana' || boardPreset.value === 'custom');

const usesArcanaAxis = computed(() => {
	if (boardPreset.value === 'align_arcana' || boardPreset.value === 'arcana') return true;
	if (boardPreset.value === 'custom') {
		return customXAxis.value === 'arcana' || customYAxis.value === 'arcana';
	}
	return false;
});

function thumbUrl(ch: MoonPackedCharacter): string | null {
	return getCharacterIconUrl(ch, preferIcon.value);
}

function isIconThumb(ch: MoonPackedCharacter): boolean {
	return preferIcon.value && ch.iconFile != null;
}

function getAlignmentLabel(id: MoonCharacterAlignment): string {
	const found = MOON_ALIGNMENTS.find(a => a.id === id);
	return found ? i18n.ts._moonArchive[found.i18nKey] : '';
}

function getCharacterAxisKey(ch: MoonPackedCharacter, axis: AxisKey): string {
	switch (axis) {
		case 'alignment':
			return ch.alignment || '__none__';
		case 'arcana': {
			if (!ch.arcana) return '__none__';
			if (!splitArcanaPosition.value) return ch.arcana;
			const pos = ch.arcanaPosition === 'reversed' ? 'reversed' : 'upright';
			return `${ch.arcana}:${pos}`;
		}
		case 'zodiac': {
			const z = getWesternZodiac(ch.birthdayMonth, ch.birthdayDay);
			return z ? z.key : '__none__';
		}
		case 'system':
			return ch.system.trim() || '__none__';
		case 'gender':
			return ch.gender || '__none__';
		case 'status':
			return ch.status || 'alive';
	}
}

function buildAxisBuckets(axis: AxisKey): AxisBucket[] {
	const buckets: AxisBucket[] = [];
	switch (axis) {
		case 'alignment': {
			for (const al of MOON_ALIGNMENTS) {
				buckets.push({
					key: al.id,
					label: i18n.ts._moonArchive[al.i18nKey],
					tint: al.tint,
					preset: { alignment: al.id },
				});
			}
			break;
		}
		case 'arcana': {
			for (let idx = 0; idx < MOON_MAJOR_ARCANA.length; idx++) {
				const a = MOON_MAJOR_ARCANA[idx];
				const num = String(idx).padStart(3, '0');
				const shortName = a.label.replace(/^[0-9IVX]+\s+/, '').replace(/\s*\([^)]+\)$/, '');
				if (splitArcanaPosition.value) {
					buckets.push({
						key: `${a.id}:upright`,
						label: `${num}U. ${shortName}`,
						preset: { arcana: a.id, arcanaPosition: 'upright' },
					});
					buckets.push({
						key: `${a.id}:reversed`,
						label: `${num}R. ${shortName} (${i18n.ts._moonArchive.arcanaReversed})`,
						preset: { arcana: a.id, arcanaPosition: 'reversed' },
					});
				} else {
					buckets.push({
						key: a.id,
						label: a.label,
						preset: { arcana: a.id, arcanaPosition: 'upright' },
					});
				}
			}
			break;
		}
		case 'zodiac': {
			for (const z of MOON_ZODIAC_SIGNS) {
				buckets.push({
					key: z.key,
					label: i18n.ts._moonArchive[z.key],
					badge: z.symbol,
					sub: z.range,
					preset: null,
				});
			}
			break;
		}
		case 'system': {
			const systems = [...new Set(props.characters.map(c => c.system.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
			for (const s of systems) {
				buckets.push({
					key: s,
					label: s,
					preset: { system: s },
				});
			}
			break;
		}
		case 'gender': {
			const defs: { id: MoonCharacterGender; label: string }[] = [
				{ id: 'male', label: i18n.ts._moonArchive.genderMale },
				{ id: 'female', label: i18n.ts._moonArchive.genderFemale },
				{ id: 'androgynous', label: i18n.ts._moonArchive.genderAndrogynous },
				{ id: 'intersex', label: i18n.ts._moonArchive.genderIntersex },
				{ id: 'agender', label: i18n.ts._moonArchive.genderAgender },
				{ id: 'unknown', label: i18n.ts._moonArchive.genderUnknown },
				{ id: 'other', label: i18n.ts._moonArchive.genderOther },
			];
			for (const d of defs) {
				buckets.push({ key: d.id, label: d.label, preset: { gender: d.id } });
			}
			break;
		}
		case 'status': {
			const defs: { id: MoonCharacterStatus; label: string; tint: string }[] = [
				{ id: 'alive', label: i18n.ts._moonArchive.charStatusAlive, tint: '#2f855a' },
				{ id: 'lost', label: i18n.ts._moonArchive.charStatusLost, tint: '#c53030' },
				{ id: 'missing', label: i18n.ts._moonArchive.charStatusMissing, tint: '#b7791f' },
				{ id: 'retired', label: i18n.ts._moonArchive.charStatusRetired, tint: '#4a5568' },
				{ id: 'other', label: i18n.ts._moonArchive.charStatusOther, tint: '#6b46c1' },
			];
			for (const d of defs) {
				buckets.push({ key: d.id, label: d.label, tint: d.tint, preset: { status: d.id } });
			}
			break;
		}
	}

	if (axis !== 'status' && showUnassigned.value) {
		buckets.push({
			key: '__none__',
			label: i18n.ts._moonArchive.boardUnassigned,
			isUnassigned: true,
			preset: null,
		});
	}
	return buckets;
}

// --- 3x3 Alignment Matrix ---
const align3x3Rows = computed(() => {
	const byAlign = new Map<string, MoonPackedCharacter[]>();
	for (const ch of props.characters) {
		if (!ch.alignment) continue;
		const list = byAlign.get(ch.alignment) ?? [];
		list.push(ch);
		byAlign.set(ch.alignment, list);
	}
	const makeCell = (id: MoonCharacterAlignment) => {
		const meta = MOON_ALIGNMENTS.find(a => a.id === id)!;
		return {
			id,
			label: getAlignmentLabel(id),
			tint: meta.tint,
			chars: byAlign.get(id) ?? [],
		};
	};
	return [
		{
			key: 'good',
			label: i18n.ts._moonArchive.alignAxisGood,
			tint: '#3182ce',
			cells: [makeCell('lawful_good'), makeCell('neutral_good'), makeCell('chaotic_good')],
		},
		{
			key: 'neutral',
			label: i18n.ts._moonArchive.alignAxisNeutralRow,
			tint: '#7c3aed',
			cells: [makeCell('lawful_neutral'), makeCell('true_neutral'), makeCell('chaotic_neutral')],
		},
		{
			key: 'evil',
			label: i18n.ts._moonArchive.alignAxisEvil,
			tint: '#dc2626',
			cells: [makeCell('lawful_evil'), makeCell('neutral_evil'), makeCell('chaotic_evil')],
		},
	];
});

const unassignedAlignmentChars = computed(() => props.characters.filter(c => !c.alignment));

// --- 1-Axis Grouped View (Arcana / Zodiac) ---
const singleAxisGroups = computed(() => {
	const axis: AxisKey = boardPreset.value === 'zodiac' ? 'zodiac' : 'arcana';
	const buckets = buildAxisBuckets(axis);
	const map = new Map<string, MoonPackedCharacter[]>();
	for (const ch of props.characters) {
		const k = getCharacterAxisKey(ch, axis);
		const list = map.get(k) ?? [];
		list.push(ch);
		map.set(k, list);
	}
	return buckets
		.map(b => ({
			...b,
			chars: map.get(b.key) ?? [],
		}))
		.filter(g => {
			if (g.isUnassigned && g.chars.length === 0) return false;
			if (hideEmptyGroups.value && g.chars.length === 0) return false;
			return true;
		});
});

// --- 2-Axis Matrix View (Notion-style) ---
const visibleMatrixCharacters = computed(() => {
	if (showUnassigned.value) return props.characters;
	const xAxis = activeXAxis.value;
	const yAxis = activeYAxis.value;
	return props.characters.filter(ch => {
		const xk = getCharacterAxisKey(ch, xAxis);
		const yk = getCharacterAxisKey(ch, yAxis);
		return xk !== '__none__' && yk !== '__none__';
	});
});

const matrixCellMap = computed(() => {
	const map = new Map<string, MoonPackedCharacter[]>();
	const xAxis = activeXAxis.value;
	const yAxis = activeYAxis.value;
	for (const ch of visibleMatrixCharacters.value) {
		const xk = getCharacterAxisKey(ch, xAxis);
		const yk = getCharacterAxisKey(ch, yAxis);
		const cellKey = `${yk}||${xk}`;
		const list = map.get(cellKey) ?? [];
		list.push(ch);
		map.set(cellKey, list);
	}
	return map;
});

const matrixCols = computed(() => {
	const xAxis = activeXAxis.value;
	const buckets = buildAxisBuckets(xAxis);
	const counts = new Map<string, number>();
	for (const ch of visibleMatrixCharacters.value) {
		const k = getCharacterAxisKey(ch, xAxis);
		counts.set(k, (counts.get(k) ?? 0) + 1);
	}
	return buckets
		.map(b => ({ ...b, totalCount: counts.get(b.key) ?? 0 }))
		.filter(c => {
			// Always show all 9 canonical alignment columns on Align x Arcana board (just like Notion!)
			if (boardPreset.value === 'align_arcana' && !c.isUnassigned) return true;
			if (c.isUnassigned && c.totalCount === 0) return false;
			if (hideEmptyGroups.value && c.totalCount === 0) return false;
			return true;
		});
});

const matrixRows = computed(() => {
	const yAxis = activeYAxis.value;
	const buckets = buildAxisBuckets(yAxis);
	const counts = new Map<string, number>();
	for (const ch of visibleMatrixCharacters.value) {
		const k = getCharacterAxisKey(ch, yAxis);
		counts.set(k, (counts.get(k) ?? 0) + 1);
	}
	return buckets
		.map(b => ({ ...b, totalCount: counts.get(b.key) ?? 0 }))
		.filter(r => {
			if (r.isUnassigned && r.totalCount === 0) return false;
			if (hideEmptyGroups.value && r.totalCount === 0) return false;
			return true;
		});
});

function getMatrixCellChars(rowKey: string, colKey: string): MoonPackedCharacter[] {
	return matrixCellMap.value.get(`${rowKey}||${colKey}`) ?? [];
}

function canPresetCell(row: AxisBucket, col: AxisBucket): boolean {
	if (activeXAxis.value === activeYAxis.value && row.key !== col.key) return false;
	if (!row.isUnassigned && !row.preset) return false;
	if (!col.isUnassigned && !col.preset) return false;
	return Boolean(row.preset || col.preset);
}

function buildCellPreset(row: AxisBucket, col: AxisBucket): CharacterPresetPayload {
	return {
		...(row.preset ?? {}),
		...(col.preset ?? {}),
	};
}

function toggleRowCollapsed(key: string) {
	const next = new Set(collapsedRows.value);
	if (next.has(key)) next.delete(key);
	else next.add(key);
	collapsedRows.value = next;
}

function expandAllRows() {
	collapsedRows.value = new Set();
}

function collapseAllRows() {
	collapsedRows.value = new Set(matrixRows.value.map(r => r.key));
}
</script>

<style lang="scss" module>
.root {
	display: flex;
	flex-direction: column;
}

.toolbar {
	padding: 12px 14px;
	border-radius: 12px;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.presetRow {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.presetBtn {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 6px 12px;
	border-radius: 999px;
	font-size: 0.86em;
	font-weight: 600;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	opacity: 0.85;
	transition: opacity 0.15s, background 0.15s, color 0.15s;

	&:hover {
		opacity: 1;
	}
}

.presetBtnActive {
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	border-color: transparent;
	opacity: 1;
}

.customAxisRow {
	display: flex;
	align-items: flex-end;
	gap: 10px;
	flex-wrap: wrap;
}

.axisTimes {
	font-weight: 700;
	opacity: 0.65;
	padding-bottom: 10px;
}

.optionRow {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 12px;
	font-size: 0.84em;
}

.checkLabel {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	cursor: pointer;
	user-select: none;
}

.imgModeToggle {
	display: inline-flex;
	gap: 2px;
	padding: 2px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
}

.miniToggleBtn {
	padding: 3px 9px;
	border-radius: 6px;
	font-size: 0.9em;
	opacity: 0.72;
}

.miniToggleBtnActive {
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
	font-weight: 700;
	opacity: 1;
}

.collapseActions {
	margin-left: auto;
	display: inline-flex;
	gap: 10px;
}

.miniLinkBtn {
	font-size: 0.92em;
	color: var(--MI_THEME-accent);
	opacity: 0.9;

	&:hover {
		text-decoration: underline;
	}
}

.emptyNote {
	padding: 28px;
	border-radius: 12px;
	text-align: center;
	opacity: 0.75;
}

/* 2-Axis Matrix (Notion style) */
.matrixScroller {
	width: 100%;
	overflow-x: auto;
	padding-bottom: 8px;
}

.matrixBoard {
	display: flex;
	flex-direction: column;
	gap: 12px;
	min-width: calc(var(--col-count, 9) * 168px);
}

.matrixHeaderRow {
	display: grid;
	grid-template-columns: repeat(var(--col-count, 9), minmax(156px, 1fr));
	gap: 8px;
	position: sticky;
	top: 0;
	z-index: 3;
	padding: 6px 2px;
	background: var(--MI_THEME-bg);
}

.matrixColHead {
	display: flex;
	align-items: center;
	gap: 6px;
	padding: 4px 6px;
	min-width: 0;
}

.colPill {
	display: inline-block;
	padding: 2px 8px;
	border-radius: 6px;
	font-size: 0.8em;
	font-weight: 700;
	background: color-mix(in srgb, var(--pill-tint, var(--MI_THEME-accent)) 22%, var(--MI_THEME-panel));
	color: var(--MI_THEME-fg);
	border: 1px solid color-mix(in srgb, var(--pill-tint, var(--MI_THEME-accent)) 38%, transparent);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.countBadge {
	font-size: 0.78em;
	font-weight: 700;
	opacity: 0.65;
	font-variant-numeric: tabular-nums;
}

.swimlane {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.swimlaneHead {
	display: inline-flex;
	align-items: center;
	gap: 7px;
	align-self: flex-start;
	padding: 4px 8px;
	border-radius: 8px;
	font-size: 0.9em;
	font-weight: 700;
	color: var(--MI_THEME-fg);

	&:hover {
		background: var(--MI_THEME-panel);
	}
}

.swimlaneTitle {
	letter-spacing: 0.01em;
}

.swimlaneCells {
	display: grid;
	grid-template-columns: repeat(var(--col-count, 9), minmax(156px, 1fr));
	gap: 8px;
	align-items: stretch;
}

.matrixCell {
	padding: 8px;
	border-radius: 10px;
	background: color-mix(in srgb, var(--cell-tint, var(--MI_THEME-panel)) 8%, var(--MI_THEME-panel));
	border: 1px solid color-mix(in srgb, var(--cell-tint, var(--MI_THEME-divider)) 22%, var(--MI_THEME-divider));
	display: flex;
	flex-direction: column;
	gap: 8px;
	min-height: 76px;
}

/* 3x3 Alignment Matrix */
.align3x3Grid {
	display: grid;
	grid-template-columns: 76px repeat(3, minmax(0, 1fr));
	gap: 8px;
	align-items: stretch;

	@media (max-width: 780px) {
		grid-template-columns: 1fr;
	}
}

.align3x3Corner {
	@media (max-width: 780px) {
		display: none;
	}
}

.align3x3AxisHead {
	text-align: center;
	font-weight: 700;
	font-size: 0.88em;
	padding: 6px 8px;
	border-radius: 8px;
	background: var(--MI_THEME-panel);
	border: 1px solid var(--MI_THEME-divider);

	@media (max-width: 780px) {
		display: none;
	}
}

.align3x3RowHead {
	display: flex;
	align-items: center;
	justify-content: center;
	font-weight: 700;
	font-size: 0.88em;
	border-radius: 10px;
	padding: 8px;
	background: color-mix(in srgb, var(--cell-tint, var(--MI_THEME-accent)) 14%, var(--MI_THEME-panel));
	border: 1px solid color-mix(in srgb, var(--cell-tint, var(--MI_THEME-divider)) 30%, var(--MI_THEME-divider));
}

.align3x3Cell {
	padding: 10px;
	border-radius: 12px;
	background: color-mix(in srgb, var(--cell-tint, var(--MI_THEME-panel)) 8%, var(--MI_THEME-panel));
	border: 1px solid color-mix(in srgb, var(--cell-tint, var(--MI_THEME-divider)) 25%, var(--MI_THEME-divider));
	display: flex;
	flex-direction: column;
	gap: 8px;
	min-height: 150px;
}

.cellHead {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 6px;
}

.cellCards {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
	gap: 8px;
	flex: 1;
}

/* 1-Axis Group Grid (Arcana / Zodiac) */
.singleAxisGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
	gap: 12px;
}

.groupCard {
	padding: 12px;
	border-radius: 12px;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.groupCardHead {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	padding-bottom: 6px;
	border-bottom: 1px solid var(--MI_THEME-divider);
}

.groupHeadLeft {
	display: flex;
	align-items: center;
	gap: 6px;
	min-width: 0;
	flex-wrap: wrap;
}

.groupHeadRight {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	flex-shrink: 0;
}

.groupSymbol {
	font-size: 1.05em;
}

.groupTitle {
	font-weight: 700;
	font-size: 0.94em;
}

.groupSub {
	font-size: 0.78em;
	opacity: 0.65;
}

.groupCardGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
	gap: 8px;
}

.emptyGroupText {
	font-size: 0.84em;
	opacity: 0.45;
	text-align: center;
	padding: 12px 0;
}

/* Compact Character Card (Notion Board Card Style) */
.charCard {
	position: relative;
	border-radius: 9px;
	overflow: hidden;
	background: var(--MI_THEME-panel);
	border: 1px solid var(--MI_THEME-divider);
	transition: transform 0.12s, border-color 0.12s;

	&:hover {
		transform: translateY(-1px);
		border-color: var(--MI_THEME-accent);
	}

	&:hover .cardEditBtn {
		opacity: 1;
	}
}

.charCardLink {
	display: flex;
	flex-direction: column;
	color: inherit;
	text-decoration: none;
}

.charThumbWrap {
	width: 100%;
	aspect-ratio: 4 / 3;
	overflow: hidden;
	background: var(--MI_THEME-bg);
}

.charThumbIconMode {
	aspect-ratio: 1 / 1;
	background:
		repeating-conic-gradient(rgba(128, 128, 128, 0.08) 0% 25%, transparent 0% 50%)
		50% / 12px 12px;
}

.charThumb {
	width: 100%;
	height: 100%;
	object-fit: cover;
	object-position: center top;
	display: block;
}

.charThumbIconMode .charThumb {
	object-fit: contain;
	object-position: center center;
}

.charThumbPlaceholder {
	width: 100%;
	height: 100%;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 24px;
	opacity: 0.35;
}

.charCardFoot {
	display: flex;
	align-items: center;
	gap: 5px;
	padding: 6px 8px;
	font-size: 0.82em;
	font-weight: 700;
	line-height: 1.25;
}

.heartDot {
	font-size: 0.9em;
	flex-shrink: 0;
}

.charName {
	overflow: hidden;
	text-overflow: ellipsis;
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	word-break: break-word;
}

.cardEditBtn {
	position: absolute;
	top: 4px;
	right: 4px;
	width: 24px;
	height: 24px;
	border-radius: 6px;
	background: rgba(0, 0, 0, 0.58);
	color: #fff;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	font-size: 0.78em;
	opacity: 0;
	transition: opacity 0.12s;

	@media (hover: none) {
		opacity: 0.85;
	}
}

.addCellBtn {
	margin-top: auto;
	padding: 5px 8px;
	border-radius: 7px;
	font-size: 0.78em;
	opacity: 0.58;
	text-align: left;
	display: inline-flex;
	align-items: center;
	gap: 4px;
	transition: opacity 0.12s, background 0.12s;

	&:hover {
		opacity: 1;
		background: var(--MI_THEME-accentedBg);
	}
}

.inlineAddBtn {
	width: 24px;
	height: 24px;
	border-radius: 6px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	opacity: 0.7;

	&:hover {
		opacity: 1;
		background: var(--MI_THEME-accentedBg);
	}
}
</style>
