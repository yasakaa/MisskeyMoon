<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MkWindow
	ref="windowEl"
	:initialWidth="700"
	:initialHeight="780"
	:canResize="true"
	@close="windowEl?.close()"
	@closed="emit('closed')"
>
	<template #header>{{ dialogTitle }}</template>

	<div :class="$style.root">
		<div :class="$style.body" class="_gaps_m">
			<!-- 1. 最上位: 登録先カレンダー・公開範囲・種別（通常メモ / TRPG）・（TRPG時はテンプレート） -->
			<div class="_panel" :class="$style.sectionCard">
				<div :class="$style.grid2">
					<MkSelect v-model="calendarId" :items="calendarSelectDef">
						<template #label>{{ i18n.ts._moonArchive.calendar }}</template>
					</MkSelect>
					<MkSelect v-model="visibility" :items="visibilitySelectDef" :disabled="isPrivateCalendar">
						<template #label>{{ i18n.ts._moonArchive.visibility }}</template>
					</MkSelect>
				</div>

				<div v-if="isPrivateCalendar" :class="$style.privateCalendarNotice">
					<i class="ti ti-lock"></i> {{ i18n.ts._moonArchive.privateCalendarLockedHint }}
				</div>

				<div v-if="showEntryTypeToggle" :class="$style.entryTypeBar">
					<MkSwitch v-model="isTrpgMode">
						<template #label>
							<i :class="isTrpgMode ? 'ti ti-dice-5' : 'ti ti-note'"></i>
							{{ i18n.ts._moonArchive.calendarTrpgToggleLabel }}
						</template>
						<template #caption>{{ isTrpgMode ? i18n.ts._moonArchive.calendarTrpgToggleOnCaption : i18n.ts._moonArchive.calendarTrpgToggleOffCaption }}</template>
					</MkSwitch>
				</div>

				<MkSelect v-if="isTrpgMode && templates.length > 0" v-model="selectedTemplateId" :items="templateSelectDef">
					<template #label>{{ i18n.ts._moonArchive.applyTemplate }}</template>
				</MkSelect>
			</div>

			<!-- 2. 基本情報: タイトル（TRPG時はシステム隣接）・日時/通知・場所/URL -->
			<div class="_panel" :class="$style.sectionCard">
				<div v-if="isTrpgMode" :class="$style.grid2">
					<MkInput v-model="scenarioTitle" required>
						<template #label>{{ isCalendarContext ? i18n.ts._moonArchive.eventOrScenarioTitle : i18n.ts._moonArchive.scenarioTitle }}</template>
					</MkInput>
					<MkInput v-model="system" :placeholder="i18n.ts._moonArchive.systemOptionalPlaceholder">
						<template #label>{{ i18n.ts._moonArchive.system }}</template>
					</MkInput>
				</div>
				<MkInput v-else v-model="scenarioTitle" required>
					<template #label>{{ i18n.ts._moonArchive.memoEventTitle }}</template>
				</MkInput>

				<!-- カレンダー日時・複数日程・繰り返し・通知設定 -->
				<template v-if="showTopScheduleBlock">
					<div :class="$style.dividerSubBlock">
						<div :class="$style.sectionHeadingRow">
							<span :class="$style.sectionHeading">
								<i class="ti ti-calendar-time"></i> {{ i18n.ts._moonArchive.scheduleDateTimeSection }}
							</span>
							<div :class="$style.inlineSwitches">
								<MkSwitch v-if="!multiScheduleMode" v-model="primaryAllDay">
									<template #label>{{ i18n.ts._moonArchive.allDay }}</template>
								</MkSwitch>
								<MkSwitch :modelValue="multiScheduleMode" @update:modelValue="val => onToggleMultiSchedule(Boolean(val))">
									<template #label>{{ i18n.ts._moonArchive.multiScheduleToggle }}</template>
								</MkSwitch>
								<MkSwitch v-model="recurringMode">
									<template #label><i class="ti ti-repeat"></i> {{ i18n.ts._moonArchive.recurringToggle }}</template>
								</MkSwitch>
							</div>
						</div>

						<div v-if="props.session?.isRecurring && multiScheduleMode && !recurringMode" :class="$style.recurringEditHint">
							<i class="ti ti-info-circle"></i> {{ i18n.ts._moonArchive.recurringEditNotice }}
						</div>

						<!-- 2A: 単発予定 -->
						<div v-if="!multiScheduleMode && !recurringMode" :class="$style.grid2">
							<MkInput v-model="primaryStartLocal" :type="primaryAllDay ? 'date' : 'datetime-local'">
								<template #label>{{ i18n.ts._moonArchive.startAt }}</template>
							</MkInput>
							<MkInput v-model="primaryEndLocal" :type="primaryAllDay ? 'date' : 'datetime-local'">
								<template #label>{{ i18n.ts._moonArchive.endAt }}</template>
							</MkInput>
						</div>

						<!-- 2B: 複数日程登録 -->
						<div v-else-if="multiScheduleMode" class="_gaps_s">
							<div v-for="(sc, idx) in schedules" :key="idx" :class="$style.scheduleCard">
								<div :class="$style.grid2">
									<MkInput v-model="sc.label" :placeholder="`Day${idx + 1}`">
										<template #label>{{ i18n.ts._moonArchive.scheduleLabel }}</template>
									</MkInput>
									<div :class="$style.scheduleRowControls">
										<MkSwitch v-model="sc.allDay">
											<template #label>{{ i18n.ts._moonArchive.allDay }}</template>
										</MkSwitch>
										<MkButton v-if="schedules.length > 1" inline danger @click="schedules.splice(idx, 1)">
											<i class="ti ti-trash"></i>
										</MkButton>
									</div>
								</div>
								<div :class="$style.grid2">
									<MkInput v-model="sc.startLocal" :type="sc.allDay ? 'date' : 'datetime-local'">
										<template #label>{{ i18n.ts._moonArchive.startAt }}</template>
									</MkInput>
									<MkInput v-model="sc.endLocal" :type="sc.allDay ? 'date' : 'datetime-local'">
										<template #label>{{ i18n.ts._moonArchive.endAt }}</template>
									</MkInput>
								</div>
							</div>
							<div>
								<MkButton inline @click="addSchedule"><i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addSchedule }}</MkButton>
							</div>
						</div>

						<!-- 2C: 繰り返し登録 -->
						<div v-else-if="recurringMode" class="_gaps_s">
							<div :class="$style.grid2">
								<MkInput v-model="primaryStartLocal" :type="primaryAllDay ? 'date' : 'datetime-local'">
									<template #label>{{ i18n.ts._moonArchive.recurrenceFirstStart }}</template>
								</MkInput>
								<MkInput v-model="primaryEndLocal" :type="primaryAllDay ? 'date' : 'datetime-local'">
									<template #label>{{ i18n.ts._moonArchive.endAt }}</template>
								</MkInput>
							</div>
							<div :class="$style.grid3">
								<MkSelect v-model="recurrenceFreq" :items="recurrenceFreqDef">
									<template #label>{{ i18n.ts._moonArchive.recurrenceFreqLabel }}</template>
								</MkSelect>
								<MkSelect v-model="recurrenceEndMode" :items="recurrenceEndModeDef">
									<template #label>{{ i18n.ts._moonArchive.recurrenceEndCondition }}</template>
								</MkSelect>
								<MkInput v-if="recurrenceEndMode === 'count'" v-model="recurrenceCount" type="number" :min="2" :max="100">
									<template #label>{{ i18n.ts._moonArchive.recurrenceCountLabel }}</template>
								</MkInput>
								<MkInput v-else v-model="recurrenceUntilDate" type="date">
									<template #label>{{ i18n.ts._moonArchive.recurrenceUntilLabel }}</template>
								</MkInput>
							</div>
							<div v-if="recurringPreview.length > 0" :class="$style.recurringPreviewBox">
								<i class="ti ti-repeat"></i>
								<span>
									{{ i18n.tsx._moonArchive.recurrencePreviewSummary({ count: recurringPreview.length }) }}:
									{{ recurringPreview.slice(0, 5).map(r => r.startLocal.replace('T', ' ')).join(' / ') }}
									<template v-if="recurringPreview.length > 5"> …</template>
								</span>
							</div>
							<div v-else-if="recurrenceEndMode === 'until'" :class="$style.coverHint">
								{{ i18n.ts._moonArchive.recurrenceUntilRequired }}
							</div>
						</div>

						<!-- 通知設定（リマインダー） -->
						<div :class="$style.reminderSection">
							<div :class="$style.reminderHeader">
								<span :class="$style.fieldLabel" style="margin-bottom: 0;">
									<i class="ti ti-bell"></i> {{ i18n.ts._moonArchive.reminderSettingsLabel }}
								</span>
								<button
									v-if="selectedReminderOffsets.length > 0"
									type="button"
									class="_button"
									:class="$style.clearRemindersBtn"
									@click="selectedReminderOffsets = []"
								>
									{{ i18n.ts._moonArchive.reminderNone }}
								</button>
							</div>
							<div :class="$style.reminderChips">
								<button
									v-for="preset in MOON_REMINDER_PRESETS"
									:key="preset.minutes"
									type="button"
									class="_button"
									:class="[$style.reminderChip, selectedReminderOffsets.includes(preset.minutes) ? $style.reminderChipActive : null]"
									@click="toggleReminderOffset(preset.minutes)"
								>
									<i :class="selectedReminderOffsets.includes(preset.minutes) ? 'ti ti-bell-ringing' : 'ti ti-bell'"></i>
									{{ reminderPresetLabel(preset.i18nKey) }}
								</button>
							</div>
						</div>
					</div>
				</template>

				<!-- 卓報告モード（/moon/sessions から直接登録）用の状態・通過日時 -->
				<div v-else :class="$style.grid3">
					<MkSelect v-model="status" :items="statusSelectDef">
						<template #label>{{ i18n.ts._moonArchive.status }}</template>
					</MkSelect>
					<MkInput v-model="playedAtLocal" type="datetime-local">
						<template #label>{{ i18n.ts._moonArchive.playedAt }}</template>
					</MkInput>
					<MkInput v-model="playedEndAtLocal" type="datetime-local">
						<template #label>{{ i18n.ts._moonArchive.playedEndAt }}</template>
					</MkInput>
				</div>

				<!-- 場所 / URL（任意） -->
				<MkInput v-model="location" :placeholder="isTrpgMode ? i18n.ts._moonArchive.locationTrpgPlaceholder : i18n.ts._moonArchive.locationMemoPlaceholder">
					<template #prefix><i class="ti ti-map-pin"></i></template>
					<template #label>{{ isTrpgMode ? i18n.ts._moonArchive.locationTrpgLabel : i18n.ts._moonArchive.locationMemoLabel }}</template>
				</MkInput>
			</div>

			<!-- ========================================================= -->
			<!-- 3A. 通常メモモード（TRPG OFF）                              -->
			<!-- ========================================================= -->
			<template v-if="!isTrpgMode">
				<!-- メモ・詳細（Markdown＋MFM融合） -->
				<div class="_panel" :class="$style.sectionCard">
					<div :class="$style.fieldHeaderRow">
						<span :class="$style.sectionHeading">
							<i class="ti ti-notes"></i> {{ i18n.ts._moonArchive.freeMemoField }}
						</span>
						<span :class="$style.charCount">{{ comment.length }} / 20000</span>
					</div>
					<MoonFormatToolbar @insert="snippet => appendComment(snippet)"/>
					<MkTextarea v-model="comment" :placeholder="i18n.ts._moonArchive.freeMemoPlaceholder"/>
				</div>

				<!-- 参加予定者 / 参加者（Fediユーザー紐づけ・通知なし） -->
				<MkFolder :defaultOpen="participants.length > 0">
					<template #label>
						<i class="ti ti-users"></i>
						{{ status === 'done' ? i18n.ts._moonArchive.attendeesDoneLabel : i18n.ts._moonArchive.attendeesPlannedLabel }}
						({{ participants.length }})
					</template>
					<div class="_gaps_s">
						<div :class="$style.noNotifyNotice">
							<i class="ti ti-bell-off"></i> {{ i18n.ts._moonArchive.fediLinkNoNotifyHint }}
						</div>
						<div v-for="(p, idx) in participants" :key="idx" :class="$style.participantCard" class="_panel">
							<div :class="$style.participantRow">
								<MkInput v-model="p.plName" :placeholder="i18n.ts._moonArchive.attendeeNamePlaceholder" style="flex: 1;"/>
								<MkInput v-model="p.role" :placeholder="i18n.ts._moonArchive.attendeeRolePlaceholder" style="width: 140px;"/>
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
							<MkButton inline @click="addParticipant">
								<i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addParticipant }}
							</MkButton>
						</div>
					</div>
				</MkFolder>

				<!-- 画像添付（メイン画像＋詳細画像を1フォルダに隣接集約） -->
				<MkFolder :defaultOpen="Boolean(coverPreviewUrl) || detailFiles.length > 0">
					<template #label>
						<i class="ti ti-photo"></i>
						{{ i18n.ts._moonArchive.imagesFolderLabel }}
						({{ (coverPreviewUrl ? 1 : 0) + detailFiles.length }})
					</template>
					<div class="_gaps_m">
						<!-- メイン画像 -->
						<div class="_gaps_s">
							<div :class="$style.coverHeader">
								<span :class="$style.fieldLabel" style="margin-bottom: 0; font-weight: 700;">{{ i18n.ts._moonArchive.coverImage }}</span>
								<span :class="$style.coverHint">{{ i18n.ts._moonArchive.coverImageLimitHint }}</span>
							</div>
							<div v-if="coverPreviewUrl" :class="$style.coverPreviewWrap">
								<img :src="coverPreviewUrl" :alt="scenarioTitle || 'main'" :class="$style.coverPreviewImg"/>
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

						<!-- 追加画像 -->
						<div :class="$style.dividerSubBlock">
							<div :class="$style.coverHeader">
								<span :class="$style.fieldLabel" style="margin-bottom: 0; font-weight: 700;">
									{{ i18n.ts._moonArchive.detailImages }} ({{ detailFiles.length }} / {{ MOON_MAX_DETAIL_IMAGES }})
								</span>
								<span :class="$style.coverHint">{{ i18n.ts._moonArchive.detailImagesLimitHint }}</span>
							</div>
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
											<template #caption>{{ i18n.ts._moonArchive.spoilerBlurImmediateHint }}</template>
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
					</div>
				</MkFolder>

				<!-- その他（外部リンク・タグ・自分用メモ） -->
				<MkFolder :defaultOpen="externalUrls.length > 0 || selectedTagIds.length > 0 || memo.length > 0">
					<template #label><i class="ti ti-adjustments"></i> {{ i18n.ts._moonArchive.extraOptionsSection }}</template>
					<div class="_gaps_m">
						<div class="_gaps_s">
							<div :class="$style.fieldLabel">{{ i18n.ts._moonArchive.externalUrls }} ({{ externalUrls.length }})</div>
							<div v-for="(u, idx) in externalUrls" :key="idx" :class="$style.participantRow">
								<MkInput v-model="u.label" :placeholder="i18n.ts._moonArchive.urlLabelPlaceholder" style="width: 140px;"/>
								<MkInput v-model="u.url" placeholder="https://..." style="flex: 1;"/>
								<MkButton inline danger @click="externalUrls.splice(idx, 1)"><i class="ti ti-trash"></i></MkButton>
							</div>
							<div>
								<MkButton inline @click="externalUrls.push({ label: '', url: '' })"><i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addUrl }}</MkButton>
							</div>
						</div>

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

						<MkTextarea v-model="memo">
							<template #label>{{ i18n.ts._moonArchive.privateMemo }} ({{ memo.length }} / 20000)</template>
							<template #caption>{{ i18n.ts._moonArchive.privateMemoCaption }}</template>
						</MkTextarea>
					</div>
				</MkFolder>
			</template>

			<!-- ========================================================= -->
			<!-- 3B. TRPG モード（TRPG ON）                                  -->
			<!-- ========================================================= -->
			<template v-else>
				<!-- 卓報告モード（/moon/sessions から開いた場合）用の日程折りたたみ -->
				<MkFolder v-if="!showTopScheduleBlock" :defaultOpen="schedules.length > 0">
					<template #label><i class="ti ti-calendar-event"></i> {{ i18n.ts._moonArchive.schedules }} ({{ schedules.length }})</template>
					<div class="_gaps_s">
						<div v-for="(sc, idx) in schedules" :key="idx" :class="$style.scheduleCard">
							<div :class="$style.grid2">
								<MkInput v-model="sc.label" :placeholder="`Day${idx + 1}`">
									<template #label>{{ i18n.ts._moonArchive.scheduleLabel }}</template>
								</MkInput>
								<div :class="$style.scheduleRowControls">
									<MkSwitch v-model="sc.allDay">
										<template #label>{{ i18n.ts._moonArchive.allDay }}</template>
									</MkSwitch>
									<MkButton inline danger @click="schedules.splice(idx, 1)"><i class="ti ti-trash"></i></MkButton>
								</div>
							</div>
							<div :class="$style.grid2">
								<MkInput v-model="sc.startLocal" :type="sc.allDay ? 'date' : 'datetime-local'">
									<template #label>{{ i18n.ts._moonArchive.startAt }}</template>
								</MkInput>
								<MkInput v-model="sc.endLocal" :type="sc.allDay ? 'date' : 'datetime-local'">
									<template #label>{{ i18n.ts._moonArchive.endAt }}</template>
								</MkInput>
							</div>
						</div>
						<div>
							<MkButton inline @click="addSchedule"><i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addSchedule }}</MkButton>
						</div>
					</div>
				</MkFolder>

				<!-- セッション詳細トグルメニュー（形式・参加区分・参加者情報［KP/SKP/PCPL/参加PC］・結果） -->
				<MkFolder :defaultOpen="trpgDetailsDefaultOpen">
					<template #label>
						<i class="ti ti-list-details"></i> {{ i18n.ts._moonArchive.trpgDetailsToggle }}
					</template>
					<div class="_gaps_m">
						<div :class="$style.grid2">
							<MkSelect v-model="playStyle" :items="playStyleSelectDef">
								<template #label>{{ i18n.ts._moonArchive.playStyle }}</template>
							</MkSelect>
							<MkSelect v-model="participationRole" :items="participationRoleSelectDef">
								<template #label>{{ i18n.ts._moonArchive.participationRole }}</template>
							</MkSelect>
						</div>

						<!-- 参加者情報グループ -->
						<div :class="$style.subGroupBox">
							<div :class="$style.subGroupTitle">
								<i class="ti ti-users"></i> {{ i18n.ts._moonArchive.trpgParticipantsGroup }}
							</div>
							<div :class="$style.noNotifyNotice">
								<i class="ti ti-bell-off"></i> {{ i18n.ts._moonArchive.fediLinkNoNotifyHint }}
							</div>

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

							<!-- PC / PL -->
							<div class="_gaps_s">
								<div :class="$style.fieldLabel">{{ i18n.ts._moonArchive.participants }} ({{ participants.length }})</div>
								<div v-for="(p, idx) in participants" :key="idx" :class="$style.participantCard" class="_panel">
									<div :class="$style.participantRow">
										<MkInput v-model="p.role" :placeholder="i18n.ts._moonArchive.hoRolePlaceholder" style="width: 100px;"/>
										<MkInput v-model="p.pcName" placeholder="PC" style="flex: 1;"/>
										<MkInput v-model="p.plName" placeholder="PL" style="flex: 1;"/>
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

							<!-- 参加PC（自キャラ図鑑から紐づけ） -->
							<div class="_gaps_s">
								<div :class="$style.fieldLabel">{{ i18n.ts._moonArchive.linkedCharacters }} ({{ characterLinks.length }})</div>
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
						</div>

						<!-- 結果 -->
						<MkInput v-model="outcome" :placeholder="i18n.ts._moonArchive.outcomePlaceholder">
							<template #label>{{ i18n.ts._moonArchive.outcome }} ({{ outcome.length }} / 512)</template>
						</MkInput>
					</div>
				</MkFolder>

				<!-- 自由記入欄 / MEMO（Markdown＋MFM融合） -->
				<div class="_panel" :class="$style.sectionCard">
					<div :class="$style.fieldHeaderRow">
						<span :class="$style.sectionHeading">
							<i class="ti ti-notes"></i> {{ i18n.ts._moonArchive.freeMemoField }}
						</span>
						<span :class="$style.charCount">{{ comment.length }} / 20000</span>
					</div>
					<MoonFormatToolbar @insert="snippet => appendComment(snippet)"/>
					<MkTextarea v-model="comment" :placeholder="i18n.ts._moonArchive.freeMemoPlaceholder"/>
				</div>

				<!-- 画像（メイン画像＋詳細画面追加画像を隣接配置） -->
				<div :class="$style.coverSection" class="_panel">
					<div :class="$style.coverHeader">
						<div :class="$style.sectionHeading">
							<i class="ti ti-photo"></i> {{ i18n.ts._moonArchive.coverImage }}
						</div>
						<span :class="$style.coverHint">{{ i18n.ts._moonArchive.coverImageLimitHint }}</span>
					</div>
					<div v-if="coverPreviewUrl" :class="$style.coverPreviewWrap">
						<img :src="coverPreviewUrl" :alt="scenarioTitle || 'main'" :class="$style.coverPreviewImg"/>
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

					<!-- Per-Session Accent Color Override -->
					<div :class="$style.dividerSubBlock">
						<div :class="$style.sectionHeading">
							<i class="ti ti-palette"></i> {{ i18n.ts._moonArchive.sessionAccentColorLabel }}
						</div>
						<div :class="$style.accentColorRow">
							<input v-model="sessionColorPicker" type="color" :class="$style.accentColorPicker" @input="sessionAccentColor = sessionColorPicker"/>
							<MkInput v-model="sessionAccentColor" placeholder="#e03131" style="flex: 1;"/>
							<MkButton v-if="sessionAccentColor" inline @click="sessionAccentColor = ''">
								<i class="ti ti-x"></i>
							</MkButton>
						</div>
						<div :class="$style.coverHint">{{ i18n.ts._moonArchive.sessionAccentColorHint }}</div>
					</div>

					<div :class="$style.dividerSubBlock">
						<div :class="$style.coverHeader">
							<span :class="$style.fieldLabel" style="margin-bottom: 0; font-weight: 700;">
								{{ i18n.ts._moonArchive.detailImages }} ({{ detailFiles.length }} / {{ MOON_MAX_DETAIL_IMAGES }})
							</span>
							<span :class="$style.coverHint">{{ i18n.ts._moonArchive.detailImagesLimitHint }}</span>
						</div>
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
										<template #caption>{{ i18n.ts._moonArchive.spoilerBlurImmediateHint }}</template>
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
				</div>

				<!-- ネタバレMEMO・自分用メモ -->
				<MkFolder :defaultOpen="spoilerComment.length > 0 || memo.length > 0">
					<template #label><i class="ti ti-eye-off"></i> {{ i18n.ts._moonArchive.spoilerAndMemo }}</template>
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
							<template #caption>{{ i18n.ts._moonArchive.privateMemoCaption }}</template>
						</MkTextarea>
					</div>
				</MkFolder>

				<!-- その他（外部リンク・タグ） -->
				<MkFolder :defaultOpen="externalUrls.length > 0 || selectedTagIds.length > 0">
					<template #label><i class="ti ti-adjustments"></i> {{ i18n.ts._moonArchive.extraOptionsSection }}</template>
					<div class="_gaps_m">
						<div class="_gaps_s">
							<div :class="$style.fieldLabel">{{ i18n.ts._moonArchive.externalUrls }} ({{ externalUrls.length }})</div>
							<div v-for="(u, idx) in externalUrls" :key="idx" :class="$style.participantRow">
								<MkInput v-model="u.label" :placeholder="i18n.ts._moonArchive.urlLabelPlaceholder" style="width: 140px;"/>
								<MkInput v-model="u.url" placeholder="https://..." style="flex: 1;"/>
								<MkButton inline danger @click="externalUrls.splice(idx, 1)"><i class="ti ti-trash"></i></MkButton>
							</div>
							<div>
								<MkButton inline @click="externalUrls.push({ label: '', url: '' })"><i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addUrl }}</MkButton>
							</div>
						</div>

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
					</div>
				</MkFolder>
			</template>

			<!-- 4. ノート同時投稿（非公開カレンダー時は完全ブロック） -->
			<div v-if="isPrivateCalendar" class="_panel" :class="$style.privateCalendarNotice">
				<i class="ti ti-lock"></i> {{ i18n.ts._moonArchive.privateCalendarNoNoteHint }}
			</div>

			<div v-else-if="isCalendarContext" class="_panel" :class="$style.calendarPostToggleBox">
				<div v-if="hasExistingNote" :class="$style.existingNoteHint">
					<i class="ti ti-note"></i> {{ i18n.ts._moonArchive.alreadyPostedNoteHint }}
				</div>
				<MkSwitch v-model="postNoteOnSave">
					<template #label>{{ props.session ? i18n.ts._moonArchive.postNoteOnCalendarEdit : i18n.ts._moonArchive.postNoteOnCalendarAdd }}</template>
					<template #caption>{{ i18n.ts._moonArchive.postNoteOnCalendarAddCaption }}</template>
				</MkSwitch>
			</div>

			<MkFolder v-if="!isPrivateCalendar && (!isCalendarContext || postNoteOnSave)" :defaultOpen="!hasExistingNote">
				<template #label>
					{{ i18n.ts._moonArchive.notePublishSection }}
					<span v-if="hasExistingNote" :class="$style.postedBadge">{{ i18n.ts._moonArchive.alreadyPostedBadge }}</span>
				</template>
				<div class="_gaps_s">
					<div v-if="hasExistingNote" :class="$style.existingNoteHint">
						<i class="ti ti-note"></i> {{ i18n.ts._moonArchive.alreadyPostedNoteHint }}
					</div>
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
						<template #label>{{ isTrpgMode ? i18n.ts._moonArchive.includeSessionUrlLabel : i18n.ts._moonArchive.includeEventUrlLabel }}</template>
						<template v-if="visibility === 'private'" #caption>{{ isTrpgMode ? i18n.ts._moonArchive.includeSessionUrlPrivateHint : i18n.ts._moonArchive.includeEventUrlPrivateHint }}</template>
					</MkSwitch>
					<MkSwitch v-if="coverFileId" v-model="attachCoverFile">
						<template #label>{{ i18n.ts._moonArchive.attachCoverToNoteLabel }}</template>
						<template #caption>{{ i18n.ts._moonArchive.attachCoverToNoteCaption }}</template>
					</MkSwitch>
					<MkInput v-model="noteCw" :placeholder="i18n.ts._moonArchive.optionalPlaceholder">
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
			<template v-else-if="isCalendarContext">
				<MkButton v-if="!postNoteOnSave" primary :disabled="saving" @click="saveOnly">
					<i class="ti ti-calendar-check"></i> {{ props.promoteFromWant ? i18n.ts._moonArchive.promoteToCalendarConfirm : i18n.ts._moonArchive.saveSchedule }}
				</MkButton>
				<MkButton v-else primary :disabled="saving" @click="saveAndPost">
					<i class="ti ti-send"></i> {{ hasExistingNote ? i18n.ts._moonArchive.repostNoteBtn : i18n.ts._moonArchive.saveAndPost }}
				</MkButton>
			</template>
			<template v-else-if="hasExistingNote">
				<MkButton :disabled="saving" @click="saveAndPost">{{ i18n.ts._moonArchive.repostNoteBtn }}</MkButton>
				<MkButton primary :disabled="saving" @click="saveOnly">{{ i18n.ts._moonArchive.saveChangesOnly }}</MkButton>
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
	expandRecurringLocalSchedules,
	getSavedDefaultVisibility,
	MOON_ALLOWED_IMAGE_TYPES,
	MOON_MAX_DETAIL_IMAGES,
	MOON_REMINDER_PRESETS,
	renderMoonMemoNotePreview,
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
	MoonRecurrenceFreq,
	MoonSessionEntryType,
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
	promoteFromWant?: boolean;
	finishReportMode?: boolean;
	defaultStatus?: MoonSessionStatus;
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
const createdSessionId = ref<string | null>(props.session?.id ?? null);

function pad2(n: number): string {
	return String(n).padStart(2, '0');
}

function toLocalInput(iso: string | null, allDay: boolean): string {
	if (!iso) return '';
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	const datePart = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
	if (allDay) return datePart;
	return `${datePart}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function fromLocalInput(val: string, allDay: boolean): string | null {
	if (!val.trim()) return null;
	const d = allDay ? new Date(`${val.slice(0, 10)}T00:00:00`) : new Date(val);
	if (Number.isNaN(d.getTime())) return null;
	return d.toISOString();
}

function todayDateKey(): string {
	const d = new Date();
	return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function addDaysToDateKey(dateKey: string, days: number): string {
	const d = new Date(`${dateKey.slice(0, 10)}T00:00:00`);
	if (Number.isNaN(d.getTime())) return todayDateKey();
	d.setDate(d.getDate() + days);
	return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

const isCalendarContext = computed(() => Boolean(props.calendarMode || props.promoteFromWant));
const hasExistingNote = computed(() => Boolean(props.session?.noteId));

// 種別（通常メモ vs TRPG）
const initialIsTrpg = (() => {
	if (props.promoteFromWant || props.finishReportMode) return true;
	if (props.session) return props.session.entryType !== 'memo';
	if (props.calendarMode) return false;
	return true;
})();
const isTrpgMode = ref(initialIsTrpg);

const showEntryTypeToggle = computed(() => {
	if (props.promoteFromWant || props.finishReportMode) return false;
	return Boolean(props.calendarMode || props.session?.entryType === 'memo');
});

const showTopScheduleBlock = computed(() => {
	if (props.finishReportMode) return false;
	return Boolean(props.calendarMode || props.promoteFromWant || !isTrpgMode.value);
});

const dialogTitle = computed(() => {
	if (props.promoteFromWant) return i18n.ts._moonArchive.promoteToCalendarTitle;
	if (props.finishReportMode) return i18n.ts._moonArchive.finishTrpgReportTitle;
	if (props.session) {
		return (!isTrpgMode.value || isCalendarContext.value)
			? i18n.ts._moonArchive.editScheduleEvent
			: i18n.ts._moonArchive.editSession;
	}
	if (props.calendarMode) return i18n.ts._moonArchive.addScheduleEvent;
	return i18n.ts._moonArchive.newSession;
});

const defaultTemplate = (!props.session && !props.calendarMode && !props.promoteFromWant)
	? (props.templates.find(t => t.isDefault) ?? null)
	: null;

const system = ref(props.session?.system ?? (props.calendarMode ? '' : (defaultTemplate?.defaultSystem ?? '')));
const scenarioTitle = ref(props.session?.scenarioTitle ?? '');
const location = ref(props.session?.location ?? '');
const playedAtLocal = ref(toLocalInput(props.session?.playedAt ?? null, false));
const playedEndAtLocal = ref(toLocalInput(props.session?.playedEndAt ?? null, false));
const coverFileId = ref<string | null>(props.session?.coverFileId ?? null);
const sessionAccentColor = ref(props.session?.accentColor ?? '');
const sessionColorPicker = ref(/^#[0-9a-fA-F]{6}$/.test(props.session?.accentColor ?? '') ? (props.session?.accentColor ?? '#8b5cf6') : '#8b5cf6');
watch(sessionAccentColor, val => {
	if (/^#[0-9a-fA-F]{6}$/.test(val.trim())) {
		sessionColorPicker.value = val.trim();
	}
});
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
		: (props.calendarMode || props.promoteFromWant)
			? []
			: defaultTemplate?.defaultRoles.length
				? defaultTemplate.defaultRoles.map(role => ({ role, pcName: '', plName: '', user: null }))
				: [],
);

// 日時・複数日程・繰り返し・通知設定
const existingSchedules = props.session?.schedules ?? [];
const initialDateBase = props.initialScheduleDate || todayDateKey();
const defaultTimeForMode = (trpg: boolean) => (trpg ? '21:00' : '10:00');
const initialDefaultTime = defaultTimeForMode(initialIsTrpg);

const primaryAllDay = ref(existingSchedules[0]?.allDay ?? false);
const primaryStartLocal = ref(
	existingSchedules[0]
		? toLocalInput(existingSchedules[0].startAt, existingSchedules[0].allDay)
		: `${initialDateBase}T${initialDefaultTime}`,
);
const primaryEndLocal = ref(
	existingSchedules[0]
		? toLocalInput(existingSchedules[0].endAt, existingSchedules[0].allDay)
		: '',
);
const savedStartTime = ref(primaryStartLocal.value.includes('T') ? primaryStartLocal.value.slice(11, 16) : initialDefaultTime);
const savedEndTime = ref(primaryEndLocal.value.includes('T') ? primaryEndLocal.value.slice(11, 16) : '');

const multiScheduleMode = ref(existingSchedules.length > 1);
const recurringMode = ref(false);
const primaryScheduleId = ref<string | undefined>(existingSchedules[0]?.id);

const schedules = ref<{ id?: string; label: string; startLocal: string; endLocal: string; allDay: boolean }[]>(
	existingSchedules.length > 0
		? existingSchedules.map(sc => ({
			id: sc.id,
			label: sc.label ?? '',
			startLocal: toLocalInput(sc.startAt, sc.allDay),
			endLocal: toLocalInput(sc.endAt, sc.allDay),
			allDay: sc.allDay,
		}))
		: [],
);

const selectedReminderOffsets = ref<number[]>(
	existingSchedules[0]?.remindMinutesBefore?.length
		? [...existingSchedules[0].remindMinutesBefore]
		: (isCalendarContext.value ? [60] : []),
);

const { model: recurrenceFreq, def: recurrenceFreqDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.recurrenceDaily, value: 'daily' as MoonRecurrenceFreq },
		{ label: i18n.ts._moonArchive.recurrenceWeekly, value: 'weekly' as MoonRecurrenceFreq },
		{ label: i18n.ts._moonArchive.recurrenceBiweekly, value: 'biweekly' as MoonRecurrenceFreq },
		{ label: i18n.ts._moonArchive.recurrenceMonthly, value: 'monthly' as MoonRecurrenceFreq },
	],
	initialValue: 'weekly' as MoonRecurrenceFreq,
});

const { model: recurrenceEndMode, def: recurrenceEndModeDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.recurrenceByCount, value: 'count' as 'count' | 'until' },
		{ label: i18n.ts._moonArchive.recurrenceByUntil, value: 'until' as 'count' | 'until' },
	],
	initialValue: 'count' as 'count' | 'until',
});

const recurrenceCount = ref(4);
const recurrenceUntilDate = ref('');

watch(isTrpgMode, (nextTrpg, prevTrpg) => {
	// 新規作成でまだ既定時刻のままなら通常メモ(10:00)⇔TRPG(21:00)へ自然に合わせる
	if (!props.session && !primaryAllDay.value && primaryStartLocal.value.endsWith(`T${defaultTimeForMode(prevTrpg)}`)) {
		const nextTime = defaultTimeForMode(nextTrpg);
		primaryStartLocal.value = `${primaryStartLocal.value.slice(0, 10)}T${nextTime}`;
		savedStartTime.value = nextTime;
	}
});

watch(primaryAllDay, (allDay) => {
	if (allDay) {
		if (primaryStartLocal.value.includes('T')) {
			savedStartTime.value = primaryStartLocal.value.slice(11, 16) || defaultTimeForMode(isTrpgMode.value);
			primaryStartLocal.value = primaryStartLocal.value.slice(0, 10);
		}
		if (primaryEndLocal.value.includes('T')) {
			savedEndTime.value = primaryEndLocal.value.slice(11, 16);
			primaryEndLocal.value = primaryEndLocal.value.slice(0, 10);
		}
	} else {
		if (primaryStartLocal.value && !primaryStartLocal.value.includes('T')) {
			primaryStartLocal.value = `${primaryStartLocal.value}T${savedStartTime.value || defaultTimeForMode(isTrpgMode.value)}`;
		}
		if (primaryEndLocal.value && !primaryEndLocal.value.includes('T')) {
			primaryEndLocal.value = `${primaryEndLocal.value}T${savedEndTime.value || '23:00'}`;
		}
	}
});

async function onToggleMultiSchedule(next: boolean) {
	if (next) {
		recurringMode.value = false;
		if (schedules.value.length <= 1) {
			schedules.value = [{
				id: schedules.value[0]?.id ?? primaryScheduleId.value,
				label: schedules.value[0]?.label || 'Day1',
				startLocal: primaryStartLocal.value || `${initialDateBase}T${defaultTimeForMode(isTrpgMode.value)}`,
				endLocal: primaryEndLocal.value,
				allDay: primaryAllDay.value,
			}];
		}
		multiScheduleMode.value = true;
		return;
	}

	if (schedules.value.length > 1) {
		const { canceled } = await os.confirm({
			type: 'warning',
			text: i18n.tsx._moonArchive.multiScheduleOffConfirm({ count: schedules.value.length - 1 }),
		});
		if (canceled) return;
	}
	if (schedules.value[0]) {
		primaryScheduleId.value = schedules.value[0].id;
		primaryAllDay.value = schedules.value[0].allDay;
		primaryStartLocal.value = schedules.value[0].startLocal;
		primaryEndLocal.value = schedules.value[0].endLocal;
	}
	multiScheduleMode.value = false;
}

watch(recurringMode, (on) => {
	if (on) {
		if (multiScheduleMode.value && schedules.value[0]) {
			primaryAllDay.value = schedules.value[0].allDay;
			primaryStartLocal.value = schedules.value[0].startLocal;
			primaryEndLocal.value = schedules.value[0].endLocal;
		}
		multiScheduleMode.value = false;
	}
});

watch(recurrenceEndMode, (mode) => {
	if (mode === 'until' && !recurrenceUntilDate.value) {
		const base = primaryStartLocal.value.slice(0, 10) || initialDateBase;
		recurrenceUntilDate.value = addDaysToDateKey(base, 30);
	}
});

const recurringPreview = computed(() => {
	if (!recurringMode.value) return [];
	return expandRecurringLocalSchedules({
		startLocal: primaryStartLocal.value,
		endLocal: primaryEndLocal.value,
		allDay: primaryAllDay.value,
		freq: recurrenceFreq.value,
		mode: recurrenceEndMode.value,
		count: recurrenceCount.value || 4,
		untilDate: recurrenceUntilDate.value,
	});
});

function toggleReminderOffset(mins: number) {
	if (selectedReminderOffsets.value.includes(mins)) {
		selectedReminderOffsets.value = selectedReminderOffsets.value.filter(x => x !== mins);
	} else {
		selectedReminderOffsets.value = [...selectedReminderOffsets.value, mins].sort((a, b) => a - b);
	}
}

function reminderPresetLabel(key: (typeof MOON_REMINDER_PRESETS)[number]['i18nKey']): string {
	return i18n.ts._moonArchive[key];
}

const outcome = ref(props.session?.outcome ?? '');
const comment = ref(props.session?.comment ?? '');
const spoilerComment = ref(props.session?.spoilerComment ?? '');
const memo = ref(props.session?.memo ?? '');

const trpgDetailsDefaultOpen = computed(() => {
	if (props.finishReportMode) return true;
	if (!props.session) return !isCalendarContext.value;
	return Boolean(
		props.session.playStyle
		|| props.session.participationRole
		|| props.session.kp
		|| props.session.kpUser
		|| props.session.skp
		|| props.session.skpUser
		|| props.session.participants.length > 0
		|| props.session.characters.length > 0
		|| props.session.outcome,
	);
});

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
	initialValue: (
		props.finishReportMode
			? 'done'
			: props.promoteFromWant
				? 'planned'
				: props.session?.status
					?? props.defaultStatus
					?? (props.calendarMode || props.initialScheduleDate ? 'planned' : 'done')
	) as MoonSessionStatus,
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
	initialValue: props.session?.calendarId
		?? (isCalendarContext.value
			? (props.calendars.find(c => c.visibility !== 'private')?.id ?? props.calendars[0]?.id ?? '')
			: ''),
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

const postNoteOnSave = ref(!isCalendarContext.value && !hasExistingNote.value);
const noteLocalOnly = ref(false);
const includeSessionUrl = ref(initialSessionVisibility !== 'private');
const attachCoverFile = ref(true);
const noteCw = ref('');
const useCustomPostText = ref(false);
const customPostText = ref('');

// 非公開カレンダー一時選択時の退避値（戻した際に復元するため）
const prePrivateVisibility = ref<MoonArchiveVisibility | null>(null);
const prePrivateIncludeUrl = ref<boolean | null>(null);

watch(isPrivateCalendar, (priv, prev) => {
	if (priv) {
		if (!prev) {
			prePrivateVisibility.value = visibility.value;
			prePrivateIncludeUrl.value = includeSessionUrl.value;
		}
		visibility.value = 'private';
		postNoteOnSave.value = false;
		includeSessionUrl.value = false;
	} else if (prev) {
		if (prePrivateVisibility.value != null) {
			visibility.value = prePrivateVisibility.value;
			prePrivateVisibility.value = null;
		}
		if (prePrivateIncludeUrl.value != null) {
			includeSessionUrl.value = prePrivateIncludeUrl.value;
			prePrivateIncludeUrl.value = null;
		}
	}
}, { immediate: true });

const previewSessionUrl = computed(() => {
	if (!includeSessionUrl.value) return null;
	const idPart = createdSessionId.value ?? '<ID>';
	return `${window.location.origin}/moon/sessions/${idPart}`;
});

const previewScheduleSummary = computed(() => {
	const list = collectSchedulesPayload();
	if (list.length === 0) return null;
	const first = list[0];
	const fmt = (iso: string, allDay: boolean) => {
		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return '';
		const dp = `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
		if (allDay) return `${dp}（終日）`;
		return `${dp} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
	};
	const startStr = fmt(first.startAt, first.allDay);
	const endStr = first.endAt ? ` 〜 ${fmt(first.endAt, first.allDay)}` : '';
	const extra = list.length > 1 ? `（ほか${list.length - 1}件）` : '';
	return `${startStr}${endStr}${extra}`;
});

const renderedPreview = computed(() => {
	if (!isTrpgMode.value) {
		return renderMoonMemoNotePreview({
			title: scenarioTitle.value,
			scheduleSummary: previewScheduleSummary.value,
			location: location.value,
			participants: participants.value,
			status: resolveStatusForPayload(collectSchedulesPayload()),
			comment: comment.value,
			externalUrls: externalUrls.value,
			sessionUrl: previewSessionUrl.value,
		});
	}
	return renderMoonReportPreview({
		system: system.value,
		scenarioTitle: scenarioTitle.value,
		kp: kp.value,
		skp: skp.value,
		participants: participants.value,
		outcome: outcome.value,
		comment: comment.value,
		externalUrls: externalUrls.value,
		sessionUrl: previewSessionUrl.value,
	}, activeFormatTemplate.value);
});

watch(selectedTemplateId, (newId) => {
	if (!newId) {
		activeFormatTemplate.value = DEFAULT_MOON_REPORT_TEMPLATE;
		return;
	}
	const tpl = props.templates.find(t => t.id === newId);
	if (!tpl) return;
	if (tpl.defaultSystem && !system.value.trim()) system.value = tpl.defaultSystem;
	activeFormatTemplate.value = tpl.formatTemplate || DEFAULT_MOON_REPORT_TEMPLATE;
	if (!isPrivateCalendar.value && !props.session) {
		visibility.value = tpl.defaultVisibility;
	}
	if (tpl.defaultClipId && !clipId.value) clipId.value = tpl.defaultClipId;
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
		role: isTrpgMode.value && !isCalendarContext.value ? `HO${participants.value.length + 1}` : '',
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
	schedules.value.push({
		label: `Day${schedules.value.length + 1}`,
		startLocal: `${initialDateBase}T${defaultTimeForMode(isTrpgMode.value)}`,
		endLocal: '',
		allDay: false,
	});
}

function toggleTag(id: string) {
	if (selectedTagIds.value.includes(id)) {
		selectedTagIds.value = selectedTagIds.value.filter(x => x !== id);
	} else {
		selectedTagIds.value = [...selectedTagIds.value, id];
	}
}

function collectSchedulesPayload() {
	const remind = [...selectedReminderOffsets.value];
	let rawRows: { id?: string; label: string; startLocal: string; endLocal: string; allDay: boolean }[];

	if (showTopScheduleBlock.value) {
		if (recurringMode.value) {
			rawRows = recurringPreview.value;
		} else if (multiScheduleMode.value) {
			rawRows = schedules.value;
		} else {
			rawRows = primaryStartLocal.value.trim()
				? [{
					id: primaryScheduleId.value,
					label: '',
					startLocal: primaryStartLocal.value,
					endLocal: primaryEndLocal.value,
					allDay: primaryAllDay.value,
				}]
				: [];
		}
	} else {
		rawRows = schedules.value;
	}

	return rawRows
		.map(sc => {
			const startAt = fromLocalInput(sc.startLocal, sc.allDay);
			if (!startAt) return null;
			return {
				...(sc.id ? { id: sc.id } : {}),
				label: sc.label.trim() || null,
				startAt,
				endAt: fromLocalInput(sc.endLocal, sc.allDay),
				allDay: sc.allDay,
				remindMinutesBefore: remind,
			};
		})
		.filter((x): x is NonNullable<typeof x> => x != null);
}

function resolveStatusForPayload(parsedSchedules: { startAt: string }[]): MoonSessionStatus {
	if (props.promoteFromWant) return 'planned';
	if (props.finishReportMode) return 'done';
	if (isCalendarContext.value) {
		if (props.session && props.session.status !== 'want') {
			return props.session.status;
		}
		if (parsedSchedules.length > 0) {
			const startOfToday = new Date();
			startOfToday.setHours(0, 0, 0, 0);
			const anyUpcoming = parsedSchedules.some(sc => new Date(sc.startAt).getTime() >= startOfToday.getTime());
			return anyUpcoming ? 'planned' : 'done';
		}
		return 'planned';
	}
	return status.value;
}

function buildPayload() {
	const parsedSchedules = collectSchedulesPayload();
	const entryType: MoonSessionEntryType = isTrpgMode.value ? 'trpg' : 'memo';
	const resolvedStatus = resolveStatusForPayload(parsedSchedules);
	const effectiveIsRecurring = recurringMode.value
		? parsedSchedules.length > 1
		: Boolean(props.session?.isRecurring && parsedSchedules.length > 1);

	return {
		calendarId: calendarId.value || null,
		entryType,
		visibility: visibility.value,
		status: resolvedStatus,
		location: location.value.trim() || null,
		isRecurring: effectiveIsRecurring,
		system: isTrpgMode.value ? system.value : '',
		playStyle: isTrpgMode.value ? playStyle.value : '',
		participationRole: isTrpgMode.value ? participationRole.value : '',
		playedAt: showTopScheduleBlock.value
			? (parsedSchedules[0]?.startAt ?? null)
			: fromLocalInput(playedAtLocal.value, false),
		playedEndAt: showTopScheduleBlock.value
			? (parsedSchedules[0]?.endAt ?? null)
			: fromLocalInput(playedEndAtLocal.value, false),
		scenarioTitle: scenarioTitle.value.trim(),
		kp: isTrpgMode.value ? (kp.value.trim() || null) : null,
		kpUser: isTrpgMode.value ? kpUser.value : null,
		skp: isTrpgMode.value ? (skp.value.trim() || null) : null,
		skpUser: isTrpgMode.value ? skpUser.value : null,
		participants: participants.value.map(p => ({
			role: p.role,
			pcName: isTrpgMode.value ? p.pcName : '',
			plName: p.plName,
			user: p.user ?? null,
		})),
		outcome: isTrpgMode.value ? (outcome.value.trim() || null) : null,
		comment: comment.value.trim() || null,
		spoilerComment: isTrpgMode.value ? (spoilerComment.value.trim() || null) : null,
		memo: memo.value.trim() || null,
		externalUrls: externalUrls.value.filter(u => u.url.trim().length > 0),
		accentColor: sessionAccentColor.value.trim() || null,
		coverFileId: coverFileId.value,
		detailFileIds: detailFiles.value.map(f => f.id),
		characterLinks: isTrpgMode.value
			? characterLinks.value.map(cl => ({
				characterId: cl.characterId,
				roleLabel: cl.roleLabel.trim() || null,
			}))
			: [],
		clipId: clipId.value || null,
		tagIds: selectedTagIds.value,
		schedules: parsedSchedules,
	};
}

async function saveRecord(): Promise<MoonPackedSession | null> {
	if (!scenarioTitle.value.trim()) {
		await os.alert({
			type: 'error',
			text: isTrpgMode.value ? i18n.ts._moonArchive.scenarioTitleRequired : i18n.ts._moonArchive.eventTitleRequired,
		});
		return null;
	}
	if (showTopScheduleBlock.value && recurringMode.value && recurrenceEndMode.value === 'until' && recurringPreview.value.length === 0) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.recurrenceUntilRequired });
		return null;
	}
	const payload = buildPayload();
	if (isCalendarContext.value && payload.schedules.length === 0) {
		await os.alert({ type: 'error', text: i18n.ts._moonArchive.scheduleDateRequired });
		return null;
	}
	if (!isPrivateCalendar.value) {
		saveDefaultVisibility('session', visibility.value);
	}
	if (createdSessionId.value) {
		return await (misskeyApi as any)('moon/archive/sessions/update', {
			id: createdSessionId.value,
			...payload,
		}) as MoonPackedSession;
	}
	const created = await (misskeyApi as any)('moon/archive/sessions/create', payload) as MoonPackedSession;
	createdSessionId.value = created.id;
	emit('saved', created);
	return created;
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
	if (hasExistingNote.value) {
		const { canceled } = await os.confirm({
			type: 'warning',
			text: i18n.ts._moonArchive.repostNoteConfirm,
		});
		if (canceled) return;
	}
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
		}) as { noteId: string; session: MoonPackedSession; clipWarning?: string };
		emit('saved', postRes.session);
		if (postRes.clipWarning) {
			await os.alert({ type: 'warning', text: postRes.clipWarning });
		} else {
			os.success();
		}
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
	padding: 18px 20px;
}

.sectionCard {
	padding: 14px;
	border-radius: 10px;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.dividerSubBlock {
	padding-top: 10px;
	border-top: 1px solid var(--MI_THEME-divider);
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.sectionHeadingRow {
	display: flex;
	justify-content: space-between;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
}

.sectionHeading {
	font-size: 0.9em;
	font-weight: 700;
	display: inline-flex;
	align-items: center;
	gap: 6px;
}

.inlineSwitches {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 12px;
}

.entryTypeBar {
	padding-top: 6px;
	border-top: 1px solid var(--MI_THEME-divider);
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

.scheduleCard {
	padding: 10px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.scheduleRowControls {
	display: flex;
	align-items: flex-end;
	justify-content: space-between;
	gap: 8px;
}

.recurringPreviewBox,
.recurringEditHint {
	display: flex;
	align-items: flex-start;
	gap: 8px;
	padding: 8px 10px;
	border-radius: 8px;
	font-size: 0.82em;
	background: var(--MI_THEME-accentedBg);
}

.existingNoteHint {
	display: flex;
	align-items: center;
	gap: 6px;
	font-size: 0.82em;
	opacity: 0.85;
	margin-bottom: 6px;
}

.postedBadge {
	margin-left: 6px;
	padding: 1px 7px;
	border-radius: 999px;
	font-size: 0.78em;
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
}

.reminderSection {
	padding-top: 8px;
	border-top: 1px solid var(--MI_THEME-divider);
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.reminderHeader {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 8px;
}

.clearRemindersBtn {
	font-size: 0.78em;
	opacity: 0.75;
	text-decoration: underline;
}

.reminderChips {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.reminderChip {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 4px 10px;
	border-radius: 999px;
	font-size: 0.8em;
	background: var(--MI_THEME-bg);
	border: 1px solid var(--MI_THEME-divider);
	opacity: 0.78;
}

.reminderChipActive {
	opacity: 1;
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	border-color: var(--MI_THEME-accent);
}

.subGroupBox {
	padding: 12px;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.subGroupTitle {
	font-size: 0.86em;
	font-weight: 700;
	display: inline-flex;
	align-items: center;
	gap: 5px;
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
	background: var(--MI_THEME-panel);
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
	background: var(--MI_THEME-panel);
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
	border-radius: var(--MI-radius);
	font-size: 0.84em;
	background: var(--MI_THEME-infoWarnBg);
	color: var(--MI_THEME-infoWarnFg);
}

.coverSection {
	padding: 12px 14px;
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
	background: var(--MI_THEME-panel);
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
	font-size: 0.84em;
	padding: 10px 12px;
	border-radius: var(--MI-radius);
	background: var(--MI_THEME-infoWarnBg);
	color: var(--MI_THEME-infoWarnFg);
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

.accentColorRow {
	display: flex;
	align-items: center;
	gap: 8px;
}

.accentColorPicker {
	width: 38px;
	height: 36px;
	border: 1px solid var(--MI_THEME-divider);
	border-radius: calc(var(--MI-radius) / 2);
	background: transparent;
	padding: 2px;
	cursor: pointer;
	flex-shrink: 0;
}
</style>
