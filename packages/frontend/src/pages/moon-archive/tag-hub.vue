<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader>
	<MoonThemeScope :ownerId="isOwnArchive ? $i?.id : undefined" :username="props.username" :isOwner="isOwnArchive">
	<div class="_spacer" style="--MI_SPACER-w: 1120px;">
		<div class="_gaps_m">
			<MoonArchiveNav active="tags" :username="props.username"/>
			<MoonGuideBanner v-if="isOwnArchive" page="tags"/>
			<div :class="$style.hint">{{ i18n.ts._moonArchive.tagHubHint }}</div>

			<div v-if="tags.length === 0" class="_panel" :class="$style.empty">
				{{ i18n.ts._moonArchive.tagHubEmpty }}
			</div>

			<template v-else>
				<div :class="$style.tagBar">
					<button
						v-for="t in tags"
						:key="t.id"
						type="button"
						class="_button"
						:class="[$style.tagChip, selectedTagId === t.id ? $style.tagChipActive : null]"
						@click="selectTag(t.id)"
					>
						#{{ t.name }}
					</button>
				</div>

				<div v-if="loading" :class="$style.empty">{{ i18n.ts.loading }}</div>

				<div v-else-if="hub && hub.characters.length === 0 && hub.sessions.length === 0" class="_panel" :class="$style.empty">
					{{ i18n.ts._moonArchive.tagHubEmpty }}
				</div>

				<template v-else-if="hub">
					<section v-if="hub.characters.length > 0" class="_gaps_s">
						<h3 :class="$style.sectionHeading">
							<i class="ti ti-users"></i> {{ i18n.ts._moonArchive.charactersTitle }} ({{ hub.characters.length }})
						</h3>
						<div :class="$style.cardGrid">
							<MkA
								v-for="ch in hub.characters"
								:key="ch.id"
								:to="`/moon/characters/${ch.id}`"
								class="_panel"
								:class="$style.miniCard"
								:style="ch.themeColor ? { borderTop: `3px solid ${ch.themeColor}` } : undefined"
							>
								<div :class="$style.miniCharRow">
									<img v-if="getCharacterIconUrl(ch)" :src="getCharacterIconUrl(ch)!" :alt="ch.name" loading="lazy" :class="$style.miniAvatar"/>
									<div v-else :class="$style.miniAvatarFallback" :style="{ background: ch.themeColor || 'var(--MI_THEME-accent)' }">
										<i class="ti ti-user"></i>
									</div>
									<div :class="$style.miniCardInfo">
										<div :class="$style.miniTitle">{{ ch.name }}</div>
										<div :class="$style.miniSub">{{ [ch.system, ch.summary].filter(Boolean).join(' / ') }}</div>
									</div>
								</div>
							</MkA>
						</div>
					</section>

					<section v-if="hub.sessions.length > 0" class="_gaps_s">
						<h3 :class="$style.sectionHeading">
							<i class="ti ti-notebook"></i> {{ i18n.ts._moonArchive.sessionsTab }} ({{ hub.sessions.length }})
						</h3>
						<div :class="$style.cardGrid">
							<MkA
								v-for="s in hub.sessions"
								:key="s.id"
								:to="`/moon/sessions/${s.id}`"
								class="_panel"
								:class="$style.sessionCard"
							>
								<div :class="$style.sessionCover">
									<img v-if="s.coverFile" :src="s.coverFile.thumbnailUrl ?? s.coverFile.url" :alt="s.scenarioTitle" loading="lazy" :class="$style.sessionCoverImg"/>
									<div v-else :class="$style.sessionCoverPlaceholder"><i class="ti ti-notebook"></i></div>
								</div>
								<div :class="$style.sessionBody">
									<div :class="$style.miniTitle">{{ s.scenarioTitle }}</div>
									<div :class="$style.miniSub">{{ formatMoonSessionDateRange(s) }}</div>
									<div :class="$style.badges">
										<span v-if="s.system" :class="$style.badgeSystem">{{ s.system }}</span>
										<span v-if="s.outcome" :class="$style.badgeOutcome">{{ s.outcome }}</span>
									</div>
								</div>
							</MkA>
						</div>
					</section>
				</template>
			</template>
		</div>
	</div>
	</MoonThemeScope>
</PageWithHeader>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue';
import { misskeyApi } from '@/utility/misskey-api.js';
import { $i } from '@/i.js';
import { i18n } from '@/i18n.js';
import { definePage } from '@/page.js';
import MoonArchiveNav from './MoonArchiveNav.vue';
import MoonGuideBanner from './MoonGuideBanner.vue';
import MoonThemeScope from './MoonThemeScope.vue';
import { formatMoonSessionDateRange, getCharacterIconUrl } from './types.js';
import type { MoonPackedTag, MoonTagHubResult } from './types.js';

const props = defineProps<{
	username?: string;
}>();

const isOwnArchive = computed(() => $i != null && (!props.username || props.username.toLowerCase() === $i.username.toLowerCase()));

const tags = ref<MoonPackedTag[]>([]);
const selectedTagId = ref<string>('');
const loading = ref(false);
const hub = ref<MoonTagHubResult | null>(null);

async function selectTag(tagId: string) {
	selectedTagId.value = tagId;
	if (!tagId) {
		hub.value = null;
		return;
	}
	loading.value = true;
	try {
		const params: Record<string, any> = { tagId };
		if (props.username) params.username = props.username;
		hub.value = await (misskeyApi as any)('moon/archive/tags/hub', params) as MoonTagHubResult;
	} finally {
		loading.value = false;
	}
}

async function loadTags() {
	const target = props.username ? { username: props.username } : {};
	try {
		tags.value = await (misskeyApi as any)('moon/archive/tags/list', target) as MoonPackedTag[];
	} catch {
		tags.value = [];
	}
	const urlTag = new URLSearchParams(window.location.search).get('tag');
	const initial = (urlTag && tags.value.some(t => t.id === urlTag))
		? urlTag
		: (tags.value[0]?.id ?? '');
	if (initial) {
		await selectTag(initial);
	} else {
		selectedTagId.value = '';
		hub.value = null;
	}
}

watch(() => props.username, () => {
	loadTags();
});

onMounted(async () => {
	await loadTags();
});

definePage(() => ({
	title: props.username ? `@${props.username} - ${i18n.ts._moonArchive.tagHubTitle}` : i18n.ts._moonArchive.tagHubTitle,
	icon: 'ti ti-hash',
}));
</script>

<style lang="scss" module>
.topBar {
	display: flex;
	justify-content: space-between;
	align-items: center;
	flex-wrap: wrap;
	gap: 10px;
}

.hint {
	font-size: 0.9em;
	opacity: 0.8;
}

.navLinks {
	display: flex;
	gap: 8px;
	flex-wrap: wrap;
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

.tagBar {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.tagChip {
	padding: 5px 12px;
	border-radius: 999px;
	border: 1px solid var(--MI_THEME-divider);
	font-size: 0.88em;
	font-weight: 600;
}

.tagChipActive {
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	border-color: var(--MI_THEME-accent);
}

.empty {
	padding: 32px;
	text-align: center;
	opacity: 0.75;
	border-radius: 12px;
}

.sectionHeading {
	margin: 0;
	font-size: 1.05em;
}

.cardGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
	gap: 12px;
}

.miniCard {
	padding: 12px;
	border-radius: 12px;
	color: inherit;
	text-decoration: none;
	display: block;

	&:hover {
		transform: translateY(-1px);
	}
}

.miniCharRow {
	display: flex;
	align-items: center;
	gap: 10px;
}

.miniAvatar, .miniAvatarFallback {
	width: 48px;
	height: 48px;
	border-radius: 10px;
	object-fit: cover;
	flex-shrink: 0;
	display: flex;
	align-items: center;
	justify-content: center;
	color: #fff;
}

.miniCardInfo {
	min-width: 0;
	flex: 1;
}

.miniTitle {
	font-weight: 700;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.miniSub {
	font-size: 0.8em;
	opacity: 0.75;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.sessionCard {
	border-radius: 12px;
	overflow: hidden;
	color: inherit;
	text-decoration: none;
	display: flex;
	flex-direction: column;
}

.sessionCover {
	aspect-ratio: 16 / 9;
	background: var(--MI_THEME-bg);
	overflow: hidden;
}

.sessionCoverImg {
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
}

.sessionCoverPlaceholder {
	width: 100%;
	height: 100%;
	display: flex;
	align-items: center;
	justify-content: center;
	opacity: 0.4;
	font-size: 1.6em;
}

.sessionBody {
	padding: 10px 12px;
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.badges {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
}

.badgeSystem, .badgeOutcome {
	font-size: 0.74em;
	padding: 1px 7px;
	border-radius: 6px;
}

.badgeSystem {
	background: rgba(46, 160, 67, 0.22);
}

.badgeOutcome {
	background: rgba(31, 136, 120, 0.24);
}
</style>
