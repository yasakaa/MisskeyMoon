<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :actions="headerActions">
	<MoonThemeScope :ownerId="session?.userId" :overrideAccent="session?.accentColor" :isOwner="isOwner">
	<div class="_spacer _gaps" style="--MI_SPACER-w: 1120px;">
		<MoonArchiveNav
			:active="session?.entryType === 'memo' ? 'calendar' : 'sessions'"
			:username="session?.owner && !isOwner ? session.owner.username : undefined"
		/>

		<div v-if="loading" class="_panel" :class="$style.empty">{{ i18n.ts.loading }}</div>
		<div v-else-if="!session" :class="$style.empty" class="_panel">
			{{ i18n.ts._moonArchive.entryNotFound }}
		</div>
		<div v-else class="_gaps">
			<article class="_panel" :class="$style.card">
			<button
				v-if="session.coverFile"
				type="button"
				class="_button"
				:class="$style.coverWrap"
				@click="openSessionLightbox(session.coverFile)"
			>
				<img :src="session.coverFile.url" :alt="session.scenarioTitle" :class="$style.coverImg"/>
			</button>

			<div :class="$style.badges">
				<span :class="$style.badgeType">
					<i :class="session.entryType === 'trpg' ? 'ti ti-dice-5' : 'ti ti-note'"></i>
					{{ session.entryType === 'trpg' ? i18n.ts._moonArchive.entryTypeTrpg : i18n.ts._moonArchive.entryTypeMemo }}
				</span>
				<span v-if="session.isRecurring" :class="$style.badge">
					<i class="ti ti-repeat"></i> {{ i18n.ts._moonArchive.recurringBadge }}
				</span>
				<span v-if="session.system" :class="$style.badgeSystem">{{ session.system }}</span>
				<span v-if="session.playStyle" :class="$style.badgeStyle">{{ playStyleLabel(session.playStyle) }}</span>
				<span v-if="session.participationRole" :class="$style.badgeRole">{{ participationRoleLabel(session.participationRole) }}</span>
				<span :class="$style.badge">{{ statusLabel(session.status, session.entryType) }}</span>
				<span :class="$style.visBadge">
					<i v-if="session.effectiveVisibility === 'private'" class="ti ti-lock"></i>
					{{ visibilityLabel(session.effectiveVisibility) }}
				</span>
			</div>

			<h2 :class="$style.title" class="_selectable">{{ session.entryType === 'trpg' ? `「${session.scenarioTitle}」` : session.scenarioTitle }}</h2>

			<div :class="$style.metaLine">
				<span v-if="session.schedules.length === 0"><i class="ti ti-clock"></i> {{ formatMoonSessionDateRange(session) }}</span>
				<MkA v-if="session.owner" :to="session.entryType === 'memo' ? `/@${session.owner.username}/calendar` : `/@${session.owner.username}/sessions`" class="_link">
					<i class="ti ti-user"></i> {{ session.owner.name || `@${session.owner.username}` }}
				</MkA>
			</div>

			<div v-if="session.location" :class="$style.locationBox">
				<i class="ti ti-map-pin"></i>
				<a v-if="isHttpUrl(session.location)" :href="session.location" target="_blank" rel="noopener noreferrer" class="_link">
					{{ session.location }}
				</a>
				<span v-else>{{ session.location }}</span>
			</div>

			<div v-if="isOwner && (session.schedules.length > 0 || session.status === 'planned' || session.status === 'ongoing' || session.status === 'canceled')" :class="$style.ownerQuickBar">
				<MkButton
					v-if="session.entryType === 'trpg' && (session.status === 'planned' || session.status === 'ongoing')"
					inline
					primary
					:disabled="updatingStatus"
					@click="openFinishTrpgReport"
				>
					<i class="ti ti-notebook"></i> {{ i18n.ts._moonArchive.finishTrpgReportBtn }}
				</MkButton>
				<MkButton
					v-if="session.status !== 'done' && session.status !== 'want'"
					inline
					:disabled="updatingStatus"
					@click="setQuickStatus('done')"
				>
					<i class="ti ti-check"></i> {{ i18n.ts._moonArchive.markEventDone }}
				</MkButton>
				<MkButton
					v-if="session.status === 'planned' || session.status === 'ongoing'"
					inline
					danger
					:disabled="updatingStatus"
					@click="setQuickStatus('canceled')"
				>
					<i class="ti ti-ban"></i> {{ i18n.ts._moonArchive.markEventCanceled }}
				</MkButton>
				<MkButton
					v-if="session.status === 'canceled' || session.status === 'done'"
					inline
					:disabled="updatingStatus"
					@click="setQuickStatus('planned')"
				>
					<i class="ti ti-calendar-event"></i> {{ i18n.ts._moonArchive.restoreEventPlanned }}
				</MkButton>
			</div>

			<div v-if="session.kp || session.kpUser || session.skp || session.skpUser" :class="$style.metaLine">
				<span v-if="session.kp || session.kpUser" :class="$style.userMetaInline">
					<span>KP：{{ session.kp || session.kpUser?.name || '' }}</span>
					<MkA v-if="session.kpUser" :to="fediUserProfilePath(session.kpUser)" :class="$style.fediUserChip">
						<img v-if="session.kpUser.avatarUrl" :src="session.kpUser.avatarUrl" :alt="session.kpUser.acct" width="18" height="18" :class="$style.fediAvatar"/>
						<span>{{ session.kpUser.acct }}</span>
					</MkA>
				</span>
				<span v-if="session.skp || session.skpUser" :class="$style.userMetaInline">
					<span>SKP：{{ session.skp || session.skpUser?.name || '' }}</span>
					<MkA v-if="session.skpUser" :to="fediUserProfilePath(session.skpUser)" :class="$style.fediUserChip">
						<img v-if="session.skpUser.avatarUrl" :src="session.skpUser.avatarUrl" :alt="session.skpUser.acct" width="18" height="18" :class="$style.fediAvatar"/>
						<span>{{ session.skpUser.acct }}</span>
					</MkA>
				</span>
			</div>

			<div v-if="session.schedules.length > 0" :class="$style.schedulesSection">
				<div :class="$style.sectionTitle"><i class="ti ti-calendar-event"></i> {{ i18n.ts._moonArchive.schedules }}</div>
				<div v-for="sc in session.schedules" :key="sc.id" :class="$style.scheduleItem">
					<span>
						<strong v-if="sc.label">{{ sc.label }}: </strong>
						{{ formatScheduleItem(sc) }}
					</span>
					<a
						:href="googleCalUrl(session, sc)"
						target="_blank"
						rel="noopener noreferrer"
						class="_link"
						:class="$style.gcalLink"
					>
						<i class="ti ti-calendar-plus"></i> {{ i18n.ts._moonArchive.addToGoogleCalendar }}
					</a>
				</div>
			</div>

			<div v-if="session.characters.length > 0" :class="$style.linkedCharsSection">
				<div :class="$style.sectionTitle">{{ i18n.ts._moonArchive.linkedCharacters }}</div>
				<div :class="$style.linkedCharsRow">
					<MkA
						v-for="ch in session.characters"
						:key="ch.characterId"
						:to="`/moon/characters/${ch.characterId}`"
						:class="$style.linkedCharCard"
					>
						<img v-if="ch.avatarUrl" :src="ch.avatarUrl" :alt="ch.name" width="26" height="26" :class="$style.linkedCharAvatar"/>
						<span v-else :class="$style.linkedCharDot" :style="{ background: ch.themeColor || 'var(--MI_THEME-accent)' }"></span>
						<span :class="$style.linkedCharName">
							<span v-if="ch.roleLabel" :class="$style.linkedCharRole">{{ ch.roleLabel }}</span>
							{{ ch.name }}
						</span>
					</MkA>
				</div>
			</div>

			<div v-if="session.participants.length > 0" :class="$style.participants">
				<div :class="$style.sectionTitle">
					{{ session.entryType === 'memo'
						? (session.status === 'done' ? i18n.ts._moonArchive.attendeesDoneLabel : i18n.ts._moonArchive.attendeesPlannedLabel)
						: i18n.ts._moonArchive.participants }}
				</div>
				<div v-for="(p, i) in session.participants" :key="i" :class="$style.participantDisplayRow">
					<span v-if="session.entryType === 'memo'">
						{{ (p.plName || p.pcName || p.user?.name || '') }}{{ p.role ? `（${p.role}）` : '' }}
					</span>
					<span v-else>{{ p.role ? `${p.role}：` : '' }}{{ [p.pcName, p.plName].filter(Boolean).join('/') || (p.user?.name ?? '') }}</span>
					<MkA v-if="p.user" :to="fediUserProfilePath(p.user)" :class="$style.fediUserChip">
						<img v-if="p.user.avatarUrl" :src="p.user.avatarUrl" :alt="p.user.acct" width="18" height="18" :class="$style.fediAvatar"/>
						<span>{{ p.user.acct }}</span>
					</MkA>
				</div>
			</div>

			<div v-if="session.outcome" :class="$style.outcome" class="_selectable">{{ session.outcome }}</div>
			<MoonRichText v-if="session.comment" :text="session.comment"/>

			<div v-if="session.detailFiles.length > 0" :class="$style.detailGallerySection">
				<div :class="$style.sectionTitle">{{ i18n.ts._moonArchive.detailImages }}</div>
				<div :class="$style.detailGalleryGrid">
					<div v-for="df in session.detailFiles" :key="df.id" :class="$style.detailGalleryItem">
						<button
							v-if="df.isSensitive && !revealedFileIds.has(df.id)"
							type="button"
							class="_button"
							:class="$style.spoilerCoverBtn"
							@click="revealImage(df.id)"
						>
							<img :src="df.thumbnailUrl ?? df.url" :alt="df.name" loading="lazy" :class="[$style.detailGalleryImg, $style.detailBlurred]"/>
							<span :class="$style.spoilerOverlay">
								<i class="ti ti-eye-off" style="font-size: 1.5em;"></i>
								<strong>{{ session.entryType === 'memo' ? i18n.ts._moonArchive.hiddenImageLabel : i18n.ts._moonArchive.spoilerImageHidden }}</strong>
								<span :class="$style.spoilerSub">{{ i18n.ts._moonArchive.clickToReveal }}</span>
							</span>
						</button>
						<template v-else>
							<button type="button" class="_button" :class="$style.detailGalleryLink" @click="openSessionLightbox(df)">
								<img :src="df.thumbnailUrl ?? df.url" :alt="df.name" loading="lazy" :class="$style.detailGalleryImg"/>
							</button>
							<button
								v-if="df.isSensitive"
								type="button"
								class="_button"
								:class="$style.rehideBtn"
								@click="hideImage(df.id)"
							>
								<i class="ti ti-eye-off"></i> {{ i18n.ts._moonArchive.hideAgain }}
							</button>
						</template>
					</div>
				</div>
			</div>

			<MkFolder v-if="session.spoilerComment">
				<template #label>{{ i18n.ts._moonArchive.spoilerComment }}</template>
				<MoonRichText :text="session.spoilerComment"/>
			</MkFolder>

			<MkFolder v-if="session.memo && isOwner">
				<template #label>{{ i18n.ts._moonArchive.privateMemo }}</template>
				<p :class="$style.comment" class="_selectable">{{ session.memo }}</p>
			</MkFolder>

			<div v-if="session.externalUrls.length > 0" :class="$style.links">
				<a v-for="(u, i) in session.externalUrls" :key="i" :href="u.url" target="_blank" rel="noopener noreferrer" class="_link">
					<i class="ti ti-external-link"></i> {{ u.label || u.url }}
				</a>
			</div>

			<div :class="$style.footer">
				<div :class="$style.tagBar">
					<MkA
						v-for="t in session.tags"
						:key="t.id"
						:to="session.owner ? `/@${session.owner.username}/archive-tags?tag=${t.id}` : `/moon/tags?tag=${t.id}`"
						:class="$style.tagChip"
					>
						#{{ t.name }}
					</MkA>
				</div>
				<div :class="$style.footerLinks">
					<MkA v-if="session.clip" :to="`/clips/${session.clip.id}`" class="_link">
						<i class="ti ti-paperclip"></i> {{ session.clip.name }}
						<span v-if="!session.clip.isPublic" style="opacity: 0.7;">({{ i18n.ts._moonArchive.visibilityPrivate }})</span>
					</MkA>
					<MkA v-if="session.noteId" :to="`/notes/${session.noteId}`" class="_link">
						<i class="ti ti-note"></i> {{ i18n.ts._moonArchive.openLinkedNote }}
					</MkA>
					<MkA v-if="session.owner && !isOwner" :to="session.entryType === 'memo' ? `/@${session.owner.username}/calendar` : `/@${session.owner.username}/sessions`" class="_link">
						<i class="ti ti-list"></i> {{ session.entryType === 'memo' ? i18n.ts._moonArchive.calendarTitle : i18n.ts._moonArchive.viewUserArchive }}
					</MkA>
					<MkA v-else :to="session.entryType === 'memo' ? '/moon/calendar' : '/moon/sessions'" class="_link">
						<i class="ti ti-arrow-left"></i> {{ session.entryType === 'memo' ? i18n.ts._moonArchive.backToCalendar : i18n.ts._moonArchive.backToList }}
					</MkA>
				</div>
			</div>
		</article>

		<MoonLinkedCushionsBox targetType="session" :targetId="session.id" :isOwner="isOwner"/>
	</div>
	</div>
	</MoonThemeScope>
	<MoonImageLightbox v-model:open="lightboxOpen" :images="lightboxImages" :initialIndex="lightboxIndex"/>
</PageWithHeader>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue';
import type * as Misskey from 'misskey-js';
import MkButton from '@/components/MkButton.vue';
import MkFolder from '@/components/MkFolder.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { definePage } from '@/page.js';
import MoonArchiveNav from './MoonArchiveNav.vue';
import MoonThemeScope from './MoonThemeScope.vue';
import MoonRichText from './MoonRichText.vue';
import MoonImageLightbox from './MoonImageLightbox.vue';
import MoonLinkedCushionsBox from './MoonLinkedCushionsBox.vue';
import { buildGoogleCalendarUrl, fediUserProfilePath, formatMoonScheduleRange, formatMoonSessionDateRange, isHttpUrl } from './types.js';
import type {
	MoonArchiveVisibility,
	MoonPackedCalendar,
	MoonPackedCharacter,
	MoonPackedCoverFile,
	MoonPackedSchedule,
	MoonPackedSession,
	MoonPackedTag,
	MoonPackedTemplate,
	MoonSessionEntryType,
	MoonSessionParticipationRole,
	MoonSessionPlayStyle,
	MoonSessionStatus,
} from './types.js';

const props = defineProps<{
	sessionId: string;
}>();

const loading = ref(true);
const updatingStatus = ref(false);
const session = ref<MoonPackedSession | null>(null);
const revealedFileIds = ref<Set<string>>(new Set());
const lightboxOpen = ref(false);
const lightboxImages = ref<MoonPackedCoverFile[]>([]);
const lightboxIndex = ref(0);
const isOwner = computed(() => $i != null && session.value != null && session.value.userId === $i.id);

function openSessionLightbox(target: MoonPackedCoverFile) {
	if (!session.value) return;
	const list: MoonPackedCoverFile[] = [];
	if (session.value.coverFile) list.push(session.value.coverFile);
	for (const df of session.value.detailFiles) {
		if (!df.isSensitive || revealedFileIds.value.has(df.id)) {
			if (!list.some(x => x.id === df.id)) list.push(df);
		}
	}
	const idx = list.findIndex(x => x.id === target.id);
	lightboxImages.value = list.length > 0 ? list : [target];
	lightboxIndex.value = Math.max(0, idx);
	lightboxOpen.value = true;
}

function revealImage(id: string) {
	const next = new Set(revealedFileIds.value);
	next.add(id);
	revealedFileIds.value = next;
}

function hideImage(id: string) {
	const next = new Set(revealedFileIds.value);
	next.delete(id);
	revealedFileIds.value = next;
}

function formatScheduleItem(sc: MoonPackedSchedule): string {
	return formatMoonScheduleRange(sc, i18n.ts._moonArchive.allDay);
}

function googleCalUrl(s: MoonPackedSession, sc: MoonPackedSchedule): string {
	const prefix = s.system ? `[${s.system}] ` : '';
	const suffix = sc.label ? ` (${sc.label})` : '';
	return buildGoogleCalendarUrl({
		title: `${prefix}${s.scenarioTitle}${suffix}`,
		startAt: sc.startAt,
		endAt: sc.endAt,
		allDay: sc.allDay,
		location: s.location,
		details: `${window.location.origin}/moon/sessions/${s.id}`,
	});
}

function statusLabel(st: MoonSessionStatus, entryType?: MoonSessionEntryType): string {
	switch (st) {
		case 'done': return entryType === 'memo' ? i18n.ts._moonArchive.statusDoneMemo : i18n.ts._moonArchive.statusDone;
		case 'planned': return i18n.ts._moonArchive.statusPlanned;
		case 'ongoing': return i18n.ts._moonArchive.statusOngoing;
		case 'want': return i18n.ts._moonArchive.statusWant;
		case 'canceled': return i18n.ts._moonArchive.statusCanceled;
	}
}

function visibilityLabel(v: MoonArchiveVisibility): string {
	switch (v) {
		case 'public': return i18n.ts._moonArchive.visibilityPublic;
		case 'local': return i18n.ts._moonArchive.visibilityLocal;
		case 'private': return i18n.ts._moonArchive.visibilityPrivate;
	}
}

function playStyleLabel(ps: MoonSessionPlayStyle): string {
	switch (ps) {
		case 'voice': return i18n.ts._moonArchive.playStyleVoice;
		case 'semi_text': return i18n.ts._moonArchive.playStyleSemiText;
		case 'text': return i18n.ts._moonArchive.playStyleText;
		case 'offline': return i18n.ts._moonArchive.playStyleOffline;
		case 'other': return i18n.ts._moonArchive.playStyleOther;
		default: return '';
	}
}

function participationRoleLabel(role: MoonSessionParticipationRole): string {
	switch (role) {
		case 'pl': return i18n.ts._moonArchive.rolePl;
		case 'gm': return i18n.ts._moonArchive.roleGm;
		case 'skp': return i18n.ts._moonArchive.roleSkp;
		case 'spectator': return i18n.ts._moonArchive.roleSpectator;
		default: return '';
	}
}

async function fetchSession() {
	loading.value = true;
	try {
		session.value = await (misskeyApi as any)('moon/archive/sessions/show', { id: props.sessionId }) as MoonPackedSession;
	} catch {
		session.value = null;
	} finally {
		loading.value = false;
	}
}

async function openEditWithOpts(extraProps: Record<string, any> = {}) {
	if (!session.value || !isOwner.value) return;
	const [tags, calendars, templates, clips, characters] = await Promise.all([
		(misskeyApi as any)('moon/archive/tags/list', {}) as Promise<MoonPackedTag[]>,
		(misskeyApi as any)('moon/archive/calendars/list', {}) as Promise<MoonPackedCalendar[]>,
		(misskeyApi as any)('moon/archive/templates/list', {}) as Promise<MoonPackedTemplate[]>,
		misskeyApi('clips/list', {}) as Promise<Misskey.entities.Clip[]>,
		(misskeyApi as any)('moon/archive/characters/list', { limit: 200 }) as Promise<MoonPackedCharacter[]>,
	]);
	const { dispose } = await os.popupAsyncWithDialog(import('./session-editor-dialog.vue').then(x => x.default), {
		session: session.value,
		tags,
		calendars,
		templates,
		clips,
		characters,
		calendarMode: session.value.entryType === 'memo'
			|| (session.value.status !== 'done' && session.value.schedules.length > 0),
		...extraProps,
	}, {
		saved: (updated: MoonPackedSession) => {
			session.value = updated;
		},
		closed: () => dispose(),
	});
}

async function openEdit() {
	await openEditWithOpts();
}

async function openFinishTrpgReport() {
	await openEditWithOpts({ calendarMode: false, finishReportMode: true });
}

async function setQuickStatus(nextStatus: MoonSessionStatus) {
	if (!session.value || !isOwner.value) return;
	updatingStatus.value = true;
	try {
		session.value = await (misskeyApi as any)('moon/archive/sessions/update', {
			id: session.value.id,
			status: nextStatus,
		}) as MoonPackedSession;
		os.success();
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	} finally {
		updatingStatus.value = false;
	}
}

async function shareSessionLink() {
	if (!session.value) return;
	if (session.value.effectiveVisibility === 'private') {
		const { canceled } = await os.confirm({
			type: 'warning',
			text: i18n.ts._moonArchive.sharePrivateWarning,
		});
		if (canceled) return;
	}
	const s = session.value;
	const prefix = s.system ? `[${s.system}] ` : '';
	const schedLine = s.schedules.length > 0 ? `\n📅 ${formatScheduleItem(s.schedules[0])}` : '';
	const url = `${window.location.origin}/moon/sessions/${s.id}`;
	await os.post({
		initialText: `${prefix}${s.scenarioTitle}${schedLine}\n${url}`,
	});
}

watch(() => props.sessionId, () => {
	revealedFileIds.value = new Set();
	fetchSession();
});

onMounted(() => {
	fetchSession();
});

const headerActions = computed(() => {
	const actions: { icon: string; text: string; handler: () => void }[] = [];
	if (session.value && $i != null && session.value.calendarVisibility !== 'private') {
		actions.push({
			icon: 'ti ti-share',
			text: i18n.ts._moonArchive.shareEvent,
			handler: shareSessionLink,
		});
	}
	if (isOwner.value) {
		actions.push({
			icon: 'ti ti-pencil',
			text: i18n.ts.edit,
			handler: openEdit,
		});
	}
	return actions;
});

definePage(() => ({
	title: session.value
		? (session.value.entryType === 'memo' ? session.value.scenarioTitle : `「${session.value.scenarioTitle}」`)
		: i18n.ts._moonArchive.calendarTitle,
	icon: session.value?.entryType === 'memo' ? 'ti ti-calendar-event' : 'ti ti-notebook',
}));
</script>

<style lang="scss" module>
.empty {
	padding: 32px var(--MI-margin);
	text-align: center;
	opacity: 0.75;
}

.card {
	padding: 20px var(--MI-margin);
	display: flex;
	flex-direction: column;
	gap: var(--MI-margin);
}

.coverWrap {
	display: block;
	width: 100%;
	padding: 0;
	overflow: hidden;
	border-radius: 10px;
	background: var(--MI_THEME-bg);
	cursor: zoom-in;
}

.coverImg {
	display: block;
	width: 100%;
	max-height: 460px;
	object-fit: contain;
}

.badges {
	display: flex;
	gap: 8px;
	flex-wrap: wrap;
}

.badge, .visBadge, .badgeSystem, .badgeStyle, .badgeRole, .badgeType {
	font-size: 0.8em;
	padding: 2px 10px;
	border-radius: 999px;
	background: var(--MI_THEME-accentedBg);
	display: inline-flex;
	align-items: center;
	gap: 4px;
}

.badgeType {
	font-weight: 700;
}

.locationBox {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 7px 12px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	font-size: 0.9em;
	word-break: break-all;
}

.ownerQuickBar {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	align-items: center;
	padding: 8px 10px;
	border-radius: 10px;
	background: var(--MI_THEME-bg);
}

.badgeSystem {
	background: rgba(46, 160, 67, 0.22);
}

.badgeStyle {
	background: rgba(137, 87, 229, 0.24);
}

.badgeRole {
	background: rgba(187, 128, 9, 0.24);
}

.visBadge {
	opacity: 0.8;
}

.title {
	margin: 0;
	font-size: 1.3em;
}

.metaLine {
	display: flex;
	flex-wrap: wrap;
	gap: 12px;
	font-size: 0.95em;
	opacity: 0.88;
}

.scheduleChip {
	padding: 2px 8px;
	border-radius: 6px;
	background: var(--MI_THEME-bg);
}

.sectionTitle {
	font-size: 0.82em;
	font-weight: 700;
	opacity: 0.75;
	margin-bottom: 4px;
}

.participants {
	padding: 10px 14px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	display: flex;
	flex-direction: column;
	gap: 3px;
}

.schedulesSection {
	display: flex;
	flex-direction: column;
	gap: 6px;
	padding: 10px 12px;
	border-radius: 10px;
	background: var(--MI_THEME-bg);
}

.scheduleItem {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	flex-wrap: wrap;
	font-size: 0.9em;
}

.gcalLink {
	font-size: 0.85em;
	display: inline-flex;
	align-items: center;
	gap: 4px;
}

.userMetaInline,
.participantDisplayRow {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	flex-wrap: wrap;
}

.fediUserChip {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 1px 8px 1px 4px;
	border-radius: 999px;
	font-size: 0.82em;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	text-decoration: none;
	color: inherit;

	&:hover {
		border-color: var(--MI_THEME-accent);
		color: var(--MI_THEME-accent);
	}
}

.fediAvatar {
	width: 18px;
	height: 18px;
	border-radius: 999px;
	object-fit: cover;
}

.linkedCharsSection {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.linkedCharsRow {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.linkedCharCard {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	padding: 6px 12px;
	border-radius: 999px;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	color: inherit;
	text-decoration: none;
	font-weight: 600;
	font-size: 0.92em;

	&:hover {
		border-color: var(--MI_THEME-accent);
	}
}

.linkedCharAvatar {
	width: 24px;
	height: 24px;
	border-radius: 999px;
	object-fit: cover;
}

.linkedCharDot {
	width: 10px;
	height: 10px;
	border-radius: 999px;
}

.linkedCharName {
	display: inline-flex;
	align-items: center;
	gap: 6px;
}

.linkedCharRole {
	font-size: 0.8em;
	opacity: 0.75;
}

.detailGallerySection {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.detailGalleryGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
	gap: 10px;
}

.detailGalleryItem {
	position: relative;
	display: block;
	overflow: hidden;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
}

.detailGalleryLink {
	display: block;
	width: 100%;
	padding: 0;
	cursor: zoom-in;
}

.detailGalleryImg {
	width: 100%;
	aspect-ratio: 16 / 10;
	object-fit: cover;
	display: block;
}

.detailBlurred {
	filter: blur(22px);
	transform: scale(1.1);
}

.spoilerCoverBtn {
	position: relative;
	display: block;
	width: 100%;
	padding: 0;
	overflow: hidden;
}

.spoilerOverlay {
	position: absolute;
	inset: 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 4px;
	padding: 12px;
	background: rgba(0, 0, 0, 0.56);
	color: #fff;
	font-size: 0.85em;
	text-align: center;
}

.spoilerSub {
	font-size: 0.88em;
	opacity: 0.85;
}

.rehideBtn {
	position: absolute;
	top: 6px;
	right: 6px;
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 3px 8px;
	border-radius: 6px;
	background: rgba(0, 0, 0, 0.68);
	color: #fff;
	font-size: 0.78em;
}

.outcome {
	font-weight: 600;
}

.highlight {
	padding: 10px 14px;
	border-left: 4px solid var(--MI_THEME-accent);
	background: var(--MI_THEME-bg);
	border-radius: 0 8px 8px 0;
	font-weight: 700;
	white-space: pre-wrap;
	word-break: break-word;
}

.comment {
	margin: 0;
	white-space: pre-wrap;
	word-break: break-word;
}

.links {
	display: flex;
	flex-wrap: wrap;
	gap: 12px;
}

.footer {
	display: flex;
	justify-content: space-between;
	align-items: center;
	flex-wrap: wrap;
	gap: 10px;
	padding-top: 10px;
	border-top: 1px solid var(--MI_THEME-divider);
}

.tagBar {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.tagChip {
	padding: 3px 10px;
	border-radius: 999px;
	border: 1px solid var(--MI_THEME-divider);
	font-size: 0.85em;
	text-decoration: none;
	color: inherit;
	transition: border-color 0.15s ease, color 0.15s ease;

	&:hover {
		border-color: var(--MI_THEME-accent);
		color: var(--MI_THEME-accent);
	}
}

.footerLinks {
	display: flex;
	gap: 14px;
	align-items: center;
}
</style>
