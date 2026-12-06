<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<Teleport to="body">
	<div
		v-if="open && currentImage"
		:class="$style.backdrop"
		role="dialog"
		aria-modal="true"
		@click.self="close"
	>
		<div :class="$style.topBar">
			<span :class="$style.counter">{{ currentIndex + 1 }} / {{ images.length }}</span>
			<div :class="$style.topActions">
				<a
					:href="currentImage.url"
					target="_blank"
					rel="noopener noreferrer"
					:class="$style.topBtn"
					:title="i18n.ts._moonArchive.openOriginalImage"
				>
					<i class="ti ti-external-link"></i>
				</a>
				<button type="button" class="_button" :class="$style.topBtn" :title="i18n.ts.close" @click="close">
					<i class="ti ti-x"></i>
				</button>
			</div>
		</div>

		<button
			v-if="images.length > 1"
			type="button"
			class="_button"
			:class="[$style.navBtn, $style.navPrev]"
			@click.stop="step(-1)"
		>
			<i class="ti ti-chevron-left"></i>
		</button>

		<div :class="$style.stage" @click.self="close">
			<img :src="currentImage.url" :alt="currentImage.name" :class="$style.mainImg"/>
		</div>

		<button
			v-if="images.length > 1"
			type="button"
			class="_button"
			:class="[$style.navBtn, $style.navNext]"
			@click.stop="step(1)"
		>
			<i class="ti ti-chevron-right"></i>
		</button>

		<div v-if="images.length > 1" :class="$style.thumbStrip">
			<button
				v-for="(img, idx) in images"
				:key="img.id"
				type="button"
				class="_button"
				:class="[$style.thumbBtn, idx === currentIndex ? $style.thumbBtnActive : null]"
				@click.stop="currentIndex = idx"
			>
				<img :src="img.thumbnailUrl ?? img.url" :alt="img.name" :class="$style.thumbImg"/>
			</button>
		</div>
	</div>
</Teleport>
</template>

<script lang="ts" setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { i18n } from '@/i18n.js';
import type { MoonPackedCoverFile } from './types.js';

const props = defineProps<{
	open: boolean;
	images: MoonPackedCoverFile[];
	initialIndex?: number;
}>();

const emit = defineEmits<{
	(ev: 'update:open', value: boolean): void;
}>();

const currentIndex = ref(0);

const currentImage = computed(() => props.images[currentIndex.value] ?? null);

watch(() => [props.open, props.initialIndex, props.images.length] as const, ([isOpen, initIdx]) => {
	if (isOpen) {
		const idx = initIdx ?? 0;
		currentIndex.value = Math.min(Math.max(idx, 0), Math.max(0, props.images.length - 1));
	}
});

function close() {
	emit('update:open', false);
}

function step(delta: number) {
	if (props.images.length <= 1) return;
	currentIndex.value = (currentIndex.value + delta + props.images.length) % props.images.length;
}

function onKeyDown(ev: KeyboardEvent) {
	if (!props.open) return;
	if (ev.key === 'Escape') {
		ev.preventDefault();
		close();
	} else if (ev.key === 'ArrowLeft') {
		ev.preventDefault();
		step(-1);
	} else if (ev.key === 'ArrowRight') {
		ev.preventDefault();
		step(1);
	}
}

watch(() => props.open, (isOpen) => {
	if (isOpen) {
		window.addEventListener('keydown', onKeyDown);
	} else {
		window.removeEventListener('keydown', onKeyDown);
	}
}, { immediate: true });

onBeforeUnmount(() => {
	window.removeEventListener('keydown', onKeyDown);
});
</script>

<style lang="scss" module>
.backdrop {
	position: fixed;
	inset: 0;
	z-index: 4000000;
	background: rgba(8, 10, 14, 0.9);
	backdrop-filter: blur(6px);
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: 56px 64px 82px;
	box-sizing: border-box;
}

.topBar {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	height: 52px;
	padding: 0 18px;
	display: flex;
	align-items: center;
	justify-content: space-between;
	color: #fff;
	z-index: 2;
}

.counter {
	font-size: 0.9em;
	font-weight: 700;
	padding: 4px 10px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.14);
}

.topActions {
	display: flex;
	align-items: center;
	gap: 8px;
}

.topBtn {
	width: 38px;
	height: 38px;
	border-radius: 999px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	color: #fff;
	background: rgba(255, 255, 255, 0.14);
	text-decoration: none;
	font-size: 1.15em;

	&:hover {
		background: rgba(255, 255, 255, 0.28);
	}
}

.stage {
	width: 100%;
	height: 100%;
	display: flex;
	align-items: center;
	justify-content: center;
}

.mainImg {
	max-width: 100%;
	max-height: 100%;
	object-fit: contain;
	border-radius: 8px;
	box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5);
	user-select: none;
}

.navBtn {
	position: fixed;
	top: 50%;
	transform: translateY(-50%);
	width: 46px;
	height: 46px;
	border-radius: 999px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	color: #fff;
	background: rgba(255, 255, 255, 0.16);
	font-size: 1.5em;
	z-index: 2;

	&:hover {
		background: rgba(255, 255, 255, 0.32);
	}
}

.navPrev {
	left: 14px;
}

.navNext {
	right: 14px;
}

.thumbStrip {
	position: fixed;
	bottom: 12px;
	left: 50%;
	transform: translateX(-50%);
	display: flex;
	gap: 8px;
	padding: 6px 10px;
	border-radius: 12px;
	background: rgba(0, 0, 0, 0.55);
	max-width: calc(100vw - 32px);
	overflow-x: auto;
	z-index: 2;
}

.thumbBtn {
	width: 52px;
	height: 52px;
	padding: 0;
	border-radius: 8px;
	overflow: hidden;
	border: 2px solid transparent;
	opacity: 0.65;
	flex-shrink: 0;
}

.thumbBtnActive {
	border-color: var(--MI_THEME-accent);
	opacity: 1;
}

.thumbImg {
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
}

@media (max-width: 640px) {
	.backdrop {
		padding: 52px 12px 76px;
	}
}
</style>
