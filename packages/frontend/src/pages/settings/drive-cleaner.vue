<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div class="_gaps">
	<!-- Large image/video High-compression tool & delete old storage objects -->
	<div class="_panel" :class="$style.compressPanel">
		<div :class="$style.compressHeader">
			<div>
				<div :class="$style.compressTitle">
					<i class="ti ti-leaf"></i> {{ i18n.ts._moonArchive.driveCleanerCompressTitle }}
				</div>
				<div :class="$style.compressDesc">
					{{ i18n.ts._moonArchive.driveCleanerCompressDesc }}
				</div>
			</div>
			<div :class="$style.compressActions">
				<MkButton inline :disabled="loadingLarge || bulkRunning" @click="fetchLargeImages()">
					<i class="ti ti-refresh"></i> {{ i18n.ts.reload }}
				</MkButton>
				<MkButton
					v-if="!bulkRunning"
					inline
					primary
					:disabled="loadingLarge || largeTotalCount === 0"
					@click="startBulkCompress()"
				>
					<i class="ti ti-arrows-minimize"></i> {{ i18n.ts._moonArchive.driveCleanerCompressAll }}
				</MkButton>
				<MkButton v-else inline danger @click="cancelBulkCompress()">
					<i class="ti ti-player-stop"></i> {{ i18n.ts.abort }}
				</MkButton>
			</div>
		</div>

		<div :class="$style.filterRow">
			<MkSelect v-model="mediaTypeSelect" :items="mediaTypeSelectDef" :disabled="bulkRunning" style="min-width: 220px;">
				<template #label>{{ i18n.ts._moonArchive.driveCleanerMediaFilter }}</template>
			</MkSelect>
		</div>

		<div :class="$style.compressSummary">
			<span v-if="loadingLarge">{{ i18n.ts.loading }}</span>
			<template v-else-if="largeTotalCount > 0">
				<strong>
					{{ i18n.tsx._moonArchive.driveCleanerLargeSummary({
						count: largeTotalCount,
						images: largeImageCount,
						videos: largeVideoCount,
						size: bytes(largeTotalSize),
					}) }}
				</strong>
			</template>
			<span v-else>{{ i18n.ts._moonArchive.driveCleanerNoLargeImages }}</span>
		</div>

		<div v-if="bulkRunning || bulkProcessed > 0" :class="$style.bulkStatus">
			<div :class="$style.bulkStatusRow">
				<span>
					{{ i18n.tsx._moonArchive.driveCleanerBulkProgress({ done: bulkProcessed, total: bulkTargetTotal, saved: bytes(bulkSavedBytes) }) }}
				</span>
				<span v-if="bulkCurrentName" :class="$style.bulkCurrentName">{{ bulkCurrentName }}</span>
			</div>
			<div v-if="bulkTargetTotal > 0" :class="$style.meter">
				<div :class="$style.meterValue" :style="{ width: `${Math.min(100, Math.round((bulkProcessed / bulkTargetTotal) * 100))}%`, background: 'var(--MI_THEME-accent)' }"></div>
			</div>
			<div v-if="!bulkRunning && bulkSkipped > 0" :class="$style.bulkNote">
				{{ i18n.tsx._moonArchive.driveCleanerBulkSkipped({ count: bulkSkipped }) }}
			</div>
		</div>

		<div v-if="largeFiles.length > 0" :class="$style.largeList">
			<div v-for="file in largeFiles" :key="file.id" :class="$style.largeRow">
				<MkDriveFileThumbnail :class="$style.largeThumb" :file="file" fit="contain"/>
				<div :class="$style.largeBody">
					<div :class="$style.largeNameRow">
						<span :class="file.type.startsWith('video/') ? $style.videoBadge : $style.imageBadge">
							<i :class="file.type.startsWith('video/') ? 'ti ti-movie' : 'ti ti-photo'"></i>
							{{ file.type.startsWith('video/') ? i18n.ts.video : i18n.ts.image }}
						</span>
						<span :class="$style.largeName">{{ file.name }}</span>
					</div>
					<div :class="$style.largeMeta">
						<span>{{ file.type }}</span>
						<strong>{{ bytes(file.size) }}</strong>
					</div>
				</div>
				<div :class="$style.largeRowBtns">
					<MkButton
						inline
						primary
						:disabled="bulkRunning || compressingFileId === file.id"
						@click="compressSingleFile(file)"
					>
						<i class="ti ti-arrows-minimize"></i>
						{{ compressingFileId === file.id ? i18n.ts.loading : i18n.ts._moonArchive.driveCleanerCompressOne }}
					</MkButton>
					<MkButton
						inline
						danger
						:disabled="bulkRunning || compressingFileId === file.id"
						@click="deleteSingleFile(file)"
					>
						<i class="ti ti-trash"></i>
					</MkButton>
				</div>
			</div>
		</div>
	</div>

	<MkSelect v-model="sortModeSelect" :items="sortModeSelectDef">
		<template #label>{{ i18n.ts.sort }}</template>
	</MkSelect>
	<div v-if="!fetching">
		<MkPagination v-slot="{items}" :paginator="paginator">
			<div class="_gaps">
				<div
					v-for="file in items" :key="file.id"
					class="_button"
					@click="$event => onClick($event, file)"
					@contextmenu.stop="$event => onContextMenu($event, file)"
				>
					<div :class="$style.file">
						<div v-if="file.isSensitive" class="sensitive-label">{{ i18n.ts.sensitive }}</div>
						<MkDriveFileThumbnail :class="$style.fileThumbnail" :file="file" fit="contain"/>
						<div :class="$style.fileBody">
							<div style="margin-bottom: 4px;">
								{{ file.name }}
							</div>
							<div>
								<span style="margin-right: 1em;">{{ file.type }}</span>
								<span>{{ bytes(file.size) }}</span>
							</div>
							<div>
								<span>{{ i18n.ts.registeredDate }}: <MkTime :time="file.createdAt" mode="detail"/></span>
							</div>
							<div v-if="sortModeSelect === 'sizeDesc'">
								<div :class="$style.meter"><div :class="$style.meterValue" :style="genUsageBar(file.size)"></div></div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</MkPagination>
	</div>
	<div v-else>
		<MkLoading/>
	</div>
</div>
</template>

<script setup lang="ts">
import * as Misskey from 'misskey-js';
import { computed, markRaw, ref, watch } from 'vue';
import tinycolor from 'tinycolor2';
import type { StyleValue } from 'vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import MkPagination from '@/components/MkPagination.vue';
import MkDriveFileThumbnail from '@/components/MkDriveFileThumbnail.vue';
import MkButton from '@/components/MkButton.vue';
import { i18n } from '@/i18n.js';
import bytes from '@/filters/bytes.js';
import { definePage } from '@/page.js';
import MkSelect from '@/components/MkSelect.vue';
import { useMkSelect } from '@/composables/use-mkselect.js';
import { useGlobalEvent } from '@/events.js';
import { getDriveFileMenu } from '@/utility/get-drive-file-menu.js';
import { Paginator } from '@/utility/paginator.js';

type MediaFilterType = 'all' | 'image' | 'video';

type LargeImagesResponse = {
	mediaType: MediaFilterType;
	minImageBytes: number;
	minVideoBytes: number;
	totalCount: number;
	totalSize: number;
	imageCount: number;
	videoCount: number;
	files: Misskey.entities.DriveFile[];
};

type CompressFileResponse = {
	skipped: boolean;
	reason?: string;
	oldSize: number;
	newSize: number;
	savedBytes: number;
	deletedOldObjectCount: number;
	file: Misskey.entities.DriveFile;
};

const sortMode = ref<Misskey.entities.DriveFilesRequest['sort']>('+size');
const paginator = markRaw(new Paginator('drive/files', {
	limit: 10,
	computedParams: computed(() => ({ sort: sortMode.value })),
}));

const capacity = ref<number>(0);
const usage = ref<number>(0);
const fetching = ref(true);

const loadingLarge = ref(true);
const largeFiles = ref<Misskey.entities.DriveFile[]>([]);
const largeTotalCount = ref(0);
const largeImageCount = ref(0);
const largeVideoCount = ref(0);
const largeTotalSize = ref(0);
const compressingFileId = ref<string | null>(null);
const bulkRunning = ref(false);
const bulkCancelRequested = ref(false);
const bulkProcessed = ref(0);
const bulkTargetTotal = ref(0);
const bulkSavedBytes = ref(0);
const bulkSkipped = ref(0);
const bulkCurrentName = ref('');

const {
	model: mediaTypeSelect,
	def: mediaTypeSelectDef,
} = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.driveCleanerMediaAll, value: 'all' as MediaFilterType },
		{ label: i18n.ts._moonArchive.driveCleanerMediaImageOnly, value: 'image' as MediaFilterType },
		{ label: i18n.ts._moonArchive.driveCleanerMediaVideoOnly, value: 'video' as MediaFilterType },
	],
	initialValue: 'all' as MediaFilterType,
});

const {
	model: sortModeSelect,
	def: sortModeSelectDef,
} = useMkSelect({
	items: [
		{ label: i18n.ts._drivecleaner.orderBySizeDesc, value: 'sizeDesc' },
		{ label: i18n.ts._drivecleaner.orderByCreatedAtAsc, value: 'createdAtAsc' },
	],
	initialValue: 'sizeDesc',
});

fetchDriveInfo();
fetchLargeImages();

watch(mediaTypeSelect, () => {
	fetchLargeImages();
});

watch(sortModeSelect, () => {
	switch (sortModeSelect.value) {
		case 'sizeDesc':
			sortMode.value = '+size';
			fetchDriveInfo();
			break;

		case 'createdAtAsc':
			sortMode.value = '-createdAt';
			fetchDriveInfo();
			break;
	}
});

function fetchDriveInfo(): void {
	fetching.value = true;
	misskeyApi('drive').then(info => {
		capacity.value = info.capacity;
		usage.value = info.usage;
		fetching.value = false;
	});
}

async function fetchLargeImages(): Promise<void> {
	loadingLarge.value = true;
	try {
		const res = await (misskeyApi as any)('moon/drive/large-images', {
			mediaType: mediaTypeSelect.value,
			limit: 50,
		}) as LargeImagesResponse;
		largeFiles.value = res.files;
		largeTotalCount.value = res.totalCount;
		largeImageCount.value = res.imageCount;
		largeVideoCount.value = res.videoCount;
		largeTotalSize.value = res.totalSize;
	} catch (err) {
		console.error('Failed to fetch compressible media', err);
	} finally {
		loadingLarge.value = false;
	}
}

async function compressSingleFile(file: Misskey.entities.DriveFile): Promise<void> {
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.tsx._moonArchive.driveCleanerCompressOneConfirm({ name: file.name, size: bytes(file.size) }),
	});
	if (canceled) return;

	compressingFileId.value = file.id;
	try {
		const res = await (misskeyApi as any)('moon/drive/compress-file', {
			fileId: file.id,
		}) as CompressFileResponse;

		if (res.skipped) {
			await os.alert({
				type: 'info',
				text: i18n.ts._moonArchive.driveCleanerCompressSkipped,
			});
		} else {
			await os.alert({
				type: 'success',
				text: i18n.tsx._moonArchive.driveCleanerCompressOneDone({
					oldSize: bytes(res.oldSize),
					newSize: bytes(res.newSize),
					saved: bytes(res.savedBytes),
				}),
			});
		}

		await fetchLargeImages();
		fetchDriveInfo();
		paginator.reload();
	} catch (err: any) {
		await os.alert({
			type: 'error',
			text: err?.message ?? String(err),
		});
	} finally {
		compressingFileId.value = null;
	}
}

async function deleteSingleFile(file: Misskey.entities.DriveFile): Promise<void> {
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.tsx.removeAreYouSure({ x: file.name }),
	});
	if (canceled) return;

	try {
		await misskeyApi('drive/files/delete', { fileId: file.id });
		await fetchLargeImages();
		paginator.removeItem(file.id);
		fetchDriveInfo();
		os.success();
	} catch (err: any) {
		await os.alert({
			type: 'error',
			text: err?.message ?? String(err),
		});
	}
}

async function startBulkCompress(): Promise<void> {
	if (largeTotalCount.value === 0) return;

	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.tsx._moonArchive.driveCleanerCompressAllConfirm({
			count: largeTotalCount.value,
			size: bytes(largeTotalSize.value),
		}),
	});
	if (canceled) return;

	bulkRunning.value = true;
	bulkCancelRequested.value = false;
	bulkProcessed.value = 0;
	bulkTargetTotal.value = largeTotalCount.value;
	bulkSavedBytes.value = 0;
	bulkSkipped.value = 0;
	bulkCurrentName.value = '';

	const attemptedIds = new Set<string>();

	try {
		while (!bulkCancelRequested.value) {
			const res = await (misskeyApi as any)('moon/drive/large-images', {
				mediaType: mediaTypeSelect.value,
				limit: 50,
			}) as LargeImagesResponse;

			const nextBatch = res.files.filter(f => !attemptedIds.has(f.id));
			if (nextBatch.length === 0) break;

			for (const file of nextBatch) {
				if (bulkCancelRequested.value) break;
				attemptedIds.add(file.id);
				bulkCurrentName.value = file.name;
				try {
					const compressed = await (misskeyApi as any)('moon/drive/compress-file', {
						fileId: file.id,
					}) as CompressFileResponse;
					if (compressed.skipped) {
						bulkSkipped.value += 1;
					} else {
						bulkSavedBytes.value += compressed.savedBytes;
					}
				} catch (err) {
					console.error(`Failed to compress ${file.id}`, err);
					bulkSkipped.value += 1;
				}
				bulkProcessed.value += 1;
			}
		}
	} finally {
		bulkRunning.value = false;
		bulkCurrentName.value = '';
		await fetchLargeImages();
		fetchDriveInfo();
		paginator.reload();
	}

	await os.alert({
		type: 'success',
		text: i18n.tsx._moonArchive.driveCleanerBulkDone({
			done: bulkProcessed.value,
			saved: bytes(bulkSavedBytes.value),
		}),
	});
}

function cancelBulkCompress(): void {
	bulkCancelRequested.value = true;
}

function genUsageBar(fsize: number): StyleValue {
	return {
		width: `${fsize / usage.value * 100}%`,
		background: tinycolor({ h: 180 - (fsize / usage.value * 180), s: 0.7, l: 0.5 }).toHslString(),
	};
}

function onClick(ev: PointerEvent, file: Misskey.entities.DriveFile) {
	os.popupMenu(getDriveFileMenu(file), (ev.currentTarget ?? ev.target ?? undefined) as HTMLElement | undefined);
}

function onContextMenu(ev: PointerEvent, file: Misskey.entities.DriveFile): void {
	os.contextMenu(getDriveFileMenu(file), ev);
}

useGlobalEvent('driveFilesDeleted', (files) => {
	const deletedIds = new Set(files.map(f => f.id));
	for (const f of files) {
		paginator.removeItem(f.id);
	}
	if (largeFiles.value.some(f => deletedIds.has(f.id))) {
		fetchLargeImages();
	}
});

definePage(() => ({
	title: i18n.ts.drivecleaner,
	icon: 'ti ti-trash',
}));
</script>

<style lang="scss" module>
.compressPanel {
	padding: 16px;
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.compressHeader {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 12px;
	flex-wrap: wrap;
}

.compressTitle {
	font-weight: 700;
	font-size: 1.02em;
	margin-bottom: 4px;
}

.compressDesc {
	font-size: 0.85em;
	opacity: 0.82;
	line-height: 1.5;
}

.compressActions {
	display: flex;
	gap: 8px;
	flex-wrap: wrap;
}

.filterRow {
	display: flex;
	gap: 10px;
	flex-wrap: wrap;
	align-items: flex-end;
}

.compressSummary {
	font-size: 0.92em;
}

.bulkStatus {
	padding: 10px 12px;
	border-radius: 10px;
	background: var(--MI_THEME-accentedBg);
	display: flex;
	flex-direction: column;
	gap: 6px;
	font-size: 0.88em;
}

.bulkStatusRow {
	display: flex;
	justify-content: space-between;
	gap: 8px;
	flex-wrap: wrap;
}

.bulkCurrentName {
	opacity: 0.78;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	max-width: 240px;
}

.bulkNote {
	font-size: 0.84em;
	opacity: 0.8;
}

.largeList {
	display: flex;
	flex-direction: column;
	gap: 8px;
	max-height: 360px;
	overflow-y: auto;
	padding-right: 4px;
}

.largeRow {
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 8px;
	border-radius: 10px;
	background: var(--MI_THEME-bg);
}

.largeThumb {
	width: 56px;
	height: 56px;
	flex-shrink: 0;
}

.largeBody {
	flex: 1;
	min-width: 0;
}

.largeNameRow {
	display: flex;
	align-items: center;
	gap: 6px;
	min-width: 0;
}

.imageBadge,
.videoBadge {
	display: inline-flex;
	align-items: center;
	gap: 3px;
	font-size: 0.74em;
	font-weight: 700;
	padding: 1px 6px;
	border-radius: 999px;
	flex-shrink: 0;
}

.imageBadge {
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
}

.videoBadge {
	background: rgba(235, 130, 50, 0.16);
	color: #d97706;
}

.largeName {
	font-size: 0.9em;
	font-weight: 600;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.largeMeta {
	display: flex;
	gap: 10px;
	font-size: 0.82em;
	opacity: 0.8;
	margin-top: 2px;
}

.largeRowBtns {
	display: flex;
	gap: 6px;
	flex-shrink: 0;
}

.file {
	display: flex;
	width: 100%;
	box-sizing: border-box;
	text-align: left;
	align-items: center;

	&:hover {
		color: var(--MI_THEME-accent);
	}
}

.fileThumbnail {
	width: 100px;
	height: 100px;
}

.fileBody {
	margin-left: 0.3em;
	padding: 8px;
	flex: 1;
}

.meter {
	margin-top: 8px;
	height: 12px;
	background: rgba(0, 0, 0, 0.1);
	overflow: clip;
	border-radius: 999px;
}

.meterValue {
	height: 100%;
	transition: width 0.2s ease;
}
</style>
