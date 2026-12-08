<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader v-model:tab="tab" :actions="headerActions" :tabs="headerTabs">
	<div :class="$style.root" class="_spacer">
		<!-- Cross-navigation bar -->
		<div :class="$style.topBar">
			<div :class="$style.shareActions">
				<MkA :to="props.username ? `/@${props.username}/sessions` : '/moon/sessions'" class="_link" :class="$style.navChip">
					<i class="ti ti-notebook"></i> {{ i18n.ts._moonArchive.title }}
				</MkA>
				<MkA :to="props.username ? `/@${props.username}/characters` : '/moon/characters'" class="_link" :class="$style.navChip">
					<i class="ti ti-users"></i> {{ i18n.ts._moonArchive.charactersTitle }}
				</MkA>
				<MkA :to="props.username ? `/@${props.username}/archive-tags` : '/moon/tags'" class="_link" :class="$style.navChip">
					<i class="ti ti-hash"></i> {{ i18n.ts._moonArchive.openTagHub }}
				</MkA>
				<MkA :to="props.username ? `/@${props.username}/cushions` : '/moon/cushions'" class="_link" :class="$style.navChip">
					<i class="ti ti-shield-lock"></i> {{ i18n.ts._moonArchive.cushionsTitle }}
				</MkA>
				<MkButton v-if="isOwnArchive && $i" inline @click="copyPublicCalendarUrl">
					<i class="ti ti-link"></i> {{ i18n.ts._moonArchive.copyPublicCalendarUrl }}
				</MkButton>
			</div>
		</div>

		<!-- Calendar visibility toggle checkboxes (shared by Month & Upcoming) -->
		<div v-if="(tab === 'month' || tab === 'upcoming') && calendars.length > 0" class="_panel" :class="$style.calToggleBar">
			<span :class="$style.calToggleLabel">
				<i class="ti ti-filter"></i> {{ i18n.ts._moonArchive.calendarFilter }}
			</span>
			<div :class="$style.calToggleList">
				<label
					v-for="cal in calendars"
					:key="cal.id"
					:class="[$style.calToggleChip, visibleCalendarIds.has(cal.id) ? $style.calToggleActive : null]"
				>
					<input
						type="checkbox"
						:checked="visibleCalendarIds.has(cal.id)"
						@change="toggleCalendarVisible(cal.id)"
					/>
					<span :class="$style.colorDot" :style="{ background: cal.color || 'var(--MI_THEME-accent)' }"></span>
					<i v-if="cal.visibility === 'private'" class="ti ti-lock" :title="i18n.ts._moonArchive.visibilityPrivate"></i>
					<span>{{ cal.name }}</span>
				</label>
				<label
					:class="[$style.calToggleChip, visibleCalendarIds.has(UNASSIGNED_CALENDAR_KEY) ? $style.calToggleActive : null]"
				>
					<input
						type="checkbox"
						:checked="visibleCalendarIds.has(UNASSIGNED_CALENDAR_KEY)"
						@change="toggleCalendarVisible(UNASSIGNED_CALENDAR_KEY)"
					/>
					<span :class="$style.colorDot" style="background: var(--MI_THEME-divider);"></span>
					<span>{{ i18n.ts._moonArchive.calendarUnassigned }}</span>
				</label>
			</div>
		</div>

		<!-- TAB 1: Month Calendar View -->
		<div v-if="tab === 'month'" class="_gaps_m">
			<div class="_panel" :class="$style.controlsPanel">
				<div :class="$style.monthNav">
					<MkButton inline @click="shiftMonth(-1)"><i class="ti ti-chevron-left"></i></MkButton>
					<strong :class="$style.monthTitle">{{ yearMonthLabel }}</strong>
					<MkButton inline @click="shiftMonth(1)"><i class="ti ti-chevron-right"></i></MkButton>
					<MkButton inline @click="goToday">{{ i18n.ts._moonArchive.calendarToday }}</MkButton>
				</div>
				<div :class="$style.monthFilters">
					<MkSwitch v-model="showBirthdays">
						<template #label><i class="ti ti-cake"></i> {{ i18n.ts._moonArchive.showBirthdaysToggle }}</template>
					</MkSwitch>
					<MkSwitch v-if="isOwnArchive" v-model="showCanceled">
						<template #label><i class="ti ti-ban"></i> {{ i18n.ts._moonArchive.showCanceledToggle }}</template>
					</MkSwitch>
				</div>
			</div>

			<div v-if="loadingMonth" :class="$style.centerBox">
				<MkLoading/>
			</div>

			<div v-else class="_panel" :class="$style.calendarWrap">
				<div :class="$style.weekdayRow">
					<div
						v-for="(w, idx) in weekdays"
						:key="w"
						:class="[$style.weekdayCell, idx === 0 ? $style.sunday : idx === 6 ? $style.saturday : null]"
					>
						{{ w }}
					</div>
				</div>
				<div :class="$style.dayGrid">
					<button
						v-for="cell in calendarCells"
						:key="cell.dateKey"
						type="button"
						class="_button"
						:class="[
							$style.dayCell,
							!cell.inMonth ? $style.dayOutside : null,
							cell.isToday ? $style.dayToday : null,
							selectedDateKey === cell.dateKey ? $style.daySelected : null,
						]"
						@click="selectedDateKey = cell.dateKey"
					>
						<div :class="$style.dayNumRow">
							<span :class="[$style.dayNum, cell.weekday === 0 ? $style.sunday : cell.weekday === 6 ? $style.saturday : null]">
								{{ cell.day }}
							</span>
							<span v-if="cell.hiddenCount > 0" :class="$style.moreCount">+{{ cell.hiddenCount }}</span>
						</div>
						<div :class="$style.cellPills">
							<div
								v-for="b in cell.visibleBirthdays"
								:key="`b:${b.characterId}`"
								:class="$style.birthdayPill"
								:style="b.themeColor ? { borderLeftColor: b.themeColor } : undefined"
							>
								🎂 {{ b.name }}
							</div>
							<div
								v-for="ev in cell.visibleSchedules"
								:key="ev.id"
								:class="[$style.eventPill, ev.kind === 'played' ? $style.playedPill : null, ev.status === 'canceled' ? $style.canceledPill : null]"
								:style="ev.color ? { borderLeftColor: ev.color } : undefined"
							>
								<i v-if="ev.calendarVisibility === 'private'" class="ti ti-lock"></i>
								<i :class="ev.entryType === 'trpg' ? 'ti ti-dice-5' : 'ti ti-note'"></i>
								<i v-if="ev.isRecurring" class="ti ti-repeat"></i>
								<span v-if="!ev.allDay && ev.kind === 'schedule'" :class="$style.pillTime">{{ formatShortTime(ev.startAt) }}</span>
								<span>{{ ev.scenarioTitle }}{{ ev.label ? ` (${ev.label})` : '' }}</span>
							</div>
						</div>
					</button>
				</div>
			</div>

			<!-- Selected Day Detail Drawer -->
			<div v-if="selectedDateKey" class="_panel" :class="$style.dayDetailPanel">
				<div :class="$style.dayDetailHeader">
					<strong><i class="ti ti-calendar-dot"></i> {{ selectedDateKey }}</strong>
					<MkButton v-if="isOwnArchive" inline primary @click="openNewSessionForDate(selectedDateKey)">
						<i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addScheduleOnDate }}
					</MkButton>
				</div>

				<div v-if="selectedDaySchedules.length === 0 && selectedDayBirthdays.length === 0" :class="$style.emptyInline">
					{{ i18n.ts._moonArchive.calendarNoEventsOnDay }}
				</div>

				<div v-if="selectedDayBirthdays.length > 0" class="_gaps_s">
					<div v-for="b in selectedDayBirthdays" :key="`bd:${b.characterId}`" :class="$style.detailRow">
						<div :class="$style.detailMain">
							<img v-if="b.avatarUrl" :src="b.avatarUrl" :alt="b.name" :class="$style.bdayAvatar"/>
							<span v-else :class="$style.colorDot" :style="{ background: b.themeColor || 'var(--MI_THEME-accent)' }"></span>
							<div>
								<MkA :to="`/moon/characters/${b.characterId}`" class="_link" style="font-weight: 700;">
									🎂 {{ b.name }}
								</MkA>
								<div :class="$style.detailSub">
									{{ b.system ? `${b.system} / ` : '' }}{{ b.birthdayMonth }}/{{ b.birthdayDay }}{{ i18n.ts._moonArchive.birthdaySuffix }}
								</div>
							</div>
						</div>
					</div>
				</div>

				<div v-if="selectedDaySchedules.length > 0" class="_gaps_s">
					<div v-for="ev in selectedDaySchedules" :key="ev.id" :class="$style.detailRow">
						<div :class="$style.detailMain">
							<span :class="$style.colorDot" :style="{ background: ev.color || 'var(--MI_THEME-accent)' }"></span>
							<div>
								<MkA :to="`/moon/sessions/${ev.sessionId}`" class="_link" :class="ev.status === 'canceled' ? $style.canceledTitle : null" style="font-weight: 700;">
									<i :class="ev.entryType === 'trpg' ? 'ti ti-dice-5' : 'ti ti-note'"></i>
									<i v-if="ev.isRecurring" class="ti ti-repeat"></i>
									{{ ev.system ? `[${ev.system}] ` : '' }}{{ ev.scenarioTitle }}{{ ev.label ? ` (${ev.label})` : '' }}
								</MkA>
								<div :class="$style.detailSub">
									<span>{{ formatEventRange(ev) }}</span>
									<span v-if="ev.calendarName"> / <i v-if="ev.calendarVisibility === 'private'" class="ti ti-lock"></i>{{ ev.calendarName }}</span>
									<span v-if="ev.kp"> / KP: {{ ev.kp }}</span>
									<span v-if="ev.status === 'canceled'" :class="$style.canceledBadge">{{ i18n.ts._moonArchive.statusCanceled }}</span>
									<span v-else-if="ev.kind === 'played' || ev.status === 'done'" :class="$style.kindBadge">
										{{ ev.entryType === 'memo' ? i18n.ts._moonArchive.statusDoneMemo : i18n.ts._moonArchive.statusDone }}
									</span>
								</div>
								<div v-if="ev.location" :class="$style.locationLine">
									<i class="ti ti-map-pin"></i>
									<a v-if="isHttpUrl(ev.location)" :href="ev.location" target="_blank" rel="noopener noreferrer" class="_link">{{ ev.location }}</a>
									<span v-else>{{ ev.location }}</span>
								</div>
								<div v-if="ev.kpUser || ev.participants.length > 0" :class="$style.attendeeChips">
									<MkA v-if="ev.kpUser" :to="fediUserProfilePath(ev.kpUser)" :class="$style.attendeeChip">
										<img v-if="ev.kpUser.avatarUrl" :src="ev.kpUser.avatarUrl" :alt="ev.kpUser.acct" :class="$style.attendeeAvatar"/>
										<span>KP: {{ ev.kpUser.name || ev.kpUser.acct }}</span>
									</MkA>
									<template v-for="(p, idx) in ev.participants" :key="idx">
										<MkA v-if="p.user" :to="fediUserProfilePath(p.user)" :class="$style.attendeeChip">
											<img v-if="p.user.avatarUrl" :src="p.user.avatarUrl" :alt="p.user.acct" :class="$style.attendeeAvatar"/>
											<span>{{ p.plName || p.user.name || p.user.acct }}</span>
										</MkA>
										<span v-else-if="p.plName || p.pcName" :class="$style.attendeePlain">
											{{ [p.role, p.pcName, p.plName].filter(Boolean).join(' ') }}
										</span>
									</template>
								</div>
							</div>
						</div>
						<div :class="$style.detailActions">
							<MkButton v-if="$i != null && ev.calendarVisibility !== 'private'" inline @click="shareEvent(ev)">
								<i class="ti ti-share"></i> {{ i18n.ts._moonArchive.shareEvent }}
							</MkButton>
							<a
								:href="googleCalUrl(ev)"
								target="_blank"
								rel="noopener noreferrer"
								class="_link"
								:class="$style.gcalBtn"
							>
								<i class="ti ti-calendar-plus"></i> {{ i18n.ts._moonArchive.addToGoogleCalendar }}
							</a>
						</div>
					</div>
				</div>
			</div>
		</div>

		<!-- TAB 2: Upcoming Agenda -->
		<div v-else-if="tab === 'upcoming'" class="_gaps_m">
			<div v-if="loadingUpcoming" :class="$style.centerBox">
				<MkLoading/>
			</div>
			<div v-else-if="filteredUpcomingEvents.length === 0" class="_panel" :class="$style.emptyPanel">
				{{ i18n.ts._moonArchive.noUpcomingSchedules }}
			</div>
			<div v-else class="_gaps_s">
				<div v-for="ev in filteredUpcomingEvents" :key="ev.id" class="_panel" :class="$style.agendaCard">
					<div :class="$style.agendaDateCol">
						<span :class="$style.countdownBadge">{{ formatCountdown(ev.startAt) }}</span>
						<span :class="$style.agendaDateText">{{ formatEventRange(ev) }}</span>
					</div>
					<div :class="$style.agendaBody">
						<MkA :to="`/moon/sessions/${ev.sessionId}`" class="_link" :class="$style.agendaTitle">
							<i :class="ev.entryType === 'trpg' ? 'ti ti-dice-5' : 'ti ti-note'"></i>
							<i v-if="ev.isRecurring" class="ti ti-repeat"></i>
							{{ ev.system ? `[${ev.system}] ` : '' }}{{ ev.scenarioTitle }}{{ ev.label ? ` (${ev.label})` : '' }}
						</MkA>
						<div :class="$style.detailSub">
							<span v-if="ev.calendarName" :class="$style.calPill" :style="ev.color ? { borderColor: ev.color } : undefined">
								<i v-if="ev.calendarVisibility === 'private'" class="ti ti-lock"></i> {{ ev.calendarName }}
							</span>
							<span v-if="ev.kp">KP: {{ ev.kp }}</span>
							<span v-if="ev.remindMinutesBefore.length > 0">
								<i class="ti ti-bell"></i> {{ i18n.ts._moonArchive.reminderEnabled }}
							</span>
						</div>
						<div v-if="ev.location" :class="$style.locationLine">
							<i class="ti ti-map-pin"></i>
							<a v-if="isHttpUrl(ev.location)" :href="ev.location" target="_blank" rel="noopener noreferrer" class="_link">{{ ev.location }}</a>
							<span v-else>{{ ev.location }}</span>
						</div>
						<div v-if="ev.kpUser || ev.participants.length > 0" :class="$style.attendeeChips">
							<MkA v-if="ev.kpUser" :to="fediUserProfilePath(ev.kpUser)" :class="$style.attendeeChip">
								<img v-if="ev.kpUser.avatarUrl" :src="ev.kpUser.avatarUrl" :alt="ev.kpUser.acct" :class="$style.attendeeAvatar"/>
								<span>KP: {{ ev.kpUser.name || ev.kpUser.acct }}</span>
							</MkA>
							<template v-for="(p, idx) in ev.participants" :key="idx">
								<MkA v-if="p.user" :to="fediUserProfilePath(p.user)" :class="$style.attendeeChip">
									<img v-if="p.user.avatarUrl" :src="p.user.avatarUrl" :alt="p.user.acct" :class="$style.attendeeAvatar"/>
									<span>{{ p.plName || p.user.name || p.user.acct }}</span>
								</MkA>
								<span v-else-if="p.plName || p.pcName" :class="$style.attendeePlain">
									{{ [p.role, p.pcName, p.plName].filter(Boolean).join(' ') }}
								</span>
							</template>
						</div>
					</div>
					<div :class="$style.detailActions">
						<MkButton v-if="$i != null && ev.calendarVisibility !== 'private'" inline @click="shareEvent(ev)">
							<i class="ti ti-share"></i> {{ i18n.ts._moonArchive.shareEvent }}
						</MkButton>
						<a
							:href="googleCalUrl(ev)"
							target="_blank"
							rel="noopener noreferrer"
							class="_link"
							:class="$style.gcalBtn"
						>
							<i class="ti ti-calendar-plus"></i> {{ i18n.ts._moonArchive.addToGoogleCalendar }}
						</a>
					</div>
				</div>
			</div>
		</div>

		<!-- TAB 3: Calendars, iCal (.ics) Sync & Bulk Export (Owner only) -->
		<div v-else-if="tab === 'manage' && isOwnArchive" class="_gaps_m">
			<!-- Calendars & iCal Subscriptions -->
			<div class="_panel" :class="$style.managePanel">
				<div :class="$style.sectionTitle">
					<i class="ti ti-calendar-share"></i> {{ i18n.ts._moonArchive.calendarSyncSection }} ({{ calendars.length }} / 2)
				</div>
				<div :class="$style.hintText">
					{{ i18n.ts._moonArchive.icalHelpDesc }}
				</div>
				<div :class="$style.gcalGuideBox">
					<i class="ti ti-brand-google"></i>
					<span>{{ i18n.ts._moonArchive.googleSubscribeGuide }}</span>
				</div>

				<div v-if="calendars.length < 2" :class="$style.createCalRow">
					<MkInput v-model="newCalName" :placeholder="i18n.ts._moonArchive.calendarNamePlaceholder" style="flex: 1; min-width: 180px;">
						<template #label>{{ i18n.ts._moonArchive.newCalendarName }}</template>
					</MkInput>
					<MkSelect v-model="newCalVisibility" :items="visibilitySelectDef" style="min-width: 140px;">
						<template #label>{{ i18n.ts._moonArchive.visibility }}</template>
					</MkSelect>
					<div :class="$style.colorWrap">
						<span :class="$style.smallLabel">{{ i18n.ts._moonArchive.calendarColor }}</span>
						<input v-model="newCalColor" type="color" :class="$style.colorInput"/>
					</div>
					<MkButton inline primary :disabled="creatingCal || !newCalName.trim()" @click="createCalendar">
						<i class="ti ti-plus"></i> {{ i18n.ts.add }}
					</MkButton>
				</div>
				<div v-else :class="$style.hintText">
					{{ i18n.ts._moonArchive.calendarLimitReached }}
				</div>

				<div v-if="calendars.length === 0" :class="$style.emptyInline">
					{{ i18n.ts._moonArchive.noCalendarsYet }}
				</div>
				<div v-else class="_gaps_s">
					<div :class="$style.icsOptionBox">
						<MkSwitch v-model="icalIncludeBirthdays">
							<template #label>{{ i18n.ts._moonArchive.icalIncludeBirthdays }}</template>
							<template #caption>{{ i18n.ts._moonArchive.icalIncludeBirthdaysCaption }}</template>
						</MkSwitch>
					</div>
					<div v-for="cal in calendars" :key="cal.id" :class="$style.calManageRow">
						<div :class="$style.detailMain">
							<span :class="$style.colorDot" :style="{ background: cal.color || 'var(--MI_THEME-accent)' }"></span>
							<div>
								<strong><i v-if="cal.visibility === 'private'" class="ti ti-lock"></i> {{ cal.name }}</strong>
								<div :class="$style.detailSub">{{ visibilityLabel(cal.visibility) }}</div>
							</div>
						</div>
						<div :class="$style.detailActions">
							<a
								v-if="cal.icalToken"
								:href="googleSubscribeUrl(cal)"
								target="_blank"
								rel="noopener noreferrer"
								class="_link"
								:class="$style.gcalSubscribeLink"
							>
								<i class="ti ti-brand-google"></i> {{ i18n.ts._moonArchive.subscribeInGoogleCalendar }}
							</a>
							<MkButton v-if="cal.icalToken" inline primary @click="copyIcsUrl(cal)">
								<i class="ti ti-copy"></i> {{ i18n.ts._moonArchive.copyIcsUrl }}
							</MkButton>
							<MkButton inline @click="regenerateToken(cal)">
								<i class="ti ti-refresh"></i> {{ i18n.ts._moonArchive.regenerateIcsToken }}
							</MkButton>
							<MkButton inline danger @click="deleteCalendar(cal)">
								<i class="ti ti-trash"></i>
							</MkButton>
						</div>
					</div>
				</div>
			</div>

			<!-- Bulk Export -->
			<div class="_panel" :class="$style.managePanel">
				<div :class="$style.sectionTitle">
					<i class="ti ti-download"></i> {{ i18n.ts._moonArchive.exportSectionTitle }}
				</div>
				<div :class="$style.hintText">
					{{ i18n.ts._moonArchive.exportSectionDesc }}
				</div>
				<div :class="$style.exportBtns">
					<MkButton inline primary :disabled="exportingFormat != null" @click="runExport('csv_sessions')">
						<i class="ti ti-file-spreadsheet"></i> {{ i18n.ts._moonArchive.exportCsvSessions }}
					</MkButton>
					<MkButton inline primary :disabled="exportingFormat != null" @click="runExport('csv_characters')">
						<i class="ti ti-file-spreadsheet"></i> {{ i18n.ts._moonArchive.exportCsvCharacters }}
					</MkButton>
					<MkButton inline :disabled="exportingFormat != null" @click="runExport('html_archive')">
						<i class="ti ti-file-code"></i> {{ i18n.ts._moonArchive.exportHtmlArchive }}
					</MkButton>
					<MkButton inline :disabled="exportingFormat != null" @click="runExport('json_backup')">
						<i class="ti ti-braces"></i> {{ i18n.ts._moonArchive.exportJsonBackup }}
					</MkButton>
				</div>
			</div>
		</div>
	</div>
</PageWithHeader>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue';
import type * as Misskey from 'misskey-js';
import MkButton from '@/components/MkButton.vue';
import MkInput from '@/components/MkInput.vue';
import MkSelect from '@/components/MkSelect.vue';
import MkSwitch from '@/components/MkSwitch.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { copyToClipboard } from '@/utility/copy-to-clipboard.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { definePage } from '@/page.js';
import { useMkSelect } from '@/composables/use-mkselect.js';
import { buildGoogleCalendarSubscribeUrl, buildGoogleCalendarUrl, fediUserProfilePath, formatMoonScheduleRange, isHttpUrl } from './types.js';
import type {
	MoonArchiveVisibility,
	MoonCalendarBirthdayEvent,
	MoonCalendarEventsResult,
	MoonCalendarScheduleEvent,
	MoonExportFormat,
	MoonPackedCalendar,
	MoonPackedCharacter,
	MoonPackedSession,
	MoonPackedTag,
	MoonPackedTemplate,
} from './types.js';

const props = defineProps<{
	username?: string;
}>();

const isOwnArchive = computed(() => {
	if (!props.username) return $i != null;
	return $i != null && $i.username.toLowerCase() === props.username.toLowerCase();
});

const tab = ref<'month' | 'upcoming' | 'manage'>('month');

const now = new Date();
const currentYear = ref(now.getFullYear());
const currentMonth = ref(now.getMonth()); // 0..11
const showBirthdays = ref(true);
const showCanceled = ref(false);
const selectedDateKey = ref(toDateKey(now));

const loadingMonth = ref(false);
const loadingUpcoming = ref(false);

const monthSchedules = ref<MoonCalendarScheduleEvent[]>([]);
const monthBirthdays = ref<MoonCalendarBirthdayEvent[]>([]);
const upcomingEvents = ref<MoonCalendarScheduleEvent[]>([]);

const calendars = ref<MoonPackedCalendar[]>([]);
const tags = ref<MoonPackedTag[]>([]);
const templates = ref<MoonPackedTemplate[]>([]);
const characters = ref<MoonPackedCharacter[]>([]);
const clips = ref<Misskey.entities.Clip[]>([]);

const creatingCal = ref(false);
const newCalName = ref('');
const newCalColor = ref('#5b8def');
const icalIncludeBirthdays = ref(true);
const exportingFormat = ref<MoonExportFormat | null>(null);

const weekdays = ['日', '月', '火', '水', '木', '金', '土'];

const UNASSIGNED_CALENDAR_KEY = '__unassigned__';
const visibleCalendarIds = ref<Set<string>>(new Set([UNASSIGNED_CALENDAR_KEY]));
const knownCalendarIds = new Set<string>();

function syncVisibleCalendars(cals: MoonPackedCalendar[]) {
	const next = new Set(visibleCalendarIds.value);
	for (const cal of cals) {
		if (!knownCalendarIds.has(cal.id)) {
			knownCalendarIds.add(cal.id);
			next.add(cal.id);
		}
	}
	const validIds = new Set(cals.map(c => c.id));
	for (const id of [...next]) {
		if (id !== UNASSIGNED_CALENDAR_KEY && !validIds.has(id)) {
			next.delete(id);
			knownCalendarIds.delete(id);
		}
	}
	visibleCalendarIds.value = next;
}

function toggleCalendarVisible(key: string) {
	const next = new Set(visibleCalendarIds.value);
	if (next.has(key)) {
		next.delete(key);
	} else {
		next.add(key);
	}
	visibleCalendarIds.value = next;
}

function isEventVisibleByCalendarFilter(ev: MoonCalendarScheduleEvent): boolean {
	if (calendars.value.length === 0) return true;
	const key = ev.calendarId ?? UNASSIGNED_CALENDAR_KEY;
	return visibleCalendarIds.value.has(key);
}

const filteredMonthSchedules = computed(() => monthSchedules.value.filter(isEventVisibleByCalendarFilter));
const filteredUpcomingEvents = computed(() => upcomingEvents.value.filter(isEventVisibleByCalendarFilter));

const { model: newCalVisibility, def: visibilitySelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.visibilityPublic, value: 'public' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityLocal, value: 'local' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityPrivate, value: 'private' as MoonArchiveVisibility },
	],
	initialValue: 'public' as MoonArchiveVisibility,
});

const yearMonthLabel = computed(() => `${currentYear.value}年 ${currentMonth.value + 1}月`);

function pad2(n: number): string {
	return String(n).padStart(2, '0');
}

function toDateKey(d: Date): string {
	return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function getEventSpanDateKeys(ev: MoonCalendarScheduleEvent): string[] {
	const s = new Date(ev.startAt);
	if (Number.isNaN(s.getTime())) return [];
	const startDay = new Date(s.getFullYear(), s.getMonth(), s.getDate());
	let endDay = startDay;
	if (ev.endAt) {
		const e = new Date(ev.endAt);
		if (!Number.isNaN(e.getTime()) && e.getTime() > s.getTime()) {
			// 時間指定で翌日00:00ちょうど終了の場合は前日までとみなす
			const adjusted = (!ev.allDay && e.getHours() === 0 && e.getMinutes() === 0 && e.getSeconds() === 0)
				? new Date(e.getTime() - 1000)
				: e;
			endDay = new Date(adjusted.getFullYear(), adjusted.getMonth(), adjusted.getDate());
		}
	}
	const keys: string[] = [];
	const maxDays = 62;
	for (let i = 0; i < maxDays; i++) {
		const cur = new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate() + i);
		if (cur.getTime() > endDay.getTime()) break;
		keys.push(toDateKey(cur));
	}
	return keys;
}

const calendarCells = computed(() => {
	const firstOfMonth = new Date(currentYear.value, currentMonth.value, 1);
	const startOffset = firstOfMonth.getDay(); // 0=Sun
	const gridStart = new Date(currentYear.value, currentMonth.value, 1 - startOffset);
	const todayKey = toDateKey(new Date());

	const schedByDay = new Map<string, MoonCalendarScheduleEvent[]>();
	for (const ev of filteredMonthSchedules.value) {
		for (const k of getEventSpanDateKeys(ev)) {
			const list = schedByDay.get(k) ?? [];
			list.push(ev);
			schedByDay.set(k, list);
		}
	}

	const bdayByDay = new Map<string, MoonCalendarBirthdayEvent[]>();
	for (const b of monthBirthdays.value) {
		const list = bdayByDay.get(b.date) ?? [];
		list.push(b);
		bdayByDay.set(b.date, list);
	}

	const cells = [];
	for (let i = 0; i < 42; i++) {
		const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
		const key = toDateKey(d);
		const schedules = schedByDay.get(key) ?? [];
		const birthdays = bdayByDay.get(key) ?? [];
		const visibleBirthdays = birthdays.slice(0, 2);
		const schedLimit = Math.max(1, 3 - visibleBirthdays.length);
		const visibleSchedules = schedules.slice(0, schedLimit);
		const totalItems = schedules.length + birthdays.length;
		const hiddenCount = Math.max(0, totalItems - (visibleBirthdays.length + visibleSchedules.length));
		cells.push({
			dateKey: key,
			day: d.getDate(),
			weekday: d.getDay(),
			inMonth: d.getMonth() === currentMonth.value,
			isToday: key === todayKey,
			schedules,
			birthdays,
			visibleBirthdays,
			visibleSchedules,
			totalItems,
			hiddenCount,
		});
	}
	return cells;
});

const selectedDaySchedules = computed(() => filteredMonthSchedules.value.filter(ev => getEventSpanDateKeys(ev).includes(selectedDateKey.value)));
const selectedDayBirthdays = computed(() => monthBirthdays.value.filter(b => b.date === selectedDateKey.value));

function shiftMonth(delta: number) {
	const d = new Date(currentYear.value, currentMonth.value + delta, 1);
	currentYear.value = d.getFullYear();
	currentMonth.value = d.getMonth();
	const t = new Date();
	if (d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth()) {
		selectedDateKey.value = toDateKey(t);
	} else {
		selectedDateKey.value = toDateKey(d);
	}
}

function goToday() {
	const t = new Date();
	currentYear.value = t.getFullYear();
	currentMonth.value = t.getMonth();
	selectedDateKey.value = toDateKey(t);
}

function formatShortTime(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function formatEventRange(ev: MoonCalendarScheduleEvent): string {
	return formatMoonScheduleRange(ev, i18n.ts._moonArchive.allDay);
}

function formatCountdown(iso: string): string {
	const target = new Date(iso);
	const today = new Date();
	const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
	const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
	const diffDays = Math.round((startOfTarget - startOfToday) / (24 * 60 * 60 * 1000));
	if (diffDays <= 0) return i18n.ts._moonArchive.calendarToday;
	return i18n.tsx._moonArchive.daysUntil({ days: diffDays });
}

function googleCalUrl(ev: MoonCalendarScheduleEvent): string {
	const prefix = ev.system ? `[${ev.system}] ` : '';
	const suffix = ev.label ? ` (${ev.label})` : '';
	return buildGoogleCalendarUrl({
		title: `${prefix}${ev.scenarioTitle}${suffix}`,
		startAt: ev.startAt,
		endAt: ev.endAt,
		allDay: ev.allDay,
		location: ev.location,
		details: `${window.location.origin}/moon/sessions/${ev.sessionId}`,
	});
}

function visibilityLabel(v: MoonArchiveVisibility): string {
	switch (v) {
		case 'public': return i18n.ts._moonArchive.visibilityPublic;
		case 'local': return i18n.ts._moonArchive.visibilityLocal;
		case 'private': return i18n.ts._moonArchive.visibilityPrivate;
	}
}

function copyPublicCalendarUrl() {
	if (!$i) return;
	copyToClipboard(`${window.location.origin}/@${$i.username}/calendar`);
	os.success();
}

function getIcsUrl(cal: MoonPackedCalendar): string {
	if (!cal.icalToken) return '';
	const suffix = icalIncludeBirthdays.value ? '?birthdays=1' : '';
	return `${window.location.origin}/moon/calendars/${cal.icalToken}.ics${suffix}`;
}

function copyIcsUrl(cal: MoonPackedCalendar) {
	const url = getIcsUrl(cal);
	if (!url) return;
	copyToClipboard(url);
	os.success();
}

function googleSubscribeUrl(cal: MoonPackedCalendar): string {
	const url = getIcsUrl(cal);
	return url ? buildGoogleCalendarSubscribeUrl(url) : '#';
}

async function shareEvent(ev: MoonCalendarScheduleEvent) {
	if (ev.calendarVisibility === 'private') return;
	if (ev.visibility === 'private') {
		const { canceled } = await os.confirm({
			type: 'warning',
			text: i18n.ts._moonArchive.sharePrivateWarning,
		});
		if (canceled) return;
	}
	const prefix = ev.system ? `[${ev.system}] ` : '';
	const suffix = ev.label ? ` (${ev.label})` : '';
	const url = `${window.location.origin}/moon/sessions/${ev.sessionId}`;
	await os.post({
		initialText: `${prefix}${ev.scenarioTitle}${suffix}\n📅 ${formatEventRange(ev)}\n${url}`,
	});
}

async function fetchMonthEvents() {
	loadingMonth.value = true;
	try {
		const gridStart = new Date(currentYear.value, currentMonth.value, -6);
		const gridEnd = new Date(currentYear.value, currentMonth.value + 1, 14, 23, 59, 59);
		const params: Record<string, any> = {
			start: gridStart.toISOString(),
			end: gridEnd.toISOString(),
			includeBirthdays: showBirthdays.value,
			includeCanceled: isOwnArchive.value && showCanceled.value,
		};
		if (props.username) params.username = props.username;

		const res = await (misskeyApi as any)('moon/archive/calendar/events', params) as MoonCalendarEventsResult;
		monthSchedules.value = res.schedules;
		monthBirthdays.value = res.birthdays;
	} finally {
		loadingMonth.value = false;
	}
}

async function fetchUpcomingEvents() {
	loadingUpcoming.value = true;
	try {
		const start = new Date();
		start.setHours(0, 0, 0, 0);
		const end = new Date(start.getTime() + 180 * 24 * 60 * 60 * 1000);
		const params: Record<string, any> = {
			start: start.toISOString(),
			end: end.toISOString(),
			includeBirthdays: false,
		};
		if (props.username) params.username = props.username;
		const res = await (misskeyApi as any)('moon/archive/calendar/events', params) as MoonCalendarEventsResult;
		upcomingEvents.value = res.schedules.filter(ev => ev.kind === 'schedule');
	} finally {
		loadingUpcoming.value = false;
	}
}

async function fetchMetaData() {
	const target = props.username ? { username: props.username } : {};
	const calPromise = (misskeyApi as any)('moon/archive/calendars/list', target) as Promise<MoonPackedCalendar[]>;
	if (isOwnArchive.value) {
		const [cals, tgs, tmpls, chars, userClips] = await Promise.all([
			calPromise,
			(misskeyApi as any)('moon/archive/tags/list', {}) as Promise<MoonPackedTag[]>,
			(misskeyApi as any)('moon/archive/templates/list', {}) as Promise<MoonPackedTemplate[]>,
			(misskeyApi as any)('moon/archive/characters/list', { limit: 200 }) as Promise<MoonPackedCharacter[]>,
			misskeyApi('clips/list', {}),
		]);
		calendars.value = cals;
		syncVisibleCalendars(cals);
		tags.value = tgs;
		templates.value = tmpls;
		characters.value = chars;
		clips.value = userClips;
	} else {
		const cals = await calPromise;
		calendars.value = cals;
		syncVisibleCalendars(cals);
	}
}

async function openSessionEditor(session: MoonPackedSession | null, prefillDate?: string) {
	const { dispose } = await os.popupAsyncWithDialog(
		import('./session-editor-dialog.vue').then(x => x.default),
		{
			session,
			tags: tags.value,
			calendars: calendars.value,
			templates: templates.value,
			characters: characters.value,
			clips: clips.value,
			calendarMode: !session,
			initialScheduleDate: !session ? (prefillDate ?? selectedDateKey.value) : null,
		},
		{
			saved: async () => {
				await Promise.all([fetchMonthEvents(), fetchUpcomingEvents()]);
			},
			closed: () => dispose(),
		},
	);
}

function openNewSessionForDate(dateKey: string) {
	openSessionEditor(null, dateKey);
}

async function createCalendar() {
	if (!newCalName.value.trim()) return;
	creatingCal.value = true;
	try {
		await (misskeyApi as any)('moon/archive/calendars/create', {
			name: newCalName.value.trim(),
			visibility: newCalVisibility.value,
			color: newCalColor.value,
		});
		newCalName.value = '';
		await fetchMetaData();
		os.success();
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	} finally {
		creatingCal.value = false;
	}
}

async function regenerateToken(cal: MoonPackedCalendar) {
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.ts._moonArchive.regenerateIcsTokenConfirm,
	});
	if (canceled) return;
	try {
		const updated = await (misskeyApi as any)('moon/archive/calendars/regenerate-token', { id: cal.id }) as MoonPackedCalendar;
		calendars.value = calendars.value.map(c => c.id === updated.id ? updated : c);
		os.success();
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function deleteCalendar(cal: MoonPackedCalendar) {
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.tsx.removeAreYouSure({ x: cal.name }),
	});
	if (canceled) return;
	try {
		await (misskeyApi as any)('moon/archive/calendars/delete', { id: cal.id });
		await fetchMetaData();
		await fetchMonthEvents();
		os.success();
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function runExport(format: MoonExportFormat) {
	exportingFormat.value = format;
	try {
		const res = await (misskeyApi as any)('moon/archive/export', { format }) as {
			filename: string;
			mimeType: string;
			content: string;
		};
		const blob = new Blob([res.content], { type: res.mimeType });
		const url = URL.createObjectURL(blob);
		const a = window.document.createElement('a');
		a.href = url;
		a.download = res.filename;
		window.document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
		os.success();
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	} finally {
		exportingFormat.value = null;
	}
}

watch([currentYear, currentMonth, showBirthdays, showCanceled], () => {
	fetchMonthEvents();
});

watch(tab, (next) => {
	if (next === 'upcoming') fetchUpcomingEvents();
});

onMounted(async () => {
	await fetchMetaData();
	await fetchMonthEvents();
});

const headerActions = computed(() => isOwnArchive.value ? [{
	icon: 'ti ti-calendar-plus',
	text: i18n.ts._moonArchive.addScheduleEvent,
	handler: () => openSessionEditor(null, selectedDateKey.value),
}] : []);

const headerTabs = computed(() => [
	{ key: 'month', title: i18n.ts._moonArchive.calendarTabMonth, icon: 'ti ti-calendar-month' },
	{ key: 'upcoming', title: i18n.ts._moonArchive.calendarTabUpcoming, icon: 'ti ti-clock' },
	...(isOwnArchive.value ? [{ key: 'manage', title: i18n.ts._moonArchive.calendarTabManage, icon: 'ti ti-settings' }] : []),
]);

definePage(() => ({
	title: props.username ? `@${props.username} - ${i18n.ts._moonArchive.calendarTitle}` : i18n.ts._moonArchive.calendarTitle,
	icon: 'ti ti-calendar-event',
}));
</script>

<style lang="scss" module>
.root {
	max-width: 1120px;
	margin: 0 auto;
	display: flex;
	flex-direction: column;
	gap: 14px;
}

.topBar {
	display: flex;
	justify-content: flex-end;
	flex-wrap: wrap;
	gap: 8px;
}

.shareActions {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	align-items: center;
}

.navChip {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 5px 10px;
	border-radius: 999px;
	font-size: 0.85em;
	background: var(--MI_THEME-panel);
	border: 1px solid var(--MI_THEME-divider);
}

.controlsPanel {
	padding: 12px 16px;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	flex-wrap: wrap;
}

.monthNav {
	display: flex;
	align-items: center;
	gap: 8px;
}

.monthTitle {
	font-size: 1.15em;
	min-width: 112px;
	text-align: center;
}

.monthFilters {
	display: flex;
	align-items: center;
	gap: 14px;
	flex-wrap: wrap;
}

.centerBox {
	padding: 40px 0;
	text-align: center;
}

.calendarWrap {
	overflow: hidden;
}

.weekdayRow {
	display: grid;
	grid-template-columns: repeat(7, minmax(0, 1fr));
	border-bottom: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-bg);
}

.weekdayCell {
	padding: 8px 6px;
	text-align: center;
	font-size: 0.82em;
	font-weight: 700;
}

.sunday {
	color: #e05252;
}

.saturday {
	color: #4c8bf5;
}

.dayGrid {
	display: grid;
	grid-template-columns: repeat(7, minmax(0, 1fr));
}

.dayCell {
	min-height: 94px;
	padding: 6px;
	border-right: 1px solid var(--MI_THEME-divider);
	border-bottom: 1px solid var(--MI_THEME-divider);
	display: flex;
	flex-direction: column;
	align-items: stretch;
	text-align: left;
	gap: 4px;
	transition: background 0.12s ease;

	&:nth-child(7n) {
		border-right: none;
	}

	&:hover {
		background: var(--MI_THEME-accentedBg);
	}
}

.dayOutside {
	opacity: 0.45;
}

.dayToday {
	background: rgba(91, 141, 239, 0.1);
}

.daySelected {
	outline: 2px solid var(--MI_THEME-accent);
	outline-offset: -2px;
}

.dayNumRow {
	display: flex;
	align-items: center;
	justify-content: space-between;
}

.dayNum {
	font-size: 0.84em;
	font-weight: 700;
}

.moreCount {
	font-size: 0.72em;
	opacity: 0.75;
}

.cellPills {
	display: flex;
	flex-direction: column;
	gap: 3px;
	min-width: 0;
}

.eventPill,
.birthdayPill {
	display: flex;
	align-items: center;
	gap: 3px;
	font-size: 0.74em;
	line-height: 1.25;
	padding: 2px 5px;
	border-radius: 4px;
	border-left: 3px solid var(--MI_THEME-accent);
	background: var(--MI_THEME-bg);
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;

	> span:last-child {
		overflow: hidden;
		text-overflow: ellipsis;
	}
}

.playedPill {
	opacity: 0.8;
	border-left-style: dashed;
}

.birthdayPill {
	border-left-color: #ec4899;
	background: rgba(236, 72, 153, 0.1);
}

.pillTime {
	font-weight: 700;
	margin-right: 4px;
	opacity: 0.85;
}

.dayDetailPanel {
	padding: 14px 16px;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.dayDetailHeader {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	flex-wrap: wrap;
}

.detailRow {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	padding: 8px 10px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	flex-wrap: wrap;
}

.detailMain {
	display: flex;
	align-items: center;
	gap: 10px;
	min-width: 0;
}

.detailSub {
	font-size: 0.82em;
	opacity: 0.78;
	display: flex;
	gap: 6px;
	flex-wrap: wrap;
	align-items: center;
}

.detailActions {
	display: flex;
	gap: 6px;
	align-items: center;
	flex-wrap: wrap;
}

.colorDot {
	width: 11px;
	height: 11px;
	border-radius: 999px;
	flex-shrink: 0;
}

.bdayAvatar {
	width: 28px;
	height: 28px;
	border-radius: 999px;
	object-fit: cover;
	flex-shrink: 0;
}

.kindBadge,
.sysBadge {
	font-size: 0.78em;
	padding: 1px 7px;
	border-radius: 999px;
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
	font-weight: 600;
}

.gcalBtn {
	font-size: 0.83em;
	display: inline-flex;
	align-items: center;
	gap: 4px;
}

.emptyInline {
	font-size: 0.88em;
	opacity: 0.75;
	padding: 6px 0;
}

.emptyPanel {
	padding: 32px 16px;
	text-align: center;
	opacity: 0.75;
}

.agendaCard {
	padding: 12px 14px;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	flex-wrap: wrap;
}

.agendaDateCol {
	display: flex;
	flex-direction: column;
	gap: 4px;
	min-width: 170px;
}

.countdownBadge {
	display: inline-block;
	width: fit-content;
	font-size: 0.76em;
	font-weight: 700;
	padding: 2px 8px;
	border-radius: 999px;
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
}

.agendaDateText {
	font-size: 0.86em;
	font-weight: 600;
}

.agendaBody {
	flex: 1;
	min-width: 220px;
}

.agendaTitle {
	font-weight: 700;
	font-size: 1em;
}

.calPill {
	font-size: 0.8em;
	padding: 1px 6px;
	border-radius: 4px;
	border-left: 3px solid var(--MI_THEME-accent);
	background: var(--MI_THEME-bg);
}

.managePanel {
	padding: 16px;
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.sectionTitle {
	font-weight: 700;
	font-size: 1.02em;
}

.hintText {
	font-size: 0.85em;
	opacity: 0.8;
	line-height: 1.5;
}

.createCalRow {
	display: flex;
	align-items: flex-end;
	gap: 10px;
	flex-wrap: wrap;
}

.colorWrap {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.smallLabel {
	font-size: 0.8em;
	opacity: 0.78;
}

.colorInput {
	width: 44px;
	height: 36px;
	border: none;
	background: transparent;
	cursor: pointer;
}

.calManageRow {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	padding: 10px 12px;
	border-radius: 10px;
	background: var(--MI_THEME-bg);
	flex-wrap: wrap;
}

.exportBtns {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.attendeeChips {
	display: flex;
	flex-wrap: wrap;
	gap: 5px;
	margin-top: 5px;
}

.attendeeChip,
.attendeePlain {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	font-size: 0.78em;
	padding: 1px 7px;
	border-radius: 999px;
	background: var(--MI_THEME-panel);
	border: 1px solid var(--MI_THEME-divider);
	text-decoration: none;
	color: inherit;
}

.attendeeChip:hover {
	border-color: var(--MI_THEME-accent);
	color: var(--MI_THEME-accent);
}

.attendeeAvatar {
	width: 16px;
	height: 16px;
	border-radius: 999px;
	object-fit: cover;
}

.gcalGuideBox {
	display: flex;
	align-items: flex-start;
	gap: 8px;
	padding: 10px 12px;
	border-radius: 10px;
	background: var(--MI_THEME-accentedBg);
	font-size: 0.84em;
	line-height: 1.5;
}

.gcalSubscribeLink {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	font-size: 0.86em;
	font-weight: 600;
	padding: 5px 10px;
	border-radius: 999px;
	background: var(--MI_THEME-accentedBg);
}

.calToggleBar {
	padding: 10px 14px;
	display: flex;
	align-items: center;
	gap: 10px;
	flex-wrap: wrap;
}

.calToggleLabel {
	font-size: 0.84em;
	font-weight: 700;
	opacity: 0.8;
	display: inline-flex;
	align-items: center;
	gap: 4px;
}

.calToggleList {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	align-items: center;
}

.calToggleChip {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 4px 10px;
	border-radius: 999px;
	font-size: 0.85em;
	cursor: pointer;
	user-select: none;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	opacity: 0.58;
	transition: opacity 0.15s ease, border-color 0.15s ease;

	> input {
		margin: 0;
		cursor: pointer;
	}
}

.calToggleActive {
	opacity: 1;
	border-color: var(--MI_THEME-accent);
	background: var(--MI_THEME-accentedBg);
}

.locationLine {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	font-size: 0.8em;
	opacity: 0.85;
	margin-top: 3px;
	word-break: break-all;
}

.canceledPill {
	opacity: 0.55;
	text-decoration: line-through;
}

.canceledTitle {
	text-decoration: line-through;
	opacity: 0.68;
}

.canceledBadge {
	padding: 1px 6px;
	border-radius: 999px;
	font-size: 0.82em;
	background: rgba(220, 38, 38, 0.16);
	color: var(--MI_THEME-error);
}

.icsOptionBox {
	padding: 8px 12px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
}
</style>
