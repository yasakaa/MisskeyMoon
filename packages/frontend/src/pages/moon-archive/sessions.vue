<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader v-model:tab="tab" :actions="headerActions" :tabs="headerTabs">
	<div class="_spacer" style="--MI_SPACER-w: 960px;">
		<div v-if="tab === 'sessions'" class="_gaps_m">
			<div :class="$style.filters">
				<MkInput v-model="searchQuery" type="search" :debounce="true" style="flex: 1; min-width: 200px;">
					<template #prefix><i class="ti ti-search"></i></template>
					<template #label>{{ i18n.ts.search }}</template>
				</MkInput>
				<MkSelect v-model="statusFilter" :items="statusFilterDef" style="min-width: 160px;">
					<template #label>{{ i18n.ts._moonArchive.status }}</template>
				</MkSelect>
				<MkSelect v-if="calendars.length > 0" v-model="calendarFilter" :items="calendarFilterDef" style="min-width: 160px;">
					<template #label>{{ i18n.ts._moonArchive.calendar }}</template>
				</MkSelect>
			</div>

			<div v-if="tags.length > 0" :class="$style.tagBar">
				<button
					type="button"
					class="_button"
					:class="[$style.tagChip, selectedTagId === '' ? $style.tagChipActive : null]"
					@click="selectedTagId = ''"
				>
					{{ i18n.ts.all }}
				</button>
				<button
					v-for="t in tags"
					:key="t.id"
					type="button"
					class="_button"
					:class="[$style.tagChip, selectedTagId === t.id ? $style.tagChipActive : null]"
					@click="selectedTagId = selectedTagId === t.id ? '' : t.id"
				>
					#{{ t.name }}
				</button>
			</div>

			<div v-if="loading" :class="$style.empty">{{ i18n.ts.loading }}</div>
			<div v-else-if="sessions.length === 0" :class="$style.empty" class="_panel">
				{{ i18n.ts._moonArchive.noSessions }}
			</div>

			<div v-else class="_gaps_m">
				<article v-for="s in sessions" :key="s.id" class="_panel" :class="$style.card">
					<div :class="$style.cardHeader">
						<div :class="$style.cardTitleWrap">
							<span v-if="s.system" :class="$style.badge">{{ s.system }}</span>
							<span :class="$style.statusBadge">{{ statusLabel(s.status) }}</span>
							<span :class="$style.visBadge">{{ visibilityLabel(s.effectiveVisibility) }}</span>
							<MkA :to="`/moon/sessions/${s.id}`" :class="$style.titleLink">
								<h3 :class="$style.title">「{{ s.scenarioTitle }}」</h3>
							</MkA>
						</div>
						<div v-if="isOwnArchive" :class="$style.cardActions">
							<MkButton inline @click="openEditor(s)"><i class="ti ti-pencil"></i> {{ i18n.ts.edit }}</MkButton>
							<MkButton inline danger @click="removeSession(s)"><i class="ti ti-trash"></i></MkButton>
						</div>
					</div>

					<div v-if="s.schedules.length > 0" :class="$style.metaLine">
						<i class="ti ti-calendar"></i>
						<span v-for="sc in s.schedules" :key="sc.id" :class="$style.scheduleChip">
							{{ sc.label ? `${sc.label}: ` : '' }}{{ formatSchedule(sc) }}
						</span>
					</div>

					<div v-if="s.kp || s.skp" :class="$style.metaLine">
						<span v-if="s.kp">KP：{{ s.kp }}</span>
						<span v-if="s.skp">SKP：{{ s.skp }}</span>
					</div>

					<div v-if="s.participants.length > 0" :class="$style.participants">
						<div v-for="(p, i) in s.participants" :key="i">
							{{ p.role ? `${p.role}：` : '' }}{{ [p.pcName, p.plName].filter(Boolean).join('/') }}
						</div>
					</div>

					<div v-if="s.outcome" :class="$style.outcome">{{ s.outcome }}</div>
					<div v-if="s.quote" :class="$style.highlight">{{ s.quote }}</div>
					<p v-if="s.comment" :class="$style.comment">{{ s.comment }}</p>

					<MkFolder v-if="s.spoilerComment">
						<template #label>{{ i18n.ts._moonArchive.spoilerComment }}</template>
						<p :class="$style.comment">{{ s.spoilerComment }}</p>
					</MkFolder>

					<div v-if="s.externalUrls.length > 0" :class="$style.links">
						<a v-for="(u, i) in s.externalUrls" :key="i" :href="u.url" target="_blank" rel="noopener noreferrer" class="_link">
							<i class="ti ti-external-link"></i> {{ u.label || u.url }}
						</a>
					</div>

					<div :class="$style.cardFooter">
						<div :class="$style.tagBar">
							<span v-for="t in s.tags" :key="t.id" :class="$style.tagChip">#{{ t.name }}</span>
						</div>
						<div :class="$style.footerLinks">
							<MkA :to="`/moon/sessions/${s.id}`" class="_link">
								<i class="ti ti-file-text"></i> {{ i18n.ts._moonArchive.openDetailPage }}
							</MkA>
							<MkA v-if="s.noteId" :to="`/notes/${s.noteId}`" class="_link">
								<i class="ti ti-note"></i> {{ i18n.ts._moonArchive.openLinkedNote }}
							</MkA>
						</div>
					</div>
				</article>
			</div>
		</div>

		<div v-else-if="tab === 'templates' && isOwnArchive" class="_gaps_m">
			<div class="_panel" :class="$style.card">
				<div :class="$style.cardHeader">
					<h4 style="margin: 0;">
						{{ editingTemplateId ? i18n.ts._moonArchive.editTemplate : i18n.ts._moonArchive.createTemplate }}
						({{ templates.length }} / {{ MOON_MAX_TEMPLATES }})
					</h4>
					<MkButton v-if="editingTemplateId" inline @click="resetTemplateForm">{{ i18n.ts.cancel }}</MkButton>
				</div>
				<div v-if="!editingTemplateId && templates.length >= MOON_MAX_TEMPLATES" :class="$style.limitNote">
					{{ i18n.ts._moonArchive.templateLimitReached }}
				</div>
				<div v-else class="_gaps_s">
					<div :class="$style.grid2">
						<MkInput v-model="newTemplateName" placeholder="例: CoC6 秘匿HOあり">
							<template #label>{{ i18n.ts.name }}</template>
						</MkInput>
						<MkInput v-model="newTemplateSystem" placeholder="CoC6">
							<template #label>{{ i18n.ts._moonArchive.system }}</template>
						</MkInput>
					</div>
					<MkInput v-model="newTemplateRoles" placeholder="HO1, HO2, HO3, HO4">
						<template #label>{{ i18n.ts._moonArchive.defaultRoles }}</template>
					</MkInput>
					<MkSwitch v-model="newTemplateIsDefault">
						<template #label>{{ i18n.ts._moonArchive.setAsDefaultTemplate }}</template>
					</MkSwitch>
					<MkTextarea v-model="newTemplateFormat">
						<template #label>{{ i18n.ts._moonArchive.formatTemplate }}</template>
					</MkTextarea>
					<MkFolder :defaultOpen="true">
						<template #label>{{ i18n.ts._moonArchive.templateVariablesTitle }}</template>
						<div :class="$style.varGuide">
							<div v-for="v in MOON_TEMPLATE_VARIABLES" :key="v.token" :class="$style.varRow">
								<button type="button" class="_button" :class="$style.varToken" @click="insertVariable(v.token)">
									{{ v.token }}
								</button>
								<span :class="$style.varDesc">{{ i18n.ts._moonArchive[v.key] }}</span>
							</div>
						</div>
					</MkFolder>
					<div>
						<MkButton primary :disabled="templateSaving" @click="saveTemplate">
							<i class="ti" :class="editingTemplateId ? 'ti-check' : 'ti-plus'"></i>
							{{ editingTemplateId ? i18n.ts.update : i18n.ts.create }}
						</MkButton>
					</div>
				</div>
			</div>

			<div v-for="tpl in templates" :key="tpl.id" class="_panel" :class="$style.card">
				<div :class="$style.cardHeader">
					<div :class="$style.cardTitleWrap">
						<strong>{{ tpl.name }}</strong>
						<span v-if="tpl.defaultSystem" :class="$style.badge">{{ tpl.defaultSystem }}</span>
						<span v-if="tpl.isDefault" :class="$style.defaultBadge">{{ i18n.ts.default }}</span>
					</div>
					<div :class="$style.cardActions">
						<MkSwitch :modelValue="tpl.isDefault" @update:modelValue="val => toggleDefaultTemplate(tpl, Boolean(val))">
							<template #label>{{ i18n.ts._moonArchive.defaultToggleLabel }}</template>
						</MkSwitch>
						<MkButton inline @click="startEditTemplate(tpl)"><i class="ti ti-pencil"></i> {{ i18n.ts.edit }}</MkButton>
						<MkButton inline danger @click="deleteTemplate(tpl.id)"><i class="ti ti-trash"></i></MkButton>
					</div>
				</div>
				<pre :class="$style.preview">{{ tpl.formatTemplate }}</pre>
			</div>
		</div>

		<div v-else-if="tab === 'manage' && isOwnArchive" class="_gaps_m">
			<div class="_panel" :class="$style.card">
				<h4>{{ i18n.ts._moonArchive.calendarsTitle }} ({{ calendars.length }} / 2)</h4>
				<div class="_gaps_s">
					<div v-for="cal in calendars" :key="cal.id" :class="$style.manageRow">
						<span><strong>{{ cal.name }}</strong> ({{ visibilityLabel(cal.visibility) }})</span>
						<MkButton inline danger @click="deleteCalendar(cal.id)"><i class="ti ti-trash"></i></MkButton>
					</div>
					<div v-if="calendars.length < 2" :class="$style.filters">
						<MkInput v-model="newCalendarName" placeholder="公開用カレンダー" style="flex: 1;">
							<template #label>{{ i18n.ts.name }}</template>
						</MkInput>
						<MkSelect v-model="newCalendarVisibility" :items="calVisDef">
							<template #label>{{ i18n.ts._moonArchive.visibility }}</template>
						</MkSelect>
						<MkButton primary style="align-self: flex-end;" @click="createCalendar"><i class="ti ti-plus"></i> {{ i18n.ts.add }}</MkButton>
					</div>
				</div>
			</div>

			<div class="_panel" :class="$style.card">
				<h4>{{ i18n.ts._moonArchive.tags }}</h4>
				<div class="_gaps_s">
					<div :class="$style.filters">
						<MkInput v-model="newTagName" placeholder="CoC6 / 自陣名など" style="flex: 1;">
							<template #label>{{ i18n.ts._moonArchive.newTagName }}</template>
						</MkInput>
						<MkButton primary style="align-self: flex-end;" @click="createTag"><i class="ti ti-plus"></i> {{ i18n.ts.add }}</MkButton>
					</div>
					<div :class="$style.tagBar">
						<div v-for="t in tags" :key="t.id" :class="$style.tagManageItem">
							<span>#{{ t.name }}</span>
							<button type="button" class="_button" @click="deleteTag(t.id)"><i class="ti ti-x"></i></button>
						</div>
					</div>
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
import MkTextarea from '@/components/MkTextarea.vue';
import MkSelect from '@/components/MkSelect.vue';
import MkSwitch from '@/components/MkSwitch.vue';
import MkFolder from '@/components/MkFolder.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { definePage } from '@/page.js';
import { useMkSelect } from '@/composables/use-mkselect.js';
import {
	DEFAULT_MOON_REPORT_TEMPLATE,
	MOON_MAX_TEMPLATES,
	MOON_TEMPLATE_VARIABLES,
} from './types.js';
import type {
	MoonArchiveVisibility,
	MoonPackedCalendar,
	MoonPackedSchedule,
	MoonPackedSession,
	MoonPackedTag,
	MoonPackedTemplate,
	MoonSessionStatus,
} from './types.js';

const props = defineProps<{
	username?: string;
}>();

const isOwnArchive = computed(() => $i != null && (!props.username || props.username.toLowerCase() === $i.username.toLowerCase()));

const tab = ref('sessions');
const loading = ref(false);
const sessions = ref<MoonPackedSession[]>([]);
const tags = ref<MoonPackedTag[]>([]);
const calendars = ref<MoonPackedCalendar[]>([]);
const templates = ref<MoonPackedTemplate[]>([]);
const clips = ref<Misskey.entities.Clip[]>([]);

const searchQuery = ref('');
const selectedTagId = ref('');

const { model: statusFilter, def: statusFilterDef } = useMkSelect({
	items: [
		{ label: i18n.ts.all, value: '' as '' | MoonSessionStatus },
		{ label: i18n.ts._moonArchive.statusDone, value: 'done' as '' | MoonSessionStatus },
		{ label: i18n.ts._moonArchive.statusPlanned, value: 'planned' as '' | MoonSessionStatus },
		{ label: i18n.ts._moonArchive.statusOngoing, value: 'ongoing' as '' | MoonSessionStatus },
		{ label: i18n.ts._moonArchive.statusWant, value: 'want' as '' | MoonSessionStatus },
		{ label: i18n.ts._moonArchive.statusCanceled, value: 'canceled' as '' | MoonSessionStatus },
	],
	initialValue: '' as '' | MoonSessionStatus,
});

const { model: calendarFilter, def: calendarFilterDef } = useMkSelect({
	items: computed(() => [
		{ label: i18n.ts.all, value: '' },
		...calendars.value.map(c => ({ label: c.name, value: c.id })),
	]),
	initialValue: '' as string,
});

// Template / Tag / Calendar forms
const editingTemplateId = ref<string | null>(null);
const templateSaving = ref(false);
const newTemplateName = ref('');
const newTemplateSystem = ref('CoC6');
const newTemplateRoles = ref('HO1, HO2');
const newTemplateFormat = ref(DEFAULT_MOON_REPORT_TEMPLATE);
const newTemplateIsDefault = ref(false);

const newTagName = ref('');
const newCalendarName = ref('');
const { model: newCalendarVisibility, def: calVisDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.visibilityLocal, value: 'local' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityPublic, value: 'public' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityPrivate, value: 'private' as MoonArchiveVisibility },
	],
	initialValue: 'local' as MoonArchiveVisibility,
});

function statusLabel(st: MoonSessionStatus): string {
	switch (st) {
		case 'done': return i18n.ts._moonArchive.statusDone;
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

function formatSchedule(sc: MoonPackedSchedule): string {
	const start = new Date(sc.startAt);
	const dateFmt = new Intl.DateTimeFormat(undefined, sc.allDay
		? { year: 'numeric', month: '2-digit', day: '2-digit' }
		: { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
	if (!sc.endAt) return dateFmt.format(start);
	const end = new Date(sc.endAt);
	const endFmt = new Intl.DateTimeFormat(undefined, sc.allDay
		? { year: 'numeric', month: '2-digit', day: '2-digit' }
		: { hour: '2-digit', minute: '2-digit' });
	return `${dateFmt.format(start)}〜${endFmt.format(end)}`;
}

async function fetchSessions() {
	loading.value = true;
	try {
		const params: Record<string, any> = {};
		if (props.username) params.username = props.username;
		if (statusFilter.value) params.status = statusFilter.value;
		if (calendarFilter.value) params.calendarId = calendarFilter.value;
		if (selectedTagId.value) params.tagId = selectedTagId.value;
		if (searchQuery.value.trim()) params.query = searchQuery.value.trim();
		sessions.value = await (misskeyApi as any)('moon/archive/sessions/list', params) as MoonPackedSession[];
	} finally {
		loading.value = false;
	}
}

async function fetchTemplates() {
	if (!isOwnArchive.value) return;
	templates.value = await (misskeyApi as any)('moon/archive/templates/list', {}) as MoonPackedTemplate[];
}

async function fetchMeta() {
	const target = props.username ? { username: props.username } : {};
	calendars.value = await (misskeyApi as any)('moon/archive/calendars/list', target) as MoonPackedCalendar[];
	if ($i) {
		tags.value = await (misskeyApi as any)('moon/archive/tags/list', {}) as MoonPackedTag[];
	}
	if (isOwnArchive.value) {
		await fetchTemplates();
		clips.value = await misskeyApi('clips/list', {});
	}
}

watch([statusFilter, calendarFilter, selectedTagId, searchQuery], () => {
	fetchSessions();
});

onMounted(async () => {
	await fetchMeta();
	await fetchSessions();
});

async function openEditor(session?: MoonPackedSession) {
	const { dispose } = await os.popupAsyncWithDialog(import('./session-editor-dialog.vue').then(x => x.default), {
		session: session ?? null,
		tags: tags.value,
		calendars: calendars.value,
		templates: templates.value,
		clips: clips.value,
	}, {
		saved: () => {
			fetchSessions();
		},
		closed: () => dispose(),
	});
}

async function removeSession(session: MoonPackedSession) {
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.tsx.removeAreYouSure({ x: session.scenarioTitle }),
	});
	if (canceled) return;
	await (misskeyApi as any)('moon/archive/sessions/delete', { id: session.id });
	sessions.value = sessions.value.filter(s => s.id !== session.id);
}

function insertVariable(token: string) {
	newTemplateFormat.value = newTemplateFormat.value
		? `${newTemplateFormat.value}${newTemplateFormat.value.endsWith('\n') ? '' : '\n'}${token}`
		: token;
}

function resetTemplateForm() {
	editingTemplateId.value = null;
	newTemplateName.value = '';
	newTemplateSystem.value = 'CoC6';
	newTemplateRoles.value = 'HO1, HO2';
	newTemplateFormat.value = DEFAULT_MOON_REPORT_TEMPLATE;
	newTemplateIsDefault.value = false;
}

function startEditTemplate(tpl: MoonPackedTemplate) {
	editingTemplateId.value = tpl.id;
	newTemplateName.value = tpl.name;
	newTemplateSystem.value = tpl.defaultSystem;
	newTemplateRoles.value = tpl.defaultRoles.join(', ');
	newTemplateFormat.value = tpl.formatTemplate;
	newTemplateIsDefault.value = tpl.isDefault;
}

async function saveTemplate() {
	if (!newTemplateName.value.trim()) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.templateNameRequired });
		return;
	}
	templateSaving.value = true;
	try {
		const roles = newTemplateRoles.value.split(',').map(x => x.trim()).filter(Boolean);
		if (editingTemplateId.value) {
			await (misskeyApi as any)('moon/archive/templates/update', {
				id: editingTemplateId.value,
				name: newTemplateName.value.trim(),
				defaultSystem: newTemplateSystem.value.trim(),
				defaultRoles: roles,
				formatTemplate: newTemplateFormat.value,
				isDefault: newTemplateIsDefault.value,
			});
		} else {
			await (misskeyApi as any)('moon/archive/templates/create', {
				name: newTemplateName.value.trim(),
				defaultSystem: newTemplateSystem.value.trim(),
				defaultRoles: roles,
				formatTemplate: newTemplateFormat.value,
				isDefault: newTemplateIsDefault.value,
			});
		}
		await fetchTemplates();
		resetTemplateForm();
		os.success();
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	} finally {
		templateSaving.value = false;
	}
}

async function toggleDefaultTemplate(tpl: MoonPackedTemplate, nextDefault: boolean) {
	try {
		await (misskeyApi as any)('moon/archive/templates/update', {
			id: tpl.id,
			isDefault: nextDefault,
		});
		await fetchTemplates();
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function deleteTemplate(id: string) {
	try {
		await (misskeyApi as any)('moon/archive/templates/delete', { id });
		templates.value = templates.value.filter(t => t.id !== id);
		if (editingTemplateId.value === id) resetTemplateForm();
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function createCalendar() {
	if (!newCalendarName.value.trim()) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.calendarNameRequired });
		return;
	}
	try {
		const created = await (misskeyApi as any)('moon/archive/calendars/create', {
			name: newCalendarName.value.trim(),
			visibility: newCalendarVisibility.value,
		}) as MoonPackedCalendar;
		calendars.value = [...calendars.value, created];
		newCalendarName.value = '';
		os.success();
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function deleteCalendar(id: string) {
	try {
		await (misskeyApi as any)('moon/archive/calendars/delete', { id });
		calendars.value = calendars.value.filter(c => c.id !== id);
		if (calendarFilter.value === id) calendarFilter.value = '';
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function createTag() {
	if (!newTagName.value.trim()) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.tagNameRequired });
		return;
	}
	try {
		const created = await (misskeyApi as any)('moon/archive/tags/create', {
			name: newTagName.value.trim(),
		}) as MoonPackedTag;
		tags.value = [...tags.value, created];
		newTagName.value = '';
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function deleteTag(id: string) {
	try {
		await (misskeyApi as any)('moon/archive/tags/delete', { id });
		tags.value = tags.value.filter(t => t.id !== id);
		if (selectedTagId.value === id) selectedTagId.value = '';
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

const headerActions = computed(() => isOwnArchive.value ? [{
	icon: 'ti ti-plus',
	text: i18n.ts._moonArchive.newSession,
	highlighted: true,
	handler: () => openEditor(),
}] : []);

const headerTabs = computed(() => [
	{ key: 'sessions', title: i18n.ts._moonArchive.sessionsTab, icon: 'ti ti-notebook' },
	...(isOwnArchive.value ? [
		{ key: 'templates', title: i18n.ts._moonArchive.templatesTab, icon: 'ti ti-template' },
		{ key: 'manage', title: i18n.ts._moonArchive.manageTab, icon: 'ti ti-tags' },
	] : []),
]);

definePage(() => ({
	title: props.username ? `@${props.username} - ${i18n.ts._moonArchive.title}` : i18n.ts._moonArchive.title,
	icon: 'ti ti-notebook',
}));
</script>

<style lang="scss" module>
.filters {
	display: flex;
	gap: 10px;
	flex-wrap: wrap;
	align-items: flex-end;
}

.grid2 {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
	gap: 10px;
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
}

.tagChipActive {
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	border-color: var(--MI_THEME-accent);
}

.tagManageItem {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 4px 10px;
	border-radius: 999px;
	border: 1px solid var(--MI_THEME-divider);
	font-size: 0.85em;
}

.empty {
	padding: 32px;
	text-align: center;
	opacity: 0.75;
	border-radius: 12px;
}

.card {
	padding: 16px;
	border-radius: 12px;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.cardHeader {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 10px;
	flex-wrap: wrap;
}

.cardTitleWrap {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
}

.titleLink {
	color: inherit;
	text-decoration: none;

	&:hover {
		text-decoration: underline;
	}
}

.title {
	margin: 0;
	font-size: 1.05em;
}

.badge, .statusBadge, .visBadge, .defaultBadge {
	font-size: 0.75em;
	padding: 2px 8px;
	border-radius: 999px;
	background: var(--MI_THEME-accentedBg);
}

.defaultBadge {
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
}

.visBadge {
	opacity: 0.75;
}

.cardActions {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
}

.metaLine {
	display: flex;
	flex-wrap: wrap;
	gap: 12px;
	font-size: 0.9em;
	opacity: 0.85;
}

.scheduleChip {
	padding: 2px 8px;
	border-radius: 6px;
	background: var(--MI_THEME-bg);
}

.participants {
	font-size: 0.9em;
	padding: 8px 12px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.outcome {
	font-weight: 600;
}

.highlight {
	padding: 8px 12px;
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
	font-size: 0.9em;
}

.cardFooter {
	display: flex;
	justify-content: space-between;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
	padding-top: 6px;
	border-top: 1px solid var(--MI_THEME-divider);
}

.footerLinks {
	display: flex;
	gap: 14px;
	align-items: center;
}

.manageRow {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 8px 12px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
}

.preview {
	white-space: pre-wrap;
	word-break: break-word;
	padding: 10px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	font-family: inherit;
	font-size: 0.85em;
	margin: 0;
}

.varGuide {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.varRow {
	display: flex;
	align-items: center;
	gap: 10px;
	flex-wrap: wrap;
}

.varToken {
	font-family: monospace;
	font-size: 0.85em;
	padding: 2px 8px;
	border-radius: 6px;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
}

.varDesc {
	font-size: 0.85em;
	opacity: 0.88;
}

.limitNote {
	font-size: 0.9em;
	opacity: 0.8;
}
</style>
