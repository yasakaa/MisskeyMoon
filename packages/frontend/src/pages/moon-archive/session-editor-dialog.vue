<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MkWindow
	ref="windowEl"
	:initialWidth="680"
	:initialHeight="760"
	:canResize="true"
	@close="windowEl?.close()"
	@closed="emit('closed')"
>
	<template #header>{{ props.session ? i18n.ts._moonArchive.editSession : i18n.ts._moonArchive.newSession }}</template>

	<div :class="$style.root">
		<div :class="$style.body" class="_gaps_m">
			<div :class="$style.row">
				<MkSelect v-model="selectedTemplateId" :items="templateSelectDef" style="flex: 1;">
					<template #label>{{ i18n.ts._moonArchive.applyTemplate }}</template>
				</MkSelect>
			</div>

			<div :class="$style.grid2">
				<MkInput v-model="system" placeholder="CoC6">
					<template #label>{{ i18n.ts._moonArchive.system }}</template>
				</MkInput>
				<MkInput v-model="scenarioTitle" required>
					<template #label>{{ i18n.ts._moonArchive.scenarioTitle }}</template>
				</MkInput>
			</div>

			<div :class="$style.grid3">
				<MkSelect v-model="status" :items="statusSelectDef">
					<template #label>{{ i18n.ts._moonArchive.status }}</template>
				</MkSelect>
				<MkSelect v-model="visibility" :items="visibilitySelectDef">
					<template #label>{{ i18n.ts._moonArchive.visibility }}</template>
				</MkSelect>
				<MkSelect v-model="calendarId" :items="calendarSelectDef">
					<template #label>{{ i18n.ts._moonArchive.calendar }}</template>
				</MkSelect>
			</div>

			<div :class="$style.grid2">
				<MkInput v-model="kp">
					<template #label>KP / GM</template>
				</MkInput>
				<MkInput v-model="skp">
					<template #label>SKP / Sub-GM</template>
				</MkInput>
			</div>

			<MkFolder :defaultOpen="true">
				<template #label>{{ i18n.ts._moonArchive.participants }} ({{ participants.length }})</template>
				<div class="_gaps_s">
					<div v-for="(p, idx) in participants" :key="idx" :class="$style.participantRow">
						<MkInput v-model="p.role" placeholder="HO壱" style="width: 110px;"/>
						<MkInput v-model="p.pcName" placeholder="PC" style="flex: 1;"/>
						<MkInput v-model="p.plName" placeholder="PL" style="flex: 1;"/>
						<MkButton inline :disabled="idx === 0" @click="moveParticipant(idx, -1)"><i class="ti ti-arrow-up"></i></MkButton>
						<MkButton inline :disabled="idx === participants.length - 1" @click="moveParticipant(idx, 1)"><i class="ti ti-arrow-down"></i></MkButton>
						<MkButton inline danger @click="removeParticipant(idx)"><i class="ti ti-trash"></i></MkButton>
					</div>
					<div>
						<MkButton inline @click="addParticipant"><i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addParticipant }}</MkButton>
					</div>
				</div>
			</MkFolder>

			<MkFolder :defaultOpen="schedules.length > 0">
				<template #label>{{ i18n.ts._moonArchive.schedules }} ({{ schedules.length }})</template>
				<div class="_gaps_s">
					<div v-for="(sc, idx) in schedules" :key="idx" :class="$style.scheduleCard" class="_panel">
						<div :class="$style.grid2">
							<MkInput v-model="sc.label" placeholder="Day1">
								<template #label>{{ i18n.ts._moonArchive.scheduleLabel }}</template>
							</MkInput>
							<MkSwitch v-model="sc.allDay" style="align-self: flex-end;">
								<template #label>{{ i18n.ts._moonArchive.allDay }}</template>
							</MkSwitch>
						</div>
						<div :class="$style.grid2">
							<MkInput v-model="sc.startLocal" :type="sc.allDay ? 'date' : 'datetime-local'">
								<template #label>{{ i18n.ts._moonArchive.startAt }}</template>
							</MkInput>
							<MkInput v-model="sc.endLocal" :type="sc.allDay ? 'date' : 'datetime-local'">
								<template #label>{{ i18n.ts._moonArchive.endAt }}</template>
							</MkInput>
						</div>
						<div>
							<MkButton inline danger @click="schedules.splice(idx, 1)"><i class="ti ti-trash"></i> {{ i18n.ts.delete }}</MkButton>
						</div>
					</div>
					<div>
						<MkButton inline @click="addSchedule"><i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addSchedule }}</MkButton>
					</div>
				</div>
			</MkFolder>

			<MkInput v-model="outcome" placeholder="例: 8生還、4ロスト、4消息不明">
				<template #label>{{ i18n.ts._moonArchive.outcome }}</template>
			</MkInput>

			<MkInput v-model="quote" :placeholder="i18n.ts._moonArchive.highlightPlaceholder">
				<template #label>{{ i18n.ts._moonArchive.highlightText }}</template>
			</MkInput>

			<MkTextarea v-model="comment">
				<template #label>{{ i18n.ts._moonArchive.comment }}</template>
			</MkTextarea>

			<MkFolder>
				<template #label>{{ i18n.ts._moonArchive.spoilerAndMemo }}</template>
				<div class="_gaps_s">
					<MkTextarea v-model="spoilerComment">
						<template #label>{{ i18n.ts._moonArchive.spoilerComment }}</template>
					</MkTextarea>
					<MkTextarea v-model="memo">
						<template #label>{{ i18n.ts._moonArchive.privateMemo }}</template>
					</MkTextarea>
				</div>
			</MkFolder>

			<MkFolder :defaultOpen="externalUrls.length > 0">
				<template #label>{{ i18n.ts._moonArchive.externalUrls }} ({{ externalUrls.length }})</template>
				<div class="_gaps_s">
					<div v-for="(u, idx) in externalUrls" :key="idx" :class="$style.participantRow">
						<MkInput v-model="u.label" placeholder="Notion等" style="width: 140px;"/>
						<MkInput v-model="u.url" placeholder="https://..." style="flex: 1;"/>
						<MkButton inline danger @click="externalUrls.splice(idx, 1)"><i class="ti ti-trash"></i></MkButton>
					</div>
					<div>
						<MkButton inline @click="externalUrls.push({ label: '', url: '' })"><i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addUrl }}</MkButton>
					</div>
				</div>
			</MkFolder>

			<div v-if="tags.length > 0">
				<div :class="$style.fieldLabel">{{ i18n.ts._moonArchive.tags }}</div>
				<div :class="$style.tagList">
					<button
						v-for="tag in tags"
						:key="tag.id"
						type="button"
						class="_button"
						:class="[$style.tagChip, selectedTagIds.includes(tag.id) ? $style.tagChipActive : null]"
						@click="toggleTag(tag.id)"
					>
						#{{ tag.name }}
					</button>
				</div>
			</div>

			<MkFolder :defaultOpen="true">
				<template #label>{{ i18n.ts._moonArchive.notePublishSection }}</template>
				<div class="_gaps_s">
					<div :class="$style.grid2">
						<MkSelect v-model="noteVisibility" :items="noteVisibilitySelectDef">
							<template #label>{{ i18n.ts._moonArchive.noteVisibility }}</template>
						</MkSelect>
						<MkSelect v-model="clipId" :items="clipSelectDef">
							<template #label>{{ i18n.ts._moonArchive.autoClip }}</template>
						</MkSelect>
					</div>
					<MkSwitch v-model="noteLocalOnly">
						<template #label>{{ i18n.ts._moonArchive.noteLocalOnlyLabel }}</template>
						<template #caption>{{ i18n.ts._moonArchive.noteLocalOnlyCaption }}</template>
					</MkSwitch>
					<MkSwitch v-model="includeSessionUrl">
						<template #label>{{ i18n.ts._moonArchive.includeSessionUrlLabel }}</template>
						<template v-if="visibility === 'private'" #caption>{{ i18n.ts._moonArchive.includeSessionUrlPrivateHint }}</template>
					</MkSwitch>
					<MkInput v-model="noteCw" placeholder="任意">
						<template #label>CW</template>
					</MkInput>
					<MkSwitch v-model="useCustomPostText">
						<template #label>{{ i18n.ts._moonArchive.customizePostText }}</template>
					</MkSwitch>
					<MkTextarea v-if="useCustomPostText" v-model="customPostText">
						<template #label>{{ i18n.ts._moonArchive.postPreview }}</template>
					</MkTextarea>
					<pre v-else :class="$style.preview">{{ renderedPreview }}</pre>
				</div>
			</MkFolder>
		</div>

		<div :class="$style.footer">
			<MkButton :disabled="saving" @click="saveOnly">{{ i18n.ts._moonArchive.saveOnly }}</MkButton>
			<MkButton primary :disabled="saving" @click="saveAndPost">{{ i18n.ts._moonArchive.saveAndPost }}</MkButton>
		</div>
	</div>
</MkWindow>
</template>

<script lang="ts" setup>
import { computed, ref, useTemplateRef, watch } from 'vue';
import type * as Misskey from 'misskey-js';
import MkWindow from '@/components/MkWindow.vue';
import MkButton from '@/components/MkButton.vue';
import MkInput from '@/components/MkInput.vue';
import MkTextarea from '@/components/MkTextarea.vue';
import MkSelect from '@/components/MkSelect.vue';
import MkSwitch from '@/components/MkSwitch.vue';
import MkFolder from '@/components/MkFolder.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { i18n } from '@/i18n.js';
import { useMkSelect } from '@/composables/use-mkselect.js';
import {
	DEFAULT_MOON_REPORT_TEMPLATE,
	renderMoonReportPreview,
} from './types.js';
import type {
	MoonArchiveVisibility,
	MoonExternalUrl,
	MoonPackedCalendar,
	MoonPackedSession,
	MoonPackedTag,
	MoonPackedTemplate,
	MoonSessionParticipant,
	MoonSessionStatus,
} from './types.js';

const props = defineProps<{
	session?: MoonPackedSession | null;
	tags: MoonPackedTag[];
	calendars: MoonPackedCalendar[];
	templates: MoonPackedTemplate[];
	clips: Misskey.entities.Clip[];
}>();

const emit = defineEmits<{
	(ev: 'saved', session: MoonPackedSession): void;
	(ev: 'closed'): void;
}>();

const windowEl = useTemplateRef('windowEl');
const saving = ref(false);

function toLocalInput(iso: string | null, allDay: boolean): string {
	if (!iso) return '';
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	const pad = (n: number) => String(n).padStart(2, '0');
	const datePart = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	if (allDay) return datePart;
	return `${datePart}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(val: string, allDay: boolean): string | null {
	if (!val.trim()) return null;
	const d = allDay ? new Date(`${val}T00:00:00`) : new Date(val);
	if (Number.isNaN(d.getTime())) return null;
	return d.toISOString();
}

const defaultTemplate = !props.session ? props.templates.find(t => t.isDefault) ?? null : null;

const system = ref(props.session?.system ?? defaultTemplate?.defaultSystem ?? 'CoC6');
const scenarioTitle = ref(props.session?.scenarioTitle ?? '');
const kp = ref(props.session?.kp ?? '');
const skp = ref(props.session?.skp ?? '');
const participants = ref<MoonSessionParticipant[]>(
	props.session?.participants.length
		? props.session.participants.map(p => ({ ...p }))
		: defaultTemplate?.defaultRoles.length
			? defaultTemplate.defaultRoles.map(role => ({ role, pcName: '', plName: '' }))
			: [{ role: 'HO1', pcName: '', plName: '' }],
);
const schedules = ref(
	(props.session?.schedules ?? []).map(sc => ({
		label: sc.label ?? '',
		startLocal: toLocalInput(sc.startAt, sc.allDay),
		endLocal: toLocalInput(sc.endAt, sc.allDay),
		allDay: sc.allDay,
	})),
);
const outcome = ref(props.session?.outcome ?? '');
const quote = ref(props.session?.quote ?? '');
const comment = ref(props.session?.comment ?? '');
const spoilerComment = ref(props.session?.spoilerComment ?? '');
const memo = ref(props.session?.memo ?? '');
const externalUrls = ref<MoonExternalUrl[]>(
	(props.session?.externalUrls ?? []).map(u => ({ ...u })),
);
const selectedTagIds = ref<string[]>((props.session?.tags ?? []).map(t => t.id));
const activeFormatTemplate = ref(defaultTemplate?.formatTemplate || DEFAULT_MOON_REPORT_TEMPLATE);

const { model: selectedTemplateId, def: templateSelectDef } = useMkSelect({
	items: computed(() => [
		{ label: i18n.ts._moonArchive.defaultTemplate, value: '' },
		...props.templates.map(t => ({
			label: t.isDefault ? `${t.name} (${i18n.ts.default})` : t.name,
			value: t.id,
		})),
	]),
	initialValue: (defaultTemplate?.id ?? '') as string,
});

const { model: status, def: statusSelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.statusDone, value: 'done' as MoonSessionStatus },
		{ label: i18n.ts._moonArchive.statusPlanned, value: 'planned' as MoonSessionStatus },
		{ label: i18n.ts._moonArchive.statusOngoing, value: 'ongoing' as MoonSessionStatus },
		{ label: i18n.ts._moonArchive.statusWant, value: 'want' as MoonSessionStatus },
		{ label: i18n.ts._moonArchive.statusCanceled, value: 'canceled' as MoonSessionStatus },
	],
	initialValue: (props.session?.status ?? 'done') as MoonSessionStatus,
});

const { model: visibility, def: visibilitySelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.visibilityLocal, value: 'local' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityPublic, value: 'public' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityPrivate, value: 'private' as MoonArchiveVisibility },
	],
	initialValue: (props.session?.visibility ?? defaultTemplate?.defaultVisibility ?? 'local') as MoonArchiveVisibility,
});

const { model: calendarId, def: calendarSelectDef } = useMkSelect({
	items: computed(() => [
		{ label: i18n.ts._moonArchive.noCalendar, value: '' },
		...props.calendars.map(c => ({ label: c.name, value: c.id })),
	]),
	initialValue: props.session?.calendarId ?? '',
});

const { model: noteVisibility, def: noteVisibilitySelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts._visibility.public, value: 'public' as 'public' | 'home' | 'followers' | 'specified' },
		{ label: i18n.ts._visibility.home, value: 'home' as 'public' | 'home' | 'followers' | 'specified' },
		{ label: i18n.ts._visibility.followers, value: 'followers' as 'public' | 'home' | 'followers' | 'specified' },
		{ label: i18n.ts._visibility.specified, value: 'specified' as 'public' | 'home' | 'followers' | 'specified' },
	],
	initialValue: 'public' as 'public' | 'home' | 'followers' | 'specified',
});

const { model: clipId, def: clipSelectDef } = useMkSelect({
	items: computed(() => [
		{ label: i18n.ts.none, value: '' },
		...props.clips.map(c => ({ label: c.name, value: c.id })),
	]),
	initialValue: props.session?.clipId ?? defaultTemplate?.defaultClipId ?? '',
});

const noteLocalOnly = ref(false);
const includeSessionUrl = ref((props.session?.visibility ?? defaultTemplate?.defaultVisibility ?? 'local') !== 'private');
const noteCw = ref('');
const useCustomPostText = ref(false);
const customPostText = ref('');

const previewSessionUrl = computed(() => {
	if (!includeSessionUrl.value) return null;
	const idPart = props.session?.id ?? '<ID>';
	return `${window.location.origin}/moon/sessions/${idPart}`;
});

const renderedPreview = computed(() => renderMoonReportPreview({
	system: system.value,
	scenarioTitle: scenarioTitle.value,
	kp: kp.value,
	skp: skp.value,
	participants: participants.value,
	outcome: outcome.value,
	quote: quote.value,
	comment: comment.value,
	externalUrls: externalUrls.value,
	sessionUrl: previewSessionUrl.value,
}, activeFormatTemplate.value));

watch(selectedTemplateId, (newId) => {
	if (!newId) {
		activeFormatTemplate.value = DEFAULT_MOON_REPORT_TEMPLATE;
		return;
	}
	const tpl = props.templates.find(t => t.id === newId);
	if (!tpl) return;
	if (tpl.defaultSystem) system.value = tpl.defaultSystem;
	activeFormatTemplate.value = tpl.formatTemplate || DEFAULT_MOON_REPORT_TEMPLATE;
	visibility.value = tpl.defaultVisibility;
	if (tpl.defaultClipId) clipId.value = tpl.defaultClipId;
	if (tpl.defaultRoles.length > 0 && participants.value.every(p => !p.pcName && !p.plName)) {
		participants.value = tpl.defaultRoles.map(role => ({ role, pcName: '', plName: '' }));
	}
});

watch(useCustomPostText, (enabled) => {
	if (enabled && !customPostText.value.trim()) {
		customPostText.value = renderedPreview.value;
	}
});

function addParticipant() {
	participants.value.push({ role: `HO${participants.value.length + 1}`, pcName: '', plName: '' });
}

function removeParticipant(idx: number) {
	participants.value.splice(idx, 1);
}

function moveParticipant(idx: number, delta: number) {
	const target = idx + delta;
	if (target < 0 || target >= participants.value.length) return;
	const list = [...participants.value];
	[list[idx], list[target]] = [list[target], list[idx]];
	participants.value = list;
}

function addSchedule() {
	schedules.value.push({ label: '', startLocal: '', endLocal: '', allDay: false });
}

function toggleTag(id: string) {
	if (selectedTagIds.value.includes(id)) {
		selectedTagIds.value = selectedTagIds.value.filter(x => x !== id);
	} else {
		selectedTagIds.value = [...selectedTagIds.value, id];
	}
}

function buildPayload() {
	const parsedSchedules = schedules.value
		.map(sc => {
			const startAt = fromLocalInput(sc.startLocal, sc.allDay);
			if (!startAt) return null;
			return {
				label: sc.label.trim() || null,
				startAt,
				endAt: fromLocalInput(sc.endLocal, sc.allDay),
				allDay: sc.allDay,
			};
		})
		.filter((x): x is NonNullable<typeof x> => x != null);

	return {
		calendarId: calendarId.value || null,
		visibility: visibility.value,
		status: status.value,
		system: system.value,
		scenarioTitle: scenarioTitle.value.trim(),
		kp: kp.value.trim() || null,
		skp: skp.value.trim() || null,
		participants: participants.value,
		outcome: outcome.value.trim() || null,
		quote: quote.value.trim() || null,
		comment: comment.value.trim() || null,
		spoilerComment: spoilerComment.value.trim() || null,
		memo: memo.value.trim() || null,
		externalUrls: externalUrls.value.filter(u => u.url.trim().length > 0),
		clipId: clipId.value || null,
		tagIds: selectedTagIds.value,
		schedules: parsedSchedules,
	};
}

async function saveRecord(): Promise<MoonPackedSession | null> {
	if (!scenarioTitle.value.trim()) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.scenarioTitleRequired });
		return null;
	}
	const payload = buildPayload();
	if (props.session) {
		return await (misskeyApi as any)('moon/archive/sessions/update', {
			id: props.session.id,
			...payload,
		}) as MoonPackedSession;
	}
	return await (misskeyApi as any)('moon/archive/sessions/create', payload) as MoonPackedSession;
}

async function saveOnly() {
	saving.value = true;
	try {
		const saved = await saveRecord();
		if (!saved) return;
		emit('saved', saved);
		windowEl.value?.close();
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	} finally {
		saving.value = false;
	}
}

async function saveAndPost() {
	saving.value = true;
	try {
		const saved = await saveRecord();
		if (!saved) return;
		const postRes = await (misskeyApi as any)('moon/archive/sessions/post-note', {
			sessionId: saved.id,
			templateId: selectedTemplateId.value || null,
			customText: useCustomPostText.value ? customPostText.value : null,
			cw: noteCw.value.trim() || null,
			visibility: noteVisibility.value,
			localOnly: noteLocalOnly.value,
			clipId: clipId.value || null,
			includeSessionUrl: includeSessionUrl.value,
		}) as { noteId: string; session: MoonPackedSession };
		emit('saved', postRes.session);
		os.success();
		windowEl.value?.close();
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	} finally {
		saving.value = false;
	}
}
</script>

<style lang="scss" module>
.root {
	display: flex;
	flex-direction: column;
	min-height: 100%;
}

.body {
	flex: 1;
	padding: 20px;
}

.row {
	display: flex;
	gap: 8px;
	align-items: flex-end;
}

.grid2 {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
	gap: 10px;
}

.grid3 {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
	gap: 10px;
}

.participantRow {
	display: flex;
	gap: 6px;
	align-items: center;
	flex-wrap: wrap;
}

.scheduleCard {
	padding: 10px;
	border-radius: 8px;
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.fieldLabel {
	font-size: 0.85em;
	opacity: 0.8;
	margin-bottom: 6px;
}

.tagList {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.tagChip {
	padding: 4px 10px;
	border-radius: 999px;
	border: 1px solid var(--MI_THEME-divider);
	font-size: 0.85em;
}

.tagChipActive {
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	border-color: var(--MI_THEME-accent);
}

.preview {
	white-space: pre-wrap;
	word-break: break-word;
	padding: 12px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	font-family: inherit;
	font-size: 0.9em;
	margin: 0;
}

.footer {
	position: sticky;
	bottom: 0;
	display: flex;
	justify-content: flex-end;
	gap: 10px;
	padding: 12px 20px;
	background: var(--MI_THEME-panel);
	border-top: 1px solid var(--MI_THEME-divider);
}
</style>
