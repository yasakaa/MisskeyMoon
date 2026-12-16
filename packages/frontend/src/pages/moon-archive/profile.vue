<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :actions="headerActions">
	<MoonThemeScope :themeConfig="profile?.themeConfig" :isOwner="isOwner">
	<div class="_spacer _gaps" style="--MI_SPACER-w: 1120px;">
		<MoonArchiveNav active="profile" :username="props.username">
			<template #actions>
				<MkButton v-if="profile && profile.visibility !== 'private'" inline @click="copyProfileUrl">
					<i class="ti ti-link"></i> {{ i18n.ts._moonArchive.profileCopyUrl }}
				</MkButton>
				<MkButton v-if="isOwner && profile" inline primary @click="openEdit">
					<i class="ti ti-pencil"></i> {{ i18n.ts.edit }}
				</MkButton>
			</template>
		</MoonArchiveNav>
		<MoonGuideBanner v-if="isOwner" page="profile"/>

		<div v-if="loading" class="_panel" :class="$style.empty">{{ i18n.ts.loading }}</div>
		<div v-else-if="!profile" class="_panel" :class="$style.empty">
			{{ i18n.ts._moonArchive.profileNotFound }}
		</div>

		<div v-else class="_gaps">
			<!-- Hero Banner & Identity Card -->
			<section class="_panel" :class="$style.heroCard">
				<div
					v-if="profile.bannerUrl"
					:class="$style.heroBanner"
					:style="{ backgroundImage: `url(${profile.bannerUrl})` }"
				>
					<div :class="$style.heroBannerFade"></div>
				</div>
				<div v-else :class="$style.heroStrip"></div>

				<div :class="$style.heroInner">
					<div :class="$style.identityRow">
						<img
							v-if="profile.owner.avatarUrl"
							:src="profile.owner.avatarUrl"
							:alt="profile.owner.name || profile.owner.username"
							width="64"
							height="64"
							:class="$style.avatar"
						/>
						<div v-else :class="$style.avatarFallback">
							<i class="ti ti-user"></i>
						</div>
						<div :class="$style.identityText">
							<div :class="$style.titleLine">
								<h1 :class="$style.displayTitle" class="_selectable">
									{{ profile.displayTitle || `${profile.owner.name || `@${profile.owner.username}`} - ${i18n.ts._moonArchive.profileTitle}` }}
								</h1>
								<span v-if="profile.visibility !== 'public'" :class="$style.visBadge">
									<i class="ti" :class="profile.visibility === 'private' ? 'ti-lock' : 'ti-home'"></i>
									{{ profile.visibility === 'private' ? i18n.ts._moonArchive.visibilityPrivate : i18n.ts._moonArchive.visibilityLocal }}
								</span>
							</div>
							<div :class="$style.handleRow" class="_selectable">
								<span>@{{ profile.owner.username }}</span>
								<template v-if="profile.subtitle">
									<span :class="$style.sep">·</span>
									<span>{{ profile.subtitle }}</span>
								</template>
							</div>
						</div>
					</div>

					<!-- Links Row (Misskey Server + SNS / External Links) -->
					<div v-if="profile.showSnsLink || profile.externalLinks.length > 0" :class="$style.linksRow">
						<MkA
							v-if="profile.showSnsLink"
							:to="`/@${profile.owner.username}`"
							class="_link"
							:class="[$style.linkPill, $style.linkPillSns]"
						>
							<i class="ti ti-user-circle"></i> {{ i18n.tsx._moonArchive.profileGoToSns({ server: serverName }) }}
						</MkA>
						<a
							v-for="(lnk, idx) in profile.externalLinks"
							:key="idx"
							:href="lnk.url"
							target="_blank"
							rel="noopener noreferrer"
							class="_link"
							:class="$style.linkPill"
						>
							<i class="ti" :class="getExternalLinkIcon(lnk)"></i> {{ formatExternalLinkLabel(lnk) }}
						</a>
					</div>

					<!-- Pinned Notice Callout (Notion-style) -->
					<div v-if="profile.noticeText" :class="$style.noticeBox" class="_selectable">
						<MoonRichText :text="profile.noticeText"/>
					</div>
				</div>
			</section>

			<!-- First-time Setup CTA for Owner -->
			<section v-if="isOwner && !profile.exists && profile.sections.length === 0" class="_panel" :class="$style.setupBox">
				<div :class="$style.setupTitle">
					<i class="ti ti-sparkles"></i> {{ i18n.ts._moonArchive.profileSetupEmptyTitle }}
				</div>
				<div :class="$style.setupHint">{{ i18n.ts._moonArchive.profileSetupEmptyHint }}</div>
				<MkButton primary rounded @click="openEdit">
					<i class="ti ti-pencil"></i> {{ i18n.ts._moonArchive.profileSetupBtn }}
				</MkButton>
			</section>

			<!-- Custom Collapsible Sections (Full & Half 2-column grid) -->
			<section v-if="profile.sections.length > 0" :class="$style.sectionsGrid">
				<div
					v-for="sec in profile.sections"
					:key="sec.id"
					class="_panel"
					:class="[$style.secPanel, sec.layout === 'full' ? $style.secFull : $style.secHalf]"
				>
					<button
						type="button"
						class="_button"
						:class="$style.secHeader"
						:aria-expanded="isSectionOpen(sec)"
						@click="toggleSection(sec)"
					>
						<i class="ti" :class="isSectionOpen(sec) ? 'ti-chevron-down' : 'ti-chevron-right'"></i>
						<span :class="$style.secHeaderTitle">{{ sec.title }}</span>
					</button>
					<div v-if="isSectionOpen(sec)" :class="$style.secBody" class="_selectable">
						<MoonRichText :text="sec.body"/>
					</div>
				</div>
			</section>

			<!-- Characters Gallery Preview -->
			<section v-if="profile.showCharacters && characters.length > 0" class="_panel" :class="$style.modulePanel">
				<div :class="$style.moduleHeader">
					<div :class="$style.moduleTitle">
						<i class="ti ti-users"></i>
						<span>{{ i18n.ts._moonArchive.profileSectionCharacters }}</span>
						<span :class="$style.moduleCount">{{ characters.length }}</span>
					</div>
					<MkA :to="archiveLink('characters')" class="_link" :class="$style.viewAllLink">
						{{ i18n.ts._moonArchive.profileViewAllBtn }} <i class="ti ti-arrow-right"></i>
					</MkA>
				</div>
				<div :class="$style.charGrid">
					<MkA
						v-for="ch in characters.slice(0, 12)"
						:key="ch.id"
						:to="`/moon/characters/${ch.id}`"
						class="_link"
						:class="$style.charCard"
					>
						<div :class="$style.charThumbWrap">
							<img
								v-if="getCharacterIconUrl(ch, false)"
								:src="getCharacterIconUrl(ch, false)!"
								:alt="ch.name"
								loading="lazy"
								:class="$style.charThumb"
							/>
							<div v-else :class="$style.charThumbFallback">
								<i class="ti ti-user"></i>
							</div>
						</div>
						<div :class="$style.charMeta">
							<div :class="$style.charNameRow">
								<span :class="$style.colorDot" :style="{ background: ch.themeColor || 'var(--moon-profile-accent, var(--MI_THEME-accent))' }"></span>
								<span :class="$style.charName">{{ ch.name }}</span>
							</div>
							<div v-if="ch.system" :class="$style.charSub">{{ ch.system }}</div>
						</div>
					</MkA>
				</div>
			</section>

			<!-- Public Schedule Monthly Calendar -->
			<section v-if="profile.showCalendar" class="_panel" :class="$style.modulePanel">
				<div :class="$style.moduleHeader">
					<div :class="$style.moduleTitle">
						<i class="ti ti-calendar-event"></i>
						<span>{{ i18n.ts._moonArchive.profileSectionSchedule }}</span>
					</div>
					<div :class="$style.calHeaderRight">
						<div :class="$style.calNav">
							<MkButton inline @click="shiftMonth(-1)"><i class="ti ti-chevron-left"></i></MkButton>
							<span :class="$style.calMonthLabel">{{ calYear }}/{{ String(calMonth + 1).padStart(2, '0') }}</span>
							<MkButton inline @click="shiftMonth(1)"><i class="ti ti-chevron-right"></i></MkButton>
							<MkButton inline @click="goToday">{{ i18n.ts._moonArchive.calendarToday }}</MkButton>
						</div>
						<MkA :to="archiveLink('calendar')" class="_link" :class="$style.viewAllLink">
							{{ i18n.ts._moonArchive.profileOpenFullCalendarBtn }} <i class="ti ti-arrow-right"></i>
						</MkA>
					</div>
				</div>

				<!-- Desktop 7-col calendar grid -->
				<div :class="$style.calGridWrap">
					<div :class="$style.calWeekdays">
						<span v-for="w in WEEKDAYS" :key="w" :class="$style.calWeekday">{{ w }}</span>
					</div>
					<div :class="$style.calGrid">
						<div
							v-for="cell in calendarCells"
							:key="cell.dateKey"
							:class="[
								$style.calCell,
								!cell.inMonth ? $style.calCellOut : null,
								cell.isToday ? $style.calCellToday : null,
							]"
						>
							<div :class="$style.calDayNum">{{ cell.day }}</div>
							<div :class="$style.calEvents">
								<MkA
									v-for="ev in cell.schedules.slice(0, 3)"
									:key="ev.id"
									:to="`/moon/sessions/${ev.sessionId}`"
									class="_link"
									:class="$style.calPill"
									:style="{ borderLeftColor: ev.color || 'var(--moon-profile-accent, var(--MI_THEME-accent))' }"
									:title="ev.scenarioTitle"
								>
									<span v-if="!ev.allDay" :class="$style.calPillTime">{{ formatTimeHHMM(ev.startAt) }}</span>
									<span :class="$style.calPillTitle">{{ ev.scenarioTitle }}</span>
								</MkA>
								<MkA
									v-for="bd in cell.birthdays.slice(0, 2)"
									:key="`bd-${bd.characterId}`"
									:to="`/moon/characters/${bd.characterId}`"
									class="_link"
									:class="[$style.calPill, $style.calPillBirthday]"
								>
									<i class="ti ti-cake"></i>
									<span :class="$style.calPillTitle">{{ bd.name }}</span>
								</MkA>
								<div v-if="cell.schedules.length > 3" :class="$style.calMore">
									+{{ cell.schedules.length - 3 }}
								</div>
							</div>
						</div>
					</div>
				</div>

				<!-- Compact Agenda List (always shown on narrow screens, or empty notice) -->
				<div v-if="monthSchedules.length === 0 && monthBirthdays.length === 0" :class="$style.emptySub">
					{{ i18n.ts._moonArchive.profileNoEventsThisMonth }}
				</div>
				<div v-else :class="$style.mobileAgenda">
					<MkA
						v-for="ev in monthSchedules"
						:key="ev.id"
						:to="`/moon/sessions/${ev.sessionId}`"
						class="_link"
						:class="$style.agendaRow"
					>
						<span :class="$style.colorDot" :style="{ background: ev.color || 'var(--moon-profile-accent, var(--MI_THEME-accent))' }"></span>
						<span :class="$style.agendaDate">{{ formatAgendaDate(ev.startAt, ev.allDay) }}</span>
						<span :class="$style.agendaTitle">{{ ev.scenarioTitle }}</span>
						<span v-if="ev.system" :class="$style.agendaSys">{{ ev.system }}</span>
					</MkA>
				</div>
			</section>

			<!-- Completed Scenarios Gallery -->
			<section v-if="profile.showSessions && doneSessions.length > 0" class="_panel" :class="$style.modulePanel">
				<div :class="$style.moduleHeader">
					<div :class="$style.moduleTitle">
						<i class="ti ti-notebook"></i>
						<span>{{ i18n.ts._moonArchive.profileSectionDoneScenarios }}</span>
						<span :class="$style.moduleCount">{{ doneSessions.length }}</span>
					</div>
					<MkA :to="archiveLink('sessions')" class="_link" :class="$style.viewAllLink">
						{{ i18n.ts._moonArchive.profileViewAllBtn }} <i class="ti ti-arrow-right"></i>
					</MkA>
				</div>
				<div :class="$style.scenarioGrid">
					<MkA
						v-for="s in doneSessions.slice(0, 12)"
						:key="s.id"
						:to="`/moon/sessions/${s.id}`"
						class="_link"
						:class="$style.scenarioCard"
						:style="s.accentColor ? { borderTop: `3px solid ${s.accentColor}` } : undefined"
					>
						<div :class="$style.scenarioThumbWrap">
							<img
								v-if="s.coverFile"
								:src="s.coverFile.thumbnailUrl ?? s.coverFile.url"
								:alt="s.scenarioTitle"
								loading="lazy"
								:class="$style.scenarioThumb"
							/>
							<div v-else :class="$style.scenarioThumbFallback">
								<i class="ti ti-dice-5"></i>
							</div>
						</div>
						<div :class="$style.scenarioMeta">
							<div :class="$style.scenarioTitle">{{ s.scenarioTitle }}</div>
							<div :class="$style.scenarioBadges">
								<span v-if="s.system" :class="$style.miniBadge">{{ s.system }}</span>
								<span v-if="s.outcome" :class="$style.miniBadgeAccent">{{ s.outcome }}</span>
							</div>
							<div :class="$style.scenarioDate">{{ formatMoonSessionDateRange(s) }}</div>
						</div>
					</MkA>
				</div>
			</section>

			<!-- Planned & Ongoing Scenarios Table -->
			<section v-if="profile.showPlannedSessions && plannedSessions.length > 0" class="_panel" :class="$style.modulePanel">
				<div :class="$style.moduleHeader">
					<div :class="$style.moduleTitle">
						<i class="ti ti-clock-play"></i>
						<span>{{ i18n.ts._moonArchive.profileSectionPlannedScenarios }}</span>
						<span :class="$style.moduleCount">{{ plannedSessions.length }}</span>
					</div>
					<MkA :to="archiveLink('sessions')" class="_link" :class="$style.viewAllLink">
						{{ i18n.ts._moonArchive.profileViewAllBtn }} <i class="ti ti-arrow-right"></i>
					</MkA>
				</div>
				<div :class="$style.plannedList">
					<MkA
						v-for="s in plannedSessions.slice(0, 15)"
						:key="s.id"
						:to="`/moon/sessions/${s.id}`"
						class="_link"
						:class="$style.plannedRow"
					>
						<span :class="[$style.statusPill, s.status === 'ongoing' ? $style.statusOngoing : $style.statusPlanned]">
							{{ s.status === 'ongoing' ? i18n.ts._moonArchive.statusOngoing : i18n.ts._moonArchive.statusPlanned }}
						</span>
						<span :class="$style.plannedTitle">{{ s.scenarioTitle }}</span>
						<span v-if="s.system" :class="$style.miniBadge">{{ s.system }}</span>
						<span :class="$style.plannedDate">{{ formatMoonSessionDateRange(s) }}</span>
					</MkA>
				</div>
			</section>

			<!-- Cushion Memos Preview (strictly masked cautionText only) -->
			<section v-if="profile.showCushions && cushions.length > 0" class="_panel" :class="$style.modulePanel">
				<div :class="$style.moduleHeader">
					<div :class="$style.moduleTitle">
						<i class="ti ti-shield-lock"></i>
						<span>{{ i18n.ts._moonArchive.profileSectionCushions }}</span>
						<span :class="$style.moduleCount">{{ cushions.length }}</span>
					</div>
					<MkA :to="archiveLink('cushions')" class="_link" :class="$style.viewAllLink">
						{{ i18n.ts._moonArchive.profileViewAllBtn }} <i class="ti ti-arrow-right"></i>
					</MkA>
				</div>
				<div :class="$style.cushionList">
					<MkA
						v-for="c in cushions.slice(0, 6)"
						:key="c.id"
						:to="`/moon/cushions/${c.id}`"
						class="_link"
						:class="$style.cushionRow"
					>
						<span :class="[$style.modeBadge, c.accessMode === 'password' ? $style.modePassword : $style.modePublic]">
							<i class="ti" :class="c.accessMode === 'password' ? 'ti-lock' : 'ti-shield-check'"></i>
						</span>
						<span :class="$style.cushionTitle">{{ c.title }}</span>
						<span v-if="c.cautionText" :class="$style.cushionCaution">{{ c.cautionText }}</span>
					</MkA>
				</div>
			</section>
		</div>
	</div>
	</MoonThemeScope>
</PageWithHeader>
</template>

<script lang="ts" setup>
// NOTE: Do NOT call `useCssModule()` in Misskey SFCs — `rollup-plugin-unwind-css-module-class-name`
// strips `__cssModules` when `$style` is shadowed in `<script setup>`.
import { computed, onMounted, ref, watch } from 'vue';
import MkButton from '@/components/MkButton.vue';
import * as os from '@/os.js';
import { instance } from '@/instance.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { copyToClipboard } from '@/utility/copy-to-clipboard.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { definePage } from '@/page.js';
import MoonArchiveNav from './MoonArchiveNav.vue';
import MoonGuideBanner from './MoonGuideBanner.vue';
import MoonThemeScope from './MoonThemeScope.vue';
import MoonRichText from './MoonRichText.vue';
import { cacheMoonOwnerTheme } from './moon-theme.js';
import { formatMoonSessionDateRange, getCharacterIconUrl } from './types.js';
import type {
	MoonCalendarBirthdayEvent,
	MoonCalendarEventsResult,
	MoonCalendarScheduleEvent,
	MoonExternalUrl,
	MoonPackedCharacter,
	MoonPackedCushionSummary,
	MoonPackedProfile,
	MoonPackedSession,
	MoonProfileSection,
} from './types.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const props = defineProps<{
	username?: string;
}>();

const loading = ref(false);
const profile = ref<MoonPackedProfile | null>(null);
const characters = ref<MoonPackedCharacter[]>([]);
const sessions = ref<MoonPackedSession[]>([]);
const cushions = ref<MoonPackedCushionSummary[]>([]);

// Calendar month state
const now = new Date();
const calYear = ref(now.getFullYear());
const calMonth = ref(now.getMonth());
const monthSchedules = ref<MoonCalendarScheduleEvent[]>([]);
const monthBirthdays = ref<MoonCalendarBirthdayEvent[]>([]);

// Per-section open state map
const openSections = ref<Record<string, boolean>>({});

const isOwner = computed(() => {
	if (!$i) return false;
	if (profile.value) return $i.id === profile.value.userId;
	return !props.username || props.username.toLowerCase() === $i.username.toLowerCase();
});

const serverName = computed(() => instance.name || window.location.hostname);

function getExternalLinkIcon(lnk: MoonExternalUrl): string {
	const raw = `${lnk.label} ${lnk.url}`.toLowerCase();
	if (raw.includes('x.com') || raw.includes('twitter.com') || lnk.label.trim().toLowerCase() === 'x') return 'ti-brand-x';
	if (raw.includes('bsky.app') || raw.includes('bluesky')) return 'ti-cloud';
	if (raw.includes('pixiv.net') || raw.includes('pixiv')) return 'ti-palette';
	if (raw.includes('booth.pm') || raw.includes('booth')) return 'ti-shopping-bag';
	if (raw.includes('youtube.com') || raw.includes('youtu.be')) return 'ti-brand-youtube';
	if (raw.includes('discord.gg') || raw.includes('discord.com')) return 'ti-brand-discord';
	if (raw.includes('mastodon') || raw.includes('misskey') || raw.includes('fediverse') || raw.includes('/@')) return 'ti-world';
	if (lnk.label.trim().toLowerCase() === 'hp' || raw.includes('ホームページ') || raw.includes('website')) return 'ti-home';
	return 'ti-external-link';
}

function formatExternalLinkLabel(lnk: MoonExternalUrl): string {
	if (lnk.label.trim()) return lnk.label.trim();
	try {
		return new URL(lnk.url).hostname.replace(/^www\./, '');
	} catch {
		return lnk.url;
	}
}

const doneSessions = computed(() => sessions.value.filter(s => s.status === 'done'));
const plannedSessions = computed(() => sessions.value.filter(s => s.status === 'planned' || s.status === 'ongoing'));

function archiveLink(tab: 'calendar' | 'sessions' | 'characters' | 'cushions'): string {
	if (props.username) return `/@${props.username}/${tab}`;
	if (profile.value && !isOwner.value) return `/@${profile.value.owner.username}/${tab}`;
	return `/moon/${tab}`;
}

function isSectionOpen(sec: MoonProfileSection): boolean {
	if (sec.id in openSections.value) return openSections.value[sec.id];
	return sec.defaultOpen;
}

function toggleSection(sec: MoonProfileSection) {
	openSections.value = {
		...openSections.value,
		[sec.id]: !isSectionOpen(sec),
	};
}

function initOpenSections(p: MoonPackedProfile) {
	const map: Record<string, boolean> = {};
	for (const sec of p.sections) {
		map[sec.id] = sec.defaultOpen;
	}
	openSections.value = map;
}

function toLocalDateKey(d: Date): string {
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	return `${y}-${m}-${day}`;
}

function formatTimeHHMM(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatAgendaDate(iso: string, allDay: boolean): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	const m = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	return allDay ? `${m}/${day}` : `${m}/${day} ${formatTimeHHMM(iso)}`;
}

type CalendarCell = {
	dateKey: string;
	day: number;
	inMonth: boolean;
	isToday: boolean;
	schedules: MoonCalendarScheduleEvent[];
	birthdays: MoonCalendarBirthdayEvent[];
};

const calendarCells = computed<CalendarCell[]>(() => {
	const y = calYear.value;
	const m = calMonth.value;
	const firstDay = new Date(y, m, 1);
	const startOffset = firstDay.getDay();
	const gridStart = new Date(y, m, 1 - startOffset);
	const todayKey = toLocalDateKey(new Date());

	const schedByDay = new Map<string, MoonCalendarScheduleEvent[]>();
	for (const ev of monthSchedules.value) {
		const key = toLocalDateKey(new Date(ev.startAt));
		const list = schedByDay.get(key) ?? [];
		list.push(ev);
		schedByDay.set(key, list);
	}
	const bdByDay = new Map<string, MoonCalendarBirthdayEvent[]>();
	for (const bd of monthBirthdays.value) {
		const list = bdByDay.get(bd.date) ?? [];
		list.push(bd);
		bdByDay.set(bd.date, list);
	}

	const cells: CalendarCell[] = [];
	for (let i = 0; i < 42; i++) {
		const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
		const dateKey = toLocalDateKey(d);
		cells.push({
			dateKey,
			day: d.getDate(),
			inMonth: d.getMonth() === m,
			isToday: dateKey === todayKey,
			schedules: schedByDay.get(dateKey) ?? [],
			birthdays: bdByDay.get(dateKey) ?? [],
		});
	}
	// Trim trailing completely out-of-month week
	if (cells.slice(35).every(c => !c.inMonth)) {
		return cells.slice(0, 35);
	}
	return cells;
});

async function fetchMonthCalendar() {
	if (!profile.value || !profile.value.showCalendar) return;
	const start = new Date(calYear.value, calMonth.value, 1);
	const end = new Date(calYear.value, calMonth.value + 1, 0, 23, 59, 59, 999);
	try {
		const res = await (misskeyApi as any)('moon/archive/calendar/events', {
			userId: profile.value.userId,
			start: start.toISOString(),
			end: end.toISOString(),
			includeBirthdays: true,
			includeCanceled: false,
		}) as MoonCalendarEventsResult;
		monthSchedules.value = res.schedules ?? [];
		monthBirthdays.value = res.birthdays ?? [];
	} catch {
		monthSchedules.value = [];
		monthBirthdays.value = [];
	}
}

function shiftMonth(delta: number) {
	const d = new Date(calYear.value, calMonth.value + delta, 1);
	calYear.value = d.getFullYear();
	calMonth.value = d.getMonth();
	fetchMonthCalendar();
}

function goToday() {
	const t = new Date();
	calYear.value = t.getFullYear();
	calMonth.value = t.getMonth();
	fetchMonthCalendar();
}

async function fetchModules(p: MoonPackedProfile) {
	const tasks: Promise<unknown>[] = [];

	if (p.showCharacters) {
		tasks.push(
			(misskeyApi as any)('moon/archive/characters/list', {
				userId: p.userId,
				limit: 50,
				sort: 'created_desc',
			}).then((res: MoonPackedCharacter[]) => {
				characters.value = res;
			}).catch(() => {
				characters.value = [];
			}),
		);
	} else {
		characters.value = [];
	}

	if (p.showSessions || p.showPlannedSessions) {
		tasks.push(
			(misskeyApi as any)('moon/archive/sessions/list', {
				userId: p.userId,
				entryType: 'trpg',
				limit: 100,
			}).then((res: MoonPackedSession[]) => {
				sessions.value = res;
			}).catch(() => {
				sessions.value = [];
			}),
		);
	} else {
		sessions.value = [];
	}

	if (p.showCushions) {
		tasks.push(
			(misskeyApi as any)('moon/archive/cushions/list', {
				userId: p.userId,
				limit: 20,
			}).then((res: MoonPackedCushionSummary[]) => {
				cushions.value = res.filter(c => c.accessMode !== 'private');
			}).catch(() => {
				cushions.value = [];
			}),
		);
	} else {
		cushions.value = [];
	}

	if (p.showCalendar) {
		tasks.push(fetchMonthCalendar());
	} else {
		monthSchedules.value = [];
		monthBirthdays.value = [];
	}

	await Promise.all(tasks);
}

async function fetchProfile() {
	loading.value = true;
	try {
		const params: Record<string, any> = {};
		if (props.username) params.username = props.username;
		const res = await (misskeyApi as any)('moon/archive/profile/show', params) as MoonPackedProfile;
		profile.value = res;
		cacheMoonOwnerTheme(res.userId, res.owner.username, res.themeConfig);
		initOpenSections(res);
		await fetchModules(res);
	} catch {
		profile.value = null;
	} finally {
		loading.value = false;
	}
}

function copyProfileUrl() {
	if (!profile.value) return;
	copyToClipboard(`${window.location.origin}/@${profile.value.owner.username}/profile`);
	os.success();
}

async function openEdit() {
	if (!profile.value) return;
	const { dispose } = await os.popupAsyncWithDialog(import('./profile-editor-dialog.vue').then(x => x.default), {
		profile: profile.value,
	}, {
		saved: async (updated: MoonPackedProfile) => {
			profile.value = updated;
			initOpenSections(updated);
			await fetchModules(updated);
		},
		closed: () => dispose(),
	});
}

watch(() => props.username, () => {
	fetchProfile();
});

onMounted(() => {
	fetchProfile();
});

const headerActions = computed(() => isOwner.value && profile.value ? [{
	icon: 'ti ti-pencil',
	text: i18n.ts.edit,
	highlighted: true,
	handler: () => openEdit(),
}] : []);

definePage(() => ({
	title: profile.value?.displayTitle
		|| (props.username ? `@${props.username} - ${i18n.ts._moonArchive.profileTitle}` : i18n.ts._moonArchive.profileTitle),
	icon: 'ti ti-id-badge-2',
}));
</script>

<style lang="scss" module>
.empty {
	padding: 32px var(--MI-margin);
	text-align: center;
	opacity: 0.78;
}

.heroCard {
	overflow: hidden;
}

.heroBanner {
	position: relative;
	height: 170px;
	background-size: cover;
	background-position: center;
}

.heroBannerFade {
	position: absolute;
	inset: 0;
	background: linear-gradient(to bottom, transparent 35%, var(--MI_THEME-panel) 100%);
}

.heroStrip {
	height: 8px;
	background: var(--moon-profile-accent, var(--MI_THEME-accent));
}

.heroInner {
	padding: var(--MI-margin);
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.identityRow {
	display: flex;
	align-items: center;
	gap: 14px;
	flex-wrap: wrap;
}

.avatar {
	width: 64px;
	height: 64px;
	border-radius: 50%;
	object-fit: cover;
	flex-shrink: 0;
	border: 2px solid var(--moon-profile-accent, var(--MI_THEME-accent));
}

.avatarFallback {
	width: 64px;
	height: 64px;
	border-radius: 50%;
	display: flex;
	align-items: center;
	justify-content: center;
	background: var(--MI_THEME-bg);
	border: 2px solid var(--moon-profile-accent, var(--MI_THEME-accent));
	font-size: 26px;
	flex-shrink: 0;
}

.identityText {
	flex: 1;
	min-width: 200px;
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.titleLine {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
}

.displayTitle {
	margin: 0;
	font-size: 1.4em;
	line-height: 1.3;
}

.visBadge {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 2px 8px;
	border-radius: 999px;
	font-size: 0.76em;
	font-weight: 700;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	opacity: 0.85;
}

.handleRow {
	font-size: 0.88em;
	opacity: 0.78;
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.sep {
	opacity: 0.5;
}

.linksRow {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.linkPill {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 4px 11px;
	border-radius: 999px;
	font-size: 0.84em;
	font-weight: 600;
	text-decoration: none;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	color: inherit;
	transition: border-color 0.15s ease, background 0.15s ease;

	&:hover {
		border-color: var(--moon-profile-accent, var(--MI_THEME-accent));
		background: var(--MI_THEME-accentedBg);
	}
}

.linkPillSns {
	border-color: var(--moon-profile-accent, var(--MI_THEME-accent));
	color: var(--moon-profile-accent, var(--MI_THEME-accent));
}

.noticeBox {
	padding: 12px 14px;
	border-radius: calc(var(--MI-radius) / 1.5);
	background: var(--MI_THEME-bg);
	border-left: 4px solid var(--moon-profile-accent, var(--MI_THEME-accent));
}

.setupBox {
	padding: 24px var(--MI-margin);
	display: flex;
	flex-direction: column;
	align-items: center;
	text-align: center;
	gap: 10px;
}

.setupTitle {
	font-size: 1.05em;
	font-weight: 700;
}

.setupHint {
	font-size: 0.88em;
	opacity: 0.78;
	max-width: 560px;
	line-height: 1.55;
}

.sectionsGrid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: var(--MI-margin);
	align-items: start;

	@media (max-width: 720px) {
		grid-template-columns: minmax(0, 1fr);
	}
}

.secPanel {
	overflow: hidden;
}

.secFull {
	grid-column: 1 / -1;
}

.secHalf {
	grid-column: span 1;
}

.secHeader {
	width: 100%;
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 11px 14px;
	text-align: left;
	font-weight: 700;
	font-size: 0.96em;
	background: var(--MI_THEME-bg);
	border-left: 4px solid var(--moon-profile-accent, var(--MI_THEME-accent));
	box-sizing: border-box;

	&:hover {
		background: var(--MI_THEME-accentedBg);
	}
}

.secHeaderTitle {
	flex: 1;
	min-width: 0;
}

.secBody {
	padding: 14px var(--MI-margin);
	border-top: solid 0.5px var(--MI_THEME-divider);
}

.modulePanel {
	padding: var(--MI-margin);
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.moduleHeader {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 8px;
	padding-bottom: 8px;
	border-bottom: 2px solid var(--moon-profile-accent, var(--MI_THEME-accent));
}

.moduleTitle {
	display: inline-flex;
	align-items: center;
	gap: 7px;
	font-size: 1em;
	font-weight: 700;
}

.moduleCount {
	padding: 1px 8px;
	border-radius: 999px;
	font-size: 0.8em;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	font-variant-numeric: tabular-nums;
}

.viewAllLink {
	font-size: 0.86em;
	font-weight: 600;
	text-decoration: none;
}

/* Characters Grid */
.charGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
	gap: 10px;
}

.charCard {
	display: flex;
	flex-direction: column;
	border-radius: calc(var(--MI-radius) / 1.5);
	overflow: hidden;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	text-decoration: none;
	color: inherit;
	transition: border-color 0.15s ease, transform 0.15s ease;

	&:hover {
		border-color: var(--moon-profile-accent, var(--MI_THEME-accent));
		transform: translateY(-1px);
	}
}

.charThumbWrap {
	aspect-ratio: 4 / 3;
	background: var(--MI_THEME-panel);
	overflow: hidden;
}

.charThumb {
	width: 100%;
	height: 100%;
	object-fit: cover;
	object-position: center top;
	display: block;
}

.charThumbFallback {
	width: 100%;
	height: 100%;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 28px;
	opacity: 0.4;
}

.charMeta {
	padding: 8px 10px;
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.charNameRow {
	display: flex;
	align-items: center;
	gap: 5px;
	min-width: 0;
}

.colorDot {
	width: 8px;
	height: 8px;
	border-radius: 50%;
	flex-shrink: 0;
}

.charName {
	font-size: 0.88em;
	font-weight: 700;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.charSub {
	font-size: 0.76em;
	opacity: 0.7;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

/* Embedded Monthly Calendar */
.calHeaderRight {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 10px;
}

.calNav {
	display: inline-flex;
	align-items: center;
	gap: 4px;
}

.calMonthLabel {
	min-width: 72px;
	text-align: center;
	font-weight: 700;
	font-size: 0.9em;
	font-variant-numeric: tabular-nums;
}

.calGridWrap {
	@media (max-width: 640px) {
		display: none;
	}
}

.calWeekdays {
	display: grid;
	grid-template-columns: repeat(7, minmax(0, 1fr));
	gap: 4px;
	margin-bottom: 4px;
}

.calWeekday {
	text-align: center;
	font-size: 0.76em;
	font-weight: 700;
	opacity: 0.68;
	padding: 2px 0;
}

.calGrid {
	display: grid;
	grid-template-columns: repeat(7, minmax(0, 1fr));
	gap: 4px;
}

.calCell {
	min-height: 78px;
	padding: 4px 5px;
	border-radius: calc(var(--MI-radius) / 2);
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	display: flex;
	flex-direction: column;
	gap: 3px;
	min-width: 0;
}

.calCellOut {
	opacity: 0.42;
}

.calCellToday {
	border-color: var(--moon-profile-accent, var(--MI_THEME-accent));
	box-shadow: inset 0 0 0 1px var(--moon-profile-accent, var(--MI_THEME-accent));
}

.calDayNum {
	font-size: 0.76em;
	font-weight: 700;
	opacity: 0.78;
	font-variant-numeric: tabular-nums;
}

.calEvents {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.calPill {
	display: flex;
	align-items: center;
	gap: 3px;
	padding: 2px 4px;
	border-radius: 4px;
	border-left: 3px solid var(--moon-profile-accent, var(--MI_THEME-accent));
	background: var(--MI_THEME-panel);
	font-size: 0.72em;
	text-decoration: none;
	color: inherit;
	min-width: 0;

	&:hover {
		background: var(--MI_THEME-accentedBg);
	}
}

.calPillBirthday {
	border-left-color: var(--MI_THEME-accent);
	opacity: 0.9;
}

.calPillTime {
	font-variant-numeric: tabular-nums;
	opacity: 0.75;
	flex-shrink: 0;
}

.calPillTitle {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	flex: 1;
	min-width: 0;
}

.calMore {
	font-size: 0.7em;
	opacity: 0.65;
	text-align: right;
}

.emptySub {
	font-size: 0.86em;
	opacity: 0.68;
	text-align: center;
	padding: 8px 0;
}

.mobileAgenda {
	display: none;
	flex-direction: column;
	gap: 6px;

	@media (max-width: 640px) {
		display: flex;
	}
}

.agendaRow {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 8px 10px;
	border-radius: calc(var(--MI-radius) / 2);
	background: var(--MI_THEME-bg);
	font-size: 0.86em;
	text-decoration: none;
	color: inherit;
}

.agendaDate {
	font-weight: 700;
	font-variant-numeric: tabular-nums;
	opacity: 0.8;
	flex-shrink: 0;
}

.agendaTitle {
	flex: 1;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.agendaSys {
	font-size: 0.8em;
	opacity: 0.7;
	flex-shrink: 0;
}

/* Completed Scenarios Grid */
.scenarioGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
	gap: 10px;
}

.scenarioCard {
	display: flex;
	flex-direction: column;
	border-radius: calc(var(--MI-radius) / 1.5);
	overflow: hidden;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	text-decoration: none;
	color: inherit;
	transition: border-color 0.15s ease, transform 0.15s ease;

	&:hover {
		border-color: var(--moon-profile-accent, var(--MI_THEME-accent));
		transform: translateY(-1px);
	}
}

.scenarioThumbWrap {
	aspect-ratio: 16 / 9;
	background: var(--MI_THEME-panel);
	overflow: hidden;
}

.scenarioThumb {
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
}

.scenarioThumbFallback {
	width: 100%;
	height: 100%;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 26px;
	opacity: 0.35;
}

.scenarioMeta {
	padding: 8px 10px;
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.scenarioTitle {
	font-size: 0.88em;
	font-weight: 700;
	line-height: 1.35;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.scenarioBadges {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
}

.miniBadge {
	display: inline-block;
	padding: 1px 7px;
	border-radius: 999px;
	font-size: 0.72em;
	background: var(--MI_THEME-panel);
	border: 1px solid var(--MI_THEME-divider);
}

.miniBadgeAccent {
	display: inline-block;
	padding: 1px 7px;
	border-radius: 999px;
	font-size: 0.72em;
	font-weight: 600;
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
	max-width: 100%;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.scenarioDate {
	font-size: 0.74em;
	opacity: 0.68;
	font-variant-numeric: tabular-nums;
}

/* Planned & Ongoing Scenarios List */
.plannedList {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.plannedRow {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
	padding: 8px 12px;
	border-radius: calc(var(--MI-radius) / 2);
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	text-decoration: none;
	color: inherit;
	font-size: 0.88em;

	&:hover {
		border-color: var(--moon-profile-accent, var(--MI_THEME-accent));
	}
}

.statusPill {
	padding: 2px 8px;
	border-radius: 999px;
	font-size: 0.76em;
	font-weight: 700;
	flex-shrink: 0;
}

.statusPlanned {
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
}

.statusOngoing {
	background: var(--MI_THEME-infoWarnBg);
	color: var(--MI_THEME-infoWarnFg);
}

.plannedTitle {
	font-weight: 700;
	flex: 1;
	min-width: 140px;
}

.plannedDate {
	font-size: 0.82em;
	opacity: 0.72;
	font-variant-numeric: tabular-nums;
}

/* Cushions Preview List */
.cushionList {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.cushionRow {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
	padding: 8px 12px;
	border-radius: calc(var(--MI-radius) / 2);
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	text-decoration: none;
	color: inherit;
	font-size: 0.88em;

	&:hover {
		border-color: var(--moon-profile-accent, var(--MI_THEME-accent));
	}
}

.modeBadge {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 24px;
	height: 24px;
	border-radius: 50%;
	font-size: 0.85em;
	flex-shrink: 0;
}

.modePublic {
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
}

.modePassword {
	background: var(--MI_THEME-infoWarnBg);
	color: var(--MI_THEME-infoWarnFg);
}

.cushionTitle {
	font-weight: 700;
}

.cushionCaution {
	font-size: 0.84em;
	opacity: 0.76;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	flex: 1;
	min-width: 140px;
}
</style>
