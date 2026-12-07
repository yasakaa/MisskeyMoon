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
	<template #header>{{ props.session ? i18n.ts._moonArchive.editSession : props.calendarMode ? i18n.ts._moonArchive.addScheduleEvent : i18n.ts._moonArchive.newSession }}</template>

	<div :class="$style.root">
		<div :class="$style.body" class="_gaps_m">
			<div :class="$style.row">
				<MkSelect v-model="selectedTemplateId" :items="templateSelectDef" style="flex: 1;">
					<template #label>{{ i18n.ts._moonArchive.applyTemplate }}</template>
				</MkSelect>
			</div>

			<div :class="$style.grid2">
				<MkInput v-model="system" :placeholder="props.calendarMode ? i18n.ts._moonArchive.systemOptionalPlaceholder : 'CoC6'">
					<template #label>{{ i18n.ts._moonArchive.system }}</template>
				</MkInput>
				<MkInput v-model="scenarioTitle" required>
					<template #label>{{ props.calendarMode ? i18n.ts._moonArchive.eventOrScenarioTitle : i18n.ts._moonArchive.scenarioTitle }}</template>
				</MkInput>
			</div>

			<div :class="$style.grid3">
				<MkSelect v-model="status" :items="statusSelectDef">
					<template #label>{{ i18n.ts._moonArchive.status }}</template>
				</MkSelect>
				<MkSelect v-model="visibility" :items="visibilitySelectDef" :disabled="isPrivateCalendar">
					<template #label>{{ i18n.ts._moonArchive.visibility }}</template>
				</MkSelect>
				<MkSelect v-model="calendarId" :items="calendarSelectDef">
					<template #label>{{ i18n.ts._moonArchive.calendar }}</template>
				</MkSelect>
			</div>

			<div v-if="isPrivateCalendar" :class="$style.privateCalendarNotice">
				<i class="ti ti-lock"></i> {{ i18n.ts._moonArchive.privateCalendarLockedHint }}
			</div>

			<div :class="$style.grid2">
				<MkSelect v-model="playStyle" :items="playStyleSelectDef">
					<template #label>{{ i18n.ts._moonArchive.playStyle }}</template>
				</MkSelect>
				<MkSelect v-model="participationRole" :items="participationRoleSelectDef">
					<template #label>{{ i18n.ts._moonArchive.participationRole }}</template>
				</MkSelect>
			</div>

			<div :class="$style.grid2">
				<MkInput v-model="playedAtLocal" type="datetime-local">
					<template #label>{{ i18n.ts._moonArchive.playedAt }}</template>
				</MkInput>
				<MkInput v-model="playedEndAtLocal" type="datetime-local">
					<template #label>{{ i18n.ts._moonArchive.playedEndAt }}</template>
				</MkInput>
			</div>

			<div :class="$style.coverSection" class="_panel">
				<div :class="$style.coverHeader">
					<div :class="$style.fieldLabel" style="margin-bottom: 0;">
						<i class="ti ti-photo"></i> {{ i18n.ts._moonArchive.coverImage }}
					</div>
					<span :class="$style.coverHint">{{ i18n.ts._moonArchive.coverImageLimitHint }}</span>
				</div>
				<div v-if="coverPreviewUrl" :class="$style.coverPreviewWrap">
					<img :src="coverPreviewUrl" :alt="scenarioTitle || 'cover'" :class="$style.coverPreviewImg"/>
					<div :class="$style.coverMeta">
						<span>{{ coverMetaText }}</span>
						<MkButton inline danger :disabled="uploadingCover" @click="clearCover">
							<i class="ti ti-x"></i> {{ i18n.ts.delete }}
						</MkButton>
					</div>
				</div>
				<div :class="$style.coverActions">
					<input
						ref="coverInputEl"
						type="file"
						accept="image/webp,image/png,image/jpeg,image/avif"
						style="display: none;"
						@change="onCoverFileInput"
					/>
					<MkButton inline primary :disabled="uploadingCover" @click="triggerCoverUpload">
						<i class="ti ti-upload"></i> {{ uploadingCover ? i18n.ts.loading : i18n.ts._moonArchive.uploadCoverImage }}
					</MkButton>
					<MkButton inline :disabled="uploadingCover" @click="pickCoverFromDrive">
						<i class="ti ti-cloud"></i> {{ i18n.ts._moonArchive.pickCoverFromDrive }}
					</MkButton>
				</div>
			</div>

			<MkFolder :defaultOpen="detailFiles.length > 0">
				<template #label>{{ i18n.ts._moonArchive.detailImages }} ({{ detailFiles.length }} / {{ MOON_MAX_DETAIL_IMAGES }})</template>
				<div class="_gaps_s">
					<div :class="$style.coverHint">{{ i18n.ts._moonArchive.detailImagesLimitHint }}</div>
					<div v-if="detailFiles.length > 0" :class="$style.detailImagesGrid">
						<div v-for="(df, idx) in detailFiles" :key="df.id" :class="$style.detailImageItem" class="_panel">
							<div :class="$style.detailThumbWrap">
								<img
									:src="df.thumbnailUrl ?? df.url"
									:alt="df.name"
									:class="[$style.detailImageThumb, df.isSensitive ? $style.detailImageBlurred : null]"
								/>
								<span v-if="df.isSensitive" :class="$style.detailBlurBadge">
									<i class="ti ti-eye-off"></i>
								</span>
							</div>
							<div :class="$style.detailImageMeta">
								<span>{{ Math.max(1, Math.round(df.size / 1024)) }} KB</span>
								<div :class="$style.detailImageBtns">
									<MkButton inline :disabled="idx === 0" @click="moveDetailImage(idx, -1)"><i class="ti ti-arrow-left"></i></MkButton>
									<MkButton inline :disabled="idx === detailFiles.length - 1" @click="moveDetailImage(idx, 1)"><i class="ti ti-arrow-right"></i></MkButton>
									<MkButton inline danger @click="removeDetailImage(idx)"><i class="ti ti-trash"></i></MkButton>
								</div>
							</div>
							<div :class="$style.detailSpoilerRow">
								<MkSwitch :modelValue="df.isSensitive" @update:modelValue="val => toggleDetailImageSensitive(df, Boolean(val))">
									<template #label>{{ i18n.ts._moonArchive.spoilerBlurToggle }}</template>
								</MkSwitch>
							</div>
						</div>
					</div>
					<div v-if="detailFiles.length < MOON_MAX_DETAIL_IMAGES" :class="$style.coverActions">
						<input
							ref="detailInputEl"
							type="file"
							accept="image/webp,image/png,image/jpeg,image/avif"
							multiple
							style="display: none;"
							@change="onDetailFilesInput"
						/>
						<MkButton inline primary :disabled="uploadingDetail" @click="triggerDetailUpload">
							<i class="ti ti-photo-plus"></i> {{ uploadingDetail ? i18n.ts.loading : i18n.ts._moonArchive.addDetailImage }}
						</MkButton>
						<MkButton inline :disabled="uploadingDetail" @click="pickDetailFromDrive">
							<i class="ti ti-cloud"></i> {{ i18n.ts._moonArchive.pickCoverFromDrive }}
						</MkButton>
					</div>
				</div>
			</MkFolder>

			<MkFolder :defaultOpen="characterLinks.length > 0">
				<template #label>{{ i18n.ts._moonArchive.linkedCharacters }} ({{ characterLinks.length }})</template>
				<div class="_gaps_s">
					<div :class="$style.coverHint">{{ i18n.ts._moonArchive.linkedCharactersHint }}</div>
					<div v-if="availableCharacters.length === 0" :class="$style.coverHint">
						{{ i18n.ts._moonArchive.noCharactersRegistered }}
					</div>
					<template v-else>
						<div v-for="(cl, idx) in characterLinks" :key="cl.characterId" :class="$style.charLinkRow">
							<span :class="$style.charLinkBadge">
								<span
									v-if="findCharacter(cl.characterId)?.themeColor"
									:class="$style.colorDot"
									:style="{ background: findCharacter(cl.characterId)?.themeColor ?? undefined }"
								></span>
								{{ findCharacter(cl.characterId)?.name ?? cl.characterId }}
							</span>
							<MkInput v-model="cl.roleLabel" :placeholder="i18n.ts._moonArchive.characterRolePlaceholder" style="flex: 1; min-width: 140px;"/>
							<MkButton inline danger @click="characterLinks.splice(idx, 1)"><i class="ti ti-trash"></i></MkButton>
						</div>
						<div v-if="unlinkedCharacters.length > 0" :class="$style.charAddRow">
							<MkSelect v-model="characterToAddId" :items="characterAddSelectDef" style="flex: 1;">
								<template #label>{{ i18n.ts._moonArchive.selectCharacter }}</template>
							</MkSelect>
							<MkButton inline primary :disabled="!characterToAddId" @click="addCharacterLink">
								<i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addCharacterLink }}
							</MkButton>
						</div>
					</template>
					<div>
						<MkButton inline @click="openQuickCreateCharacter">
							<i class="ti ti-user-plus"></i> {{ i18n.ts._moonArchive.quickCreateCharacter }}
						</MkButton>
					</div>
				</div>
			</MkFolder>

			<div :class="$style.grid2">
				<div :class="$style.fediFieldBlock">
					<MkInput v-model="kp">
						<template #label>KP / GM</template>
					</MkInput>
					<div :class="$style.fediLinkRow">
						<span v-if="kpUser" :class="$style.fediChip">
							<img v-if="kpUser.avatarUrl" :src="kpUser.avatarUrl" :alt="kpUser.acct" :class="$style.fediAvatar"/>
							<span>{{ kpUser.acct }}</span>
							<button type="button" class="_button" :class="$style.fediClearBtn" @click="kpUser = null"><i class="ti ti-x"></i></button>
						</span>
						<MkButton inline @click="pickKpUser">
							<i class="ti ti-user-search"></i> {{ i18n.ts._moonArchive.linkFediUser }}
						</MkButton>
					</div>
				</div>
				<div :class="$style.fediFieldBlock">
					<MkInput v-model="skp">
						<template #label>SKP / Sub-GM</template>
					</MkInput>
					<div :class="$style.fediLinkRow">
						<span v-if="skpUser" :class="$style.fediChip">
							<img v-if="skpUser.avatarUrl" :src="skpUser.avatarUrl" :alt="skpUser.acct" :class="$style.fediAvatar"/>
							<span>{{ skpUser.acct }}</span>
							<button type="button" class="_button" :class="$style.fediClearBtn" @click="skpUser = null"><i class="ti ti-x"></i></button>
						</span>
						<MkButton inline @click="pickSkpUser">
							<i class="ti ti-user-search"></i> {{ i18n.ts._moonArchive.linkFediUser }}
						</MkButton>
					</div>
				</div>
			</div>

			<MkFolder :defaultOpen="true">
				<template #label>{{ i18n.ts._moonArchive.participants }} ({{ participants.length }})</template>
				<div class="_gaps_s">
					<div :class="$style.noNotifyNotice">
						<i class="ti ti-bell-off"></i> {{ i18n.ts._moonArchive.fediLinkNoNotifyHint }}
					</div>
					<div v-for="(p, idx) in participants" :key="idx" :class="$style.participantCard" class="_panel">
						<div :class="$style.participantRow">
							<MkInput v-model="p.role" placeholder="HO / 役割" style="width: 110px;"/>
							<MkInput v-model="p.pcName" placeholder="PC (任意)" style="flex: 1;"/>
							<MkInput v-model="p.plName" placeholder="PL / 参加者名" style="flex: 1;"/>
							<MkButton inline :disabled="idx === 0" @click="moveParticipant(idx, -1)"><i class="ti ti-arrow-up"></i></MkButton>
							<MkButton inline :disabled="idx === participants.length - 1" @click="moveParticipant(idx, 1)"><i class="ti ti-arrow-down"></i></MkButton>
							<MkButton inline danger @click="removeParticipant(idx)"><i class="ti ti-trash"></i></MkButton>
						</div>
						<div :class="$style.fediLinkRow">
							<span v-if="p.user" :class="$style.fediChip">
								<img v-if="p.user.avatarUrl" :src="p.user.avatarUrl" :alt="p.user.acct" :class="$style.fediAvatar"/>
								<span>{{ p.user.acct }}</span>
								<button type="button" class="_button" :class="$style.fediClearBtn" @click="p.user = null"><i class="ti ti-x"></i></button>
							</span>
							<MkButton inline @click="pickParticipantUser(idx)">
								<i class="ti ti-user-search"></i> {{ i18n.ts._moonArchive.linkFediUser }}
							</MkButton>
						</div>
					</div>
					<div :class="$style.coverActions">
						<MkButton inline primary @click="addParticipantFromFediUser">
							<i class="ti ti-user-plus"></i> {{ i18n.ts._moonArchive.addFediAttendee }}
						</MkButton>
						<MkButton inline @click="addParticipant"><i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addParticipant }}</MkButton>
					</div>
				</div>
			</MkFolder>

			<MkFolder :defaultOpen="schedules.length > 0 || Boolean(props.calendarMode)">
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
						<div :class="$style.grid2">
							<MkSwitch v-model="sc.remind1h">
								<template #label><i class="ti ti-bell"></i> {{ i18n.ts._moonArchive.remindOneHourBefore }}</template>
							</MkSwitch>
							<MkSwitch v-model="sc.remind1d">
								<template #label><i class="ti ti-bell"></i> {{ i18n.ts._moonArchive.remindOneDayBefore }}</template>
							</MkSwitch>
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
				<template #label>{{ i18n.ts._moonArchive.outcome }} ({{ outcome.length }} / 512)</template>
			</MkInput>

			<MkInput v-model="quote" :placeholder="i18n.ts._moonArchive.highlightPlaceholder">
				<template #label>{{ i18n.ts._moonArchive.highlightText }} ({{ quote.length }} / 4000)</template>
			</MkInput>

			<div class="_gaps_s">
				<div :class="$style.fieldHeaderRow">
					<span :class="$style.fieldLabel" style="margin-bottom: 0;">{{ i18n.ts._moonArchive.comment }}</span>
					<span :class="$style.charCount">{{ comment.length }} / 20000</span>
				</div>
				<MoonFormatToolbar @insert="snippet => appendComment(snippet)"/>
				<MkTextarea v-model="comment"/>
			</div>

			<MkFolder>
				<template #label>{{ i18n.ts._moonArchive.spoilerAndMemo }}</template>
				<div class="_gaps_s">
					<div :class="$style.guidelineNotice">
						<i class="ti ti-alert-triangle"></i> {{ i18n.ts._moonArchive.spoilerGuidelineNotice }}
					</div>
					<div :class="$style.fieldHeaderRow">
						<span :class="$style.fieldLabel" style="margin-bottom: 0;">{{ i18n.ts._moonArchive.spoilerComment }}</span>
						<span :class="$style.charCount">{{ spoilerComment.length }} / 20000</span>
					</div>
					<MoonFormatToolbar @insert="snippet => appendSpoilerComment(snippet)"/>
					<MkTextarea v-model="spoilerComment"/>
					<MkTextarea v-model="memo">
						<template #label>{{ i18n.ts._moonArchive.privateMemo }} ({{ memo.length }} / 20000)</template>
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

			<div v-if="isPrivateCalendar" class="_panel" :class="$style.privateCalendarNotice">
				<i class="ti ti-lock"></i> {{ i18n.ts._moonArchive.privateCalendarNoNoteHint }}
			</div>

			<div v-else-if="props.calendarMode" class="_panel" :class="$style.calendarPostToggleBox">
				<MkSwitch v-model="postNoteOnSave">
					<template #label>{{ i18n.ts._moonArchive.postNoteOnCalendarAdd }}</template>
					<template #caption>{{ i18n.ts._moonArchive.postNoteOnCalendarAddCaption }}</template>
				</MkSwitch>
			</div>

			<MkFolder v-if="!isPrivateCalendar && (!props.calendarMode || postNoteOnSave)" :defaultOpen="true">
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
					<MkSwitch v-if="coverFileId" v-model="attachCoverFile">
						<template #label>{{ i18n.ts._moonArchive.attachCoverToNoteLabel }}</template>
						<template #caption>{{ i18n.ts._moonArchive.attachCoverToNoteCaption }}</template>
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
			<template v-if="isPrivateCalendar">
				<MkButton primary :disabled="saving" @click="saveOnly">
					<i class="ti ti-lock"></i> {{ i18n.ts._moonArchive.savePrivateOnly }}
				</MkButton>
			</template>
			<template v-else-if="props.calendarMode">
				<MkButton v-if="!postNoteOnSave" primary :disabled="saving" @click="saveOnly">
					<i class="ti ti-calendar-check"></i> {{ i18n.ts._moonArchive.saveSchedule }}
				</MkButton>
				<MkButton v-else primary :disabled="saving" @click="saveAndPost">
					<i class="ti ti-send"></i> {{ i18n.ts._moonArchive.saveAndPost }}
				</MkButton>
			</template>
			<template v-else>
				<MkButton :disabled="saving" @click="saveOnly">{{ i18n.ts._moonArchive.saveOnly }}</MkButton>
				<MkButton primary :disabled="saving" @click="saveAndPost">{{ i18n.ts._moonArchive.saveAndPost }}</MkButton>
			</template>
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
import { chooseDriveFile } from '@/utility/drive.js';
import { i18n } from '@/i18n.js';
import { useMkSelect } from '@/composables/use-mkselect.js';
import MoonFormatToolbar from './MoonFormatToolbar.vue';
import {
	DEFAULT_MOON_REPORT_TEMPLATE,
	getSavedDefaultVisibility,
	MOON_ALLOWED_IMAGE_TYPES,
	MOON_MAX_DETAIL_IMAGES,
	renderMoonReportPreview,
	saveDefaultVisibility,
} from './types.js';
import type {
	MoonArchiveVisibility,
	MoonExternalUrl,
	MoonLinkedFediUser,
	MoonPackedCalendar,
	MoonPackedCharacter,
	MoonPackedCoverFile,
	MoonPackedSession,
	MoonPackedTag,
	MoonPackedTemplate,
	MoonSessionParticipant,
	MoonSessionParticipationRole,
	MoonSessionPlayStyle,
	MoonSessionStatus,
} from './types.js';

const props = defineProps<{
	session?: MoonPackedSession | null;
	tags: MoonPackedTag[];
	calendars: MoonPackedCalendar[];
	templates: MoonPackedTemplate[];
	clips: Misskey.entities.Clip[];
	characters?: MoonPackedCharacter[];
	calendarMode?: boolean;
	initialScheduleDate?: string | null;
}>();

const emit = defineEmits<{
	(ev: 'saved', session: MoonPackedSession): void;
	(ev: 'closed'): void;
}>();

const windowEl = useTemplateRef('windowEl');
const coverInputEl = useTemplateRef('coverInputEl');
const detailInputEl = useTemplateRef('detailInputEl');
const saving = ref(false);
const uploadingCover = ref(false);
const uploadingDetail = ref(false);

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

const defaultTemplate = (!props.session && !props.calendarMode)
	? (props.templates.find(t => t.isDefault) ?? null)
	: null;

const system = ref(props.session?.system ?? (props.calendarMode ? '' : (defaultTemplate?.defaultSystem ?? 'CoC6')));
const scenarioTitle = ref(props.session?.scenarioTitle ?? '');
const playedAtLocal = ref(toLocalInput(props.session?.playedAt ?? null, false));
const playedEndAtLocal = ref(toLocalInput(props.session?.playedEndAt ?? null, false));
const coverFileId = ref<string | null>(props.session?.coverFileId ?? null);
const coverFile = ref<MoonPackedCoverFile | null>(props.session?.coverFile ?? null);
const detailFiles = ref<MoonPackedCoverFile[]>((props.session?.detailFiles ?? []).map(f => ({ ...f })));
const localCharacters = ref<MoonPackedCharacter[]>([...(props.characters ?? [])]);
const availableCharacters = computed(() => localCharacters.value);
const characterLinks = ref<{ characterId: string; roleLabel: string }[]>(
	(props.session?.characters ?? []).map(c => ({
		characterId: c.characterId,
		roleLabel: c.roleLabel ?? '',
	})),
);
const unlinkedCharacters = computed(() => {
	const linkedIds = new Set(characterLinks.value.map(cl => cl.characterId));
	return availableCharacters.value.filter(c => !linkedIds.has(c.id));
});
const { model: characterToAddId, def: characterAddSelectDef } = useMkSelect({
	items: computed(() => [
		{ label: i18n.ts._moonArchive.selectCharacter, value: '' },
		...unlinkedCharacters.value.map(c => ({
			label: c.system ? `${c.name} (${c.system})` : c.name,
			value: c.id,
		})),
	]),
	initialValue: '' as string,
});
const coverPreviewUrl = computed(() => coverFile.value?.thumbnailUrl ?? coverFile.value?.url ?? null);
const coverMetaText = computed(() => {
	if (!coverFile.value) return '';
	const kb = Math.max(1, Math.round(coverFile.value.size / 1024));
	return `${coverFile.value.name} (${kb} KB)`;
});
const kp = ref(props.session?.kp ?? '');
const kpUser = ref<MoonLinkedFediUser | null>(props.session?.kpUser ? { ...props.session.kpUser } : null);
const skp = ref(props.session?.skp ?? '');
const skpUser = ref<MoonLinkedFediUser | null>(props.session?.skpUser ? { ...props.session.skpUser } : null);
const participants = ref<MoonSessionParticipant[]>(
	props.session?.participants.length
		? props.session.participants.map(p => ({ ...p, user: p.user ? { ...p.user } : null }))
		: props.calendarMode
			? []
			: defaultTemplate?.defaultRoles.length
				? defaultTemplate.defaultRoles.map(role => ({ role, pcName: '', plName: '', user: null }))
				: [{ role: 'HO1', pcName: '', plName: '', user: null }],
);
const schedules = ref(
	props.session?.schedules.length
		? props.session.schedules.map(sc => ({
			label: sc.label ?? '',
			startLocal: toLocalInput(sc.startAt, sc.allDay),
			endLocal: toLocalInput(sc.endAt, sc.allDay),
			allDay: sc.allDay,
			remind1h: (sc.remindMinutesBefore ?? []).includes(60),
			remind1d: (sc.remindMinutesBefore ?? []).includes(1440),
		}))
		: props.initialScheduleDate
			? [{
				label: '',
				startLocal: `${props.initialScheduleDate}T21:00`,
				endLocal: '',
				allDay: false,
				remind1h: true,
				remind1d: false,
			}]
			: [],
);
const outcome = ref(props.session?.outcome ?? '');
const quote = ref(props.session?.quote ?? '');
const comment = ref(props.session?.comment ?? '');
const spoilerComment = ref(props.session?.spoilerComment ?? '');
const memo = ref(props.session?.memo ?? '');

function appendComment(snippet: string) {
	comment.value = comment.value ? `${comment.value}${snippet}` : snippet.replace(/^\n/, '');
}

function appendSpoilerComment(snippet: string) {
	spoilerComment.value = spoilerComment.value ? `${spoilerComment.value}${snippet}` : snippet.replace(/^\n/, '');
}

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
	initialValue: (props.session?.status ?? (props.calendarMode || props.initialScheduleDate ? 'planned' : 'done')) as MoonSessionStatus,
});

const initialSessionVisibility: MoonArchiveVisibility = props.session?.visibility ?? getSavedDefaultVisibility('session');

const { model: visibility, def: visibilitySelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.visibilityPublic, value: 'public' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityLocal, value: 'local' as MoonArchiveVisibility },
		{ label: i18n.ts._moonArchive.visibilityPrivate, value: 'private' as MoonArchiveVisibility },
	],
	initialValue: initialSessionVisibility,
});

const { model: calendarId, def: calendarSelectDef } = useMkSelect({
	items: computed(() => [
		{ label: i18n.ts._moonArchive.noCalendar, value: '' },
		...props.calendars.map(c => ({
			label: c.visibility === 'private' ? `🔒 ${c.name}` : c.name,
			value: c.id,
		})),
	]),
	initialValue: props.session?.calendarId ?? (props.calendarMode ? (props.calendars[0]?.id ?? '') : ''),
});

const selectedCalendar = computed(() => props.calendars.find(c => c.id === calendarId.value) ?? null);
const isPrivateCalendar = computed(() => selectedCalendar.value?.visibility === 'private');

const { model: playStyle, def: playStyleSelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts.none, value: '' as MoonSessionPlayStyle },
		{ label: i18n.ts._moonArchive.playStyleVoice, value: 'voice' as MoonSessionPlayStyle },
		{ label: i18n.ts._moonArchive.playStyleSemiText, value: 'semi_text' as MoonSessionPlayStyle },
		{ label: i18n.ts._moonArchive.playStyleText, value: 'text' as MoonSessionPlayStyle },
		{ label: i18n.ts._moonArchive.playStyleOffline, value: 'offline' as MoonSessionPlayStyle },
		{ label: i18n.ts._moonArchive.playStyleOther, value: 'other' as MoonSessionPlayStyle },
	],
	initialValue: (props.session?.playStyle ?? '') as MoonSessionPlayStyle,
});

const { model: participationRole, def: participationRoleSelectDef } = useMkSelect({
	items: [
		{ label: i18n.ts.none, value: '' as MoonSessionParticipationRole },
		{ label: i18n.ts._moonArchive.rolePl, value: 'pl' as MoonSessionParticipationRole },
		{ label: i18n.ts._moonArchive.roleGm, value: 'gm' as MoonSessionParticipationRole },
		{ label: i18n.ts._moonArchive.roleSkp, value: 'skp' as MoonSessionParticipationRole },
		{ label: i18n.ts._moonArchive.roleSpectator, value: 'spectator' as MoonSessionParticipationRole },
	],
	initialValue: (props.session?.participationRole ?? '') as MoonSessionParticipationRole,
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

const postNoteOnSave = ref(!props.calendarMode && !props.initialScheduleDate);
const noteLocalOnly = ref(false);
const includeSessionUrl = ref(initialSessionVisibility !== 'private');
const attachCoverFile = ref(true);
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

watch(isPrivateCalendar, (priv) => {
	if (priv) {
		visibility.value = 'private';
		postNoteOnSave.value = false;
		includeSessionUrl.value = false;
	}
}, { immediate: true });

watch(selectedTemplateId, (newId) => {
	if (!newId) {
		activeFormatTemplate.value = DEFAULT_MOON_REPORT_TEMPLATE;
		return;
	}
	const tpl = props.templates.find(t => t.id === newId);
	if (!tpl) return;
	if (tpl.defaultSystem) system.value = tpl.defaultSystem;
	activeFormatTemplate.value = tpl.formatTemplate || DEFAULT_MOON_REPORT_TEMPLATE;
	if (!isPrivateCalendar.value) {
		visibility.value = tpl.defaultVisibility;
	}
	if (tpl.defaultClipId) clipId.value = tpl.defaultClipId;
	if (tpl.defaultRoles.length > 0 && participants.value.every(p => !p.pcName && !p.plName && !p.user)) {
		participants.value = tpl.defaultRoles.map(role => ({ role, pcName: '', plName: '', user: null }));
	}
});

watch(useCustomPostText, (enabled) => {
	if (enabled && !customPostText.value.trim()) {
		customPostText.value = renderedPreview.value;
	}
});

function triggerCoverUpload() {
	coverInputEl.value?.click();
}

async function onCoverFileInput(ev: Event) {
	const input = ev.target as HTMLInputElement;
	const rawFile = input.files?.[0];
	input.value = '';
	if (!rawFile) return;

	if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(rawFile.type)) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		return;
	}

	uploadingCover.value = true;
	try {
		const uploadedFiles = await os.launchUploader([rawFile], { multiple: false });
		const uploaded = uploadedFiles[0];
		if (!uploaded) return;
		if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(uploaded.type)) {
			await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
			return;
		}
		coverFileId.value = uploaded.id;
		coverFile.value = {
			id: uploaded.id,
			url: uploaded.url,
			thumbnailUrl: uploaded.thumbnailUrl ?? null,
			name: uploaded.name,
			type: uploaded.type,
			size: uploaded.size,
			blurhash: uploaded.blurhash ?? null,
			isSensitive: uploaded.isSensitive,
		};
	} catch (err: any) {
		if (err != null) {
			await os.alert({ type: 'error', text: err?.message ?? String(err) });
		}
	} finally {
		uploadingCover.value = false;
	}
}

async function pickCoverFromDrive() {
	const files = await chooseDriveFile({ multiple: false });
	const selected = files[0];
	if (!selected) return;
	if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(selected.type)) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		return;
	}
	coverFileId.value = selected.id;
	coverFile.value = {
		id: selected.id,
		url: selected.url,
		thumbnailUrl: selected.thumbnailUrl ?? null,
		name: selected.name,
		type: selected.type,
		size: selected.size,
		blurhash: selected.blurhash ?? null,
		isSensitive: selected.isSensitive,
	};
}

function clearCover() {
	coverFileId.value = null;
	coverFile.value = null;
}

function triggerDetailUpload() {
	detailInputEl.value?.click();
}

async function onDetailFilesInput(ev: Event) {
	const input = ev.target as HTMLInputElement;
	const rawFiles = Array.from(input.files ?? []);
	input.value = '';
	if (rawFiles.length === 0) return;

	const remaining = MOON_MAX_DETAIL_IMAGES - detailFiles.value.length;
	if (remaining <= 0) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.detailImagesLimitReached });
		return;
	}

	const validFiles = rawFiles
		.slice(0, remaining)
		.filter(f => (MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(f.type));
	if (validFiles.length === 0) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
		return;
	}

	uploadingDetail.value = true;
	try {
		const uploadedFiles = await os.launchUploader(validFiles, { multiple: true });
		for (const uploaded of uploadedFiles) {
			if (detailFiles.value.length >= MOON_MAX_DETAIL_IMAGES) break;
			if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(uploaded.type)) continue;
			if (!detailFiles.value.some(f => f.id === uploaded.id)) {
				detailFiles.value = [...detailFiles.value, {
					id: uploaded.id,
					url: uploaded.url,
					thumbnailUrl: uploaded.thumbnailUrl ?? null,
					name: uploaded.name,
					type: uploaded.type,
					size: uploaded.size,
					blurhash: uploaded.blurhash ?? null,
					isSensitive: uploaded.isSensitive,
				}];
			}
		}
	} catch (err: any) {
		if (err != null) {
			await os.alert({ type: 'error', text: err?.message ?? String(err) });
		}
	} finally {
		uploadingDetail.value = false;
	}
}

async function pickDetailFromDrive() {
	const remaining = MOON_MAX_DETAIL_IMAGES - detailFiles.value.length;
	if (remaining <= 0) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.detailImagesLimitReached });
		return;
	}
	const files = await chooseDriveFile({ multiple: true });
	for (const selected of files) {
		if (detailFiles.value.length >= MOON_MAX_DETAIL_IMAGES) break;
		if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(selected.type)) {
			await os.alert({ type: 'error', text: i18n.ts._moonArchive.coverUnsupportedType });
			continue;
		}
		if (!detailFiles.value.some(f => f.id === selected.id)) {
			detailFiles.value = [...detailFiles.value, {
				id: selected.id,
				url: selected.url,
				thumbnailUrl: selected.thumbnailUrl ?? null,
				name: selected.name,
				type: selected.type,
				size: selected.size,
				blurhash: selected.blurhash ?? null,
				isSensitive: selected.isSensitive,
			}];
		}
	}
}

function moveDetailImage(idx: number, delta: number) {
	const target = idx + delta;
	if (target < 0 || target >= detailFiles.value.length) return;
	const list = [...detailFiles.value];
	[list[idx], list[target]] = [list[target], list[idx]];
	detailFiles.value = list;
}

function removeDetailImage(idx: number) {
	detailFiles.value.splice(idx, 1);
}

async function toggleDetailImageSensitive(df: MoonPackedCoverFile, next: boolean) {
	try {
		await misskeyApi('drive/files/update', {
			fileId: df.id,
			isSensitive: next,
		});
		df.isSensitive = next;
	} catch (err: any) {
		await os.alert({ type: 'error', text: err?.message ?? String(err) });
	}
}

async function openQuickCreateCharacter() {
	const { dispose } = await os.popupAsyncWithDialog(import('./character-editor-dialog.vue').then(x => x.default), {
		character: null,
		tags: props.tags,
	}, {
		saved: (created: MoonPackedCharacter) => {
			localCharacters.value = [created, ...localCharacters.value];
			if (!characterLinks.value.some(cl => cl.characterId === created.id)) {
				characterLinks.value.push({ characterId: created.id, roleLabel: '' });
			}
		},
		closed: () => dispose(),
	});
}

function findCharacter(id: string): MoonPackedCharacter | undefined {
	return availableCharacters.value.find(c => c.id === id);
}

function addCharacterLink() {
	if (!characterToAddId.value) return;
	if (characterLinks.value.some(cl => cl.characterId === characterToAddId.value)) return;
	characterLinks.value.push({ characterId: characterToAddId.value, roleLabel: '' });
	characterToAddId.value = '';
}

function toLinkedFediUser(u: Misskey.entities.UserLite): MoonLinkedFediUser {
	const acct = u.host ? `@${u.username}@${u.host}` : `@${u.username}`;
	return {
		userId: u.id,
		acct,
		name: u.name ?? null,
		avatarUrl: u.avatarUrl ?? null,
	};
}

function sanitizeDisplayNameForPlainText(u: Misskey.entities.UserLite): string {
	return (u.name || u.username).replace(/^@+/, '').trim() || u.username;
}

async function pickKpUser() {
	const u = await os.selectUser({ includeSelf: true, localOnly: false });
	kpUser.value = toLinkedFediUser(u);
	if (!kp.value.trim()) {
		kp.value = sanitizeDisplayNameForPlainText(u);
	}
}

async function pickSkpUser() {
	const u = await os.selectUser({ includeSelf: true, localOnly: false });
	skpUser.value = toLinkedFediUser(u);
	if (!skp.value.trim()) {
		skp.value = sanitizeDisplayNameForPlainText(u);
	}
}

async function pickParticipantUser(idx: number) {
	const u = await os.selectUser({ includeSelf: true, localOnly: false });
	const target = participants.value[idx];
	if (!target) return;
	target.user = toLinkedFediUser(u);
	if (!target.plName.trim()) {
		target.plName = sanitizeDisplayNameForPlainText(u);
	}
}

async function addParticipantFromFediUser() {
	const u = await os.selectUser({ includeSelf: true, localOnly: false });
	participants.value.push({
		role: '',
		pcName: '',
		plName: sanitizeDisplayNameForPlainText(u),
		user: toLinkedFediUser(u),
	});
}

function addParticipant() {
	participants.value.push({
		role: props.calendarMode ? '' : `HO${participants.value.length + 1}`,
		pcName: '',
		plName: '',
		user: null,
	});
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
	schedules.value.push({ label: '', startLocal: '', endLocal: '', allDay: false, remind1h: true, remind1d: false });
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
			const remindMinutesBefore: number[] = [];
			if (sc.remind1h) remindMinutesBefore.push(60);
			if (sc.remind1d) remindMinutesBefore.push(1440);
			return {
				label: sc.label.trim() || null,
				startAt,
				endAt: fromLocalInput(sc.endLocal, sc.allDay),
				allDay: sc.allDay,
				remindMinutesBefore,
			};
		})
		.filter((x): x is NonNullable<typeof x> => x != null);

	return {
		calendarId: calendarId.value || null,
		visibility: visibility.value,
		status: status.value,
		system: system.value,
		playStyle: playStyle.value,
		participationRole: participationRole.value,
		playedAt: fromLocalInput(playedAtLocal.value, false),
		playedEndAt: fromLocalInput(playedEndAtLocal.value, false),
		scenarioTitle: scenarioTitle.value.trim(),
		kp: kp.value.trim() || null,
		kpUser: kpUser.value,
		skp: skp.value.trim() || null,
		skpUser: skpUser.value,
		participants: participants.value.map(p => ({
			role: p.role,
			pcName: p.pcName,
			plName: p.plName,
			user: p.user ?? null,
		})),
		outcome: outcome.value.trim() || null,
		quote: quote.value.trim() || null,
		comment: comment.value.trim() || null,
		spoilerComment: spoilerComment.value.trim() || null,
		memo: memo.value.trim() || null,
		externalUrls: externalUrls.value.filter(u => u.url.trim().length > 0),
		coverFileId: coverFileId.value,
		detailFileIds: detailFiles.value.map(f => f.id),
		characterLinks: characterLinks.value.map(cl => ({
			characterId: cl.characterId,
			roleLabel: cl.roleLabel.trim() || null,
		})),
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
	if (!isPrivateCalendar.value) {
		saveDefaultVisibility('session', visibility.value);
	}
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
			attachCoverFile: attachCoverFile.value,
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

.participantCard {
	padding: 8px 10px;
	border-radius: 8px;
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.participantRow {
	display: flex;
	gap: 6px;
	align-items: center;
	flex-wrap: wrap;
}

.fediFieldBlock {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.fediLinkRow {
	display: flex;
	align-items: center;
	gap: 6px;
	flex-wrap: wrap;
}

.fediChip {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 2px 6px 2px 4px;
	border-radius: 999px;
	font-size: 0.8em;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
}

.fediAvatar {
	width: 18px;
	height: 18px;
	border-radius: 999px;
	object-fit: cover;
}

.fediClearBtn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	padding: 0 2px;
	opacity: 0.7;

	&:hover {
		opacity: 1;
	}
}

.noNotifyNotice {
	font-size: 0.8em;
	padding: 7px 10px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	opacity: 0.88;
}

.calendarPostToggleBox {
	padding: 12px 14px;
	border-radius: 10px;
}

.privateCalendarNotice {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 10px 12px;
	border-radius: 8px;
	font-size: 0.85em;
	background: rgba(187, 128, 9, 0.14);
	border: 1px solid rgba(187, 128, 9, 0.35);
}

.scheduleCard {
	padding: 10px;
	border-radius: 8px;
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.coverSection {
	padding: 12px;
	border-radius: 10px;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.coverHeader {
	display: flex;
	justify-content: space-between;
	align-items: center;
	flex-wrap: wrap;
	gap: 6px;
}

.coverHint {
	font-size: 0.78em;
	opacity: 0.72;
}

.coverPreviewWrap {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.coverPreviewImg {
	width: 100%;
	max-height: 240px;
	aspect-ratio: 16 / 9;
	object-fit: cover;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
}

.coverMeta {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 8px;
	font-size: 0.82em;
	opacity: 0.85;
}

.coverActions {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.detailImagesGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
	gap: 10px;
}

.detailImageItem {
	overflow: hidden;
	border-radius: 8px;
	display: flex;
	flex-direction: column;
}

.detailThumbWrap {
	position: relative;
	overflow: hidden;
	background: var(--MI_THEME-bg);
}

.detailImageThumb {
	width: 100%;
	aspect-ratio: 16 / 10;
	object-fit: cover;
	display: block;
	background: var(--MI_THEME-bg);
	transition: filter 0.15s ease;
}

.detailImageBlurred {
	filter: blur(12px);
	transform: scale(1.06);
}

.detailBlurBadge {
	position: absolute;
	top: 6px;
	left: 6px;
	padding: 2px 6px;
	border-radius: 6px;
	background: rgba(0, 0, 0, 0.72);
	color: #fff;
	font-size: 0.8em;
}

.detailSpoilerRow {
	padding: 4px 8px 8px;
	border-top: 1px solid var(--MI_THEME-divider);
	font-size: 0.8em;
}

.detailImageMeta {
	padding: 6px 8px;
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 4px;
	font-size: 0.78em;
}

.detailImageBtns {
	display: inline-flex;
	gap: 3px;
}

.charLinkRow {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
}

.charLinkBadge {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 5px 10px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	font-weight: 600;
	font-size: 0.9em;
}

.colorDot {
	width: 10px;
	height: 10px;
	border-radius: 999px;
	display: inline-block;
	flex-shrink: 0;
}

.charAddRow {
	display: flex;
	align-items: flex-end;
	gap: 8px;
	flex-wrap: wrap;
}

.fieldLabel {
	font-size: 0.85em;
	opacity: 0.8;
	margin-bottom: 6px;
}

.fieldHeaderRow {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 8px;
}

.charCount {
	font-size: 0.78em;
	opacity: 0.7;
	font-variant-numeric: tabular-nums;
}

.guidelineNotice {
	font-size: 0.82em;
	padding: 8px 10px;
	border-radius: 8px;
	background: rgba(187, 128, 9, 0.16);
	border: 1px solid rgba(187, 128, 9, 0.35);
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
