<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<section v-if="cushions.length > 0 || props.isOwner" class="_panel" :class="$style.box">
	<div :class="$style.head">
		<div :class="$style.titleRow">
			<i class="ti ti-shield-lock"></i>
			<span>{{ i18n.ts._moonArchive.linkedCushionsTitle }}</span>
			<span :class="$style.countChip">
				{{ props.isOwner ? `${cushions.length} / ${MOON_MAX_CUSHIONS_PER_TARGET}` : `(${cushions.length})` }}
			</span>
		</div>
		<MkButton
			v-if="props.isOwner && cushions.length < MOON_MAX_CUSHIONS_PER_TARGET"
			inline
			primary
			@click="openCreate"
		>
			<i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addLinkedCushionBtn }}
		</MkButton>
		<span v-else-if="props.isOwner" :class="$style.limitBadge">
			{{ i18n.ts._moonArchive.cushionLimitReachedBadge }}
		</span>
	</div>

	<div v-if="loading" :class="$style.hint">{{ i18n.ts.loading }}</div>
	<div v-else-if="cushions.length === 0" :class="$style.hint">
		{{ i18n.ts._moonArchive.noLinkedCushionsHint }}
	</div>
	<div v-else :class="$style.list">
		<div v-for="c in cushions" :key="c.id" :class="$style.item">
			<MkA :to="`/moon/cushions/${c.id}`" :class="$style.itemMain">
				<div :class="$style.itemTop">
					<span
						:class="[
							$style.modeBadge,
							c.accessMode === 'password'
								? $style.modePassword
								: c.accessMode === 'private'
									? $style.modePrivate
									: $style.modePublic,
						]"
					>
						<i class="ti" :class="modeIcon(c.accessMode)"></i> {{ modeLabel(c.accessMode) }}
					</span>
					<span :class="$style.itemTitle">{{ c.title }}</span>
					<span v-if="c.mediaCount > 0" :class="$style.metaChip">
						<i class="ti ti-photo-video"></i> {{ c.mediaCount }}
					</span>
				</div>
				<div v-if="c.cautionText" :class="$style.itemSub">{{ c.cautionText }}</div>
			</MkA>
			<div :class="$style.itemActions">
				<MkButton v-if="c.accessMode !== 'private'" inline :title="i18n.ts._moonArchive.cushionShareNoteBtn" @click="shareCushion(c)">
					<i class="ti ti-pencil-plus"></i>
				</MkButton>
				<MkButton v-if="props.isOwner" inline :title="i18n.ts.edit" @click="openEdit(c)">
					<i class="ti ti-pencil"></i>
				</MkButton>
			</div>
		</div>
	</div>
</section>
</template>

<script lang="ts" setup>
import { onMounted, ref, watch } from 'vue';
import MkButton from '@/components/MkButton.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { i18n } from '@/i18n.js';
import { buildCushionNoteShareText, MOON_MAX_CUSHIONS_PER_TARGET } from './types.js';
import type {
	MoonCushionAccessMode,
	MoonPackedCushionDetail,
	MoonPackedCushionSummary,
} from './types.js';

const props = defineProps<{
	targetType: 'session' | 'character';
	targetId: string;
	isOwner: boolean;
}>();

const loading = ref(false);
const cushions = ref<MoonPackedCushionSummary[]>([]);

function modeLabel(mode: MoonCushionAccessMode): string {
	switch (mode) {
		case 'password': return i18n.ts._moonArchive.cushionAccessPassword;
		case 'private': return i18n.ts._moonArchive.cushionAccessPrivate;
		default: return i18n.ts._moonArchive.cushionAccessPublic;
	}
}

function modeIcon(mode: MoonCushionAccessMode): string {
	switch (mode) {
		case 'password': return 'ti-lock';
		case 'private': return 'ti-eye-off';
		default: return 'ti-shield-check';
	}
}

async function fetchLinked() {
	if (!props.targetId) return;
	loading.value = true;
	try {
		cushions.value = await (misskeyApi as any)('moon/archive/cushions/list', {
			targetType: props.targetType,
			targetId: props.targetId,
			limit: MOON_MAX_CUSHIONS_PER_TARGET,
		}) as MoonPackedCushionSummary[];
	} catch {
		cushions.value = [];
	} finally {
		loading.value = false;
	}
}

async function openCreate() {
	const { dispose } = await os.popupAsyncWithDialog(import('./cushion-editor-dialog.vue').then(x => x.default), {
		cushion: null,
		initialSessionIds: props.targetType === 'session' ? [props.targetId] : [],
		initialCharacterIds: props.targetType === 'character' ? [props.targetId] : [],
	}, {
		saved: () => {
			fetchLinked();
		},
		closed: () => dispose(),
	});
}

async function openEdit(summary: MoonPackedCushionSummary) {
	try {
		const detail = await (misskeyApi as any)('moon/archive/cushions/show', { id: summary.id }) as MoonPackedCushionDetail;
		const { dispose } = await os.popupAsyncWithDialog(import('./cushion-editor-dialog.vue').then(x => x.default), {
			cushion: detail,
		}, {
			saved: () => {
				fetchLinked();
			},
			closed: () => dispose(),
		});
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function shareCushion(c: MoonPackedCushionSummary) {
	await os.post({
		initialText: buildCushionNoteShareText(c, window.location.origin, i18n.ts._moonArchive.cushionPasswordHintLabel),
	});
}

watch(() => props.targetId, () => {
	fetchLinked();
});

onMounted(() => {
	fetchLinked();
});
</script>

<style lang="scss" module>
.box {
	padding: var(--MI-margin);
	display: flex;
	flex-direction: column;
	gap: var(--MI-marginHalf);
}

.head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 8px;
}

.titleRow {
	display: flex;
	align-items: center;
	gap: 7px;
	font-weight: 700;
	font-size: 0.96em;
}

.countChip {
	font-size: 0.8em;
	opacity: 0.7;
	font-variant-numeric: tabular-nums;
}

.limitBadge {
	font-size: 0.78em;
	opacity: 0.72;
	padding: 3px 8px;
	border-radius: 6px;
	background: var(--MI_THEME-bg);
}

.hint {
	font-size: 0.84em;
	opacity: 0.72;
}

.list {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	padding: 10px 12px;
	border-radius: calc(var(--MI-radius) / 2);
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
}

.itemMain {
	flex: 1;
	min-width: 0;
	color: inherit;
	text-decoration: none;

	&:hover .itemTitle {
		color: var(--MI_THEME-accent);
	}
}

.itemTop {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 6px;
}

.modeBadge {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 2px 7px;
	border-radius: 999px;
	font-size: 0.74em;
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
	background: var(--MI_THEME-panel);
	color: var(--MI_THEME-fg);
	border: 1px solid var(--MI_THEME-divider);
	opacity: 0.85;
}

.itemTitle {
	font-weight: 700;
	font-size: 0.94em;
}

.metaChip {
	font-size: 0.76em;
	opacity: 0.7;
}

.itemSub {
	margin-top: 3px;
	font-size: 0.8em;
	opacity: 0.74;
}

.itemActions {
	display: inline-flex;
	gap: 4px;
	flex-shrink: 0;
}
</style>
