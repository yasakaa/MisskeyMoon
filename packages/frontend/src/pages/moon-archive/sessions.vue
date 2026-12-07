<!--
SPDX-FileCopyrightText: MisskeyMoon contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader v-model:tab="tab" :actions="headerActions" :tabs="headerTabs">
	<div class="_spacer" :style="tab === 'sessions' ? '--MI_SPACER-w: 1240px;' : '--MI_SPACER-w: 960px;'">
		<div v-if="tab === 'sessions'" class="_gaps_m">
			<div :class="$style.viewBar">
				<div :class="$style.viewSwitch">
					<button
						type="button"
						class="_button"
						:class="[$style.viewTab, viewMode === 'gallery' ? $style.viewTabActive : null]"
						@click="viewMode = 'gallery'"
					>
						<i class="ti ti-layout-grid"></i> {{ i18n.ts._moonArchive.viewGallery }}
					</button>
					<button
						type="button"
						class="_button"
						:class="[$style.viewTab, viewMode === 'table' ? $style.viewTabActive : null]"
						@click="viewMode = 'table'"
					>
						<i class="ti ti-table"></i> {{ i18n.ts._moonArchive.viewTable }}
					</button>
					<button
						type="button"
						class="_button"
						:class="[$style.viewTab, viewMode === 'feed' ? $style.viewTabActive : null]"
						@click="viewMode = 'feed'"
					>
						<i class="ti ti-list-details"></i> {{ i18n.ts._moonArchive.viewFeed }}
					</button>
				</div>

				<div v-if="knownYears.length > 0" :class="$style.yearTabs">
					<button
						type="button"
						class="_button"
						:class="[$style.yearChip, selectedYear === null ? $style.yearChipActive : null]"
						@click="selectYear(null)"
					>
						{{ i18n.ts.all }}
					</button>
					<button
						v-for="yr in knownYears"
						:key="yr"
						type="button"
						class="_button"
						:class="[$style.yearChip, selectedYear === yr ? $style.yearChipActive : null]"
						@click="selectYear(selectedYear === yr ? null : yr)"
					>
						{{ yr }}
					</button>
				</div>

				<div :class="$style.shareActions">
					<MkA :to="props.username ? `/@${props.username}/calendar` : '/moon/calendar'" class="_link" :class="$style.navChip">
						<i class="ti ti-calendar-event"></i> {{ i18n.ts._moonArchive.calendarTitle }}
					</MkA>
					<MkA :to="props.username ? `/@${props.username}/characters` : '/moon/characters'" class="_link" :class="$style.navChip">
						<i class="ti ti-users"></i> {{ i18n.ts._moonArchive.openCharacterEncyclopedia }}
					</MkA>
					<MkA :to="props.username ? `/@${props.username}/archive-tags` : '/moon/tags'" class="_link" :class="$style.navChip">
						<i class="ti ti-hash"></i> {{ i18n.ts._moonArchive.openTagHub }}
					</MkA>
					<MkButton v-if="isOwnArchive && $i" inline @click="copyPublicArchiveUrl">
						<i class="ti ti-link"></i> {{ i18n.ts._moonArchive.copyPublicArchiveUrl }}
					</MkButton>
				</div>
			</div>

			<div :class="$style.filters">
				<MkInput v-model="searchQuery" type="search" :debounce="true" style="flex: 1; min-width: 200px;">
					<template #prefix><i class="ti ti-search"></i></template>
					<template #label>{{ i18n.ts.search }}</template>
				</MkInput>
				<MkSelect v-if="knownSystems.length > 0" v-model="systemFilter" :items="systemFilterDef" style="min-width: 140px;">
					<template #label>{{ i18n.ts._moonArchive.system }}</template>
				</MkSelect>
				<MkSelect v-model="statusFilter" :items="statusFilterDef" style="min-width: 140px;">
					<template #label>{{ i18n.ts._moonArchive.status }}</template>
				</MkSelect>
				<MkSelect v-model="playStyleFilter" :items="playStyleFilterDef" style="min-width: 130px;">
					<template #label>{{ i18n.ts._moonArchive.playStyle }}</template>
				</MkSelect>
				<MkSelect v-model="roleFilter" :items="roleFilterDef" style="min-width: 130px;">
					<template #label>{{ i18n.ts._moonArchive.participationRole }}</template>
				</MkSelect>
				<MkSelect v-if="characters.length > 0" v-model="characterFilter" :items="characterFilterDef" style="min-width: 150px;">
					<template #label>{{ i18n.ts._moonArchive.characterFilter }}</template>
				</MkSelect>
				<MkSelect v-model="sortOrder" :items="sortOrderDef" style="min-width: 170px;">
					<template #label>{{ i18n.ts._moonArchive.sortOrder }}</template>
				</MkSelect>
				<MkSelect v-if="calendars.length > 0" v-model="calendarFilter" :items="calendarFilterDef" style="min-width: 150px;">
					<template #label>{{ i18n.ts._moonArchive.calendar }}</template>
				</MkSelect>
				<MkButton inline @click="showDateFilter = !showDateFilter">
					<i class="ti ti-calendar-search"></i> {{ i18n.ts._moonArchive.dateRange }}
				</MkButton>
				<MkButton v-if="hasActiveFilters" inline @click="resetFilters">
					<i class="ti ti-refresh"></i> {{ i18n.ts._moonArchive.resetFilters }}
				</MkButton>
			</div>

			<div v-if="showDateFilter" :class="$style.dateFilterRow" class="_panel">
				<MkInput v-model="dateFromInput" type="date" style="max-width: 200px;">
					<template #label>{{ i18n.ts._moonArchive.dateFrom }}</template>
				</MkInput>
				<MkInput v-model="dateToInput" type="date" style="max-width: 200px;">
					<template #label>{{ i18n.ts._moonArchive.dateTo }}</template>
				</MkInput>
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

			<!-- Gallery / Card View -->
			<div v-else-if="viewMode === 'gallery'" :class="$style.galleryGrid">
				<article v-for="s in sessions" :key="s.id" class="_panel" :class="$style.galleryCard">
					<div :class="$style.galleryCoverWrap">
						<MkA :to="`/moon/sessions/${s.id}`" :class="$style.galleryCoverLink">
							<img
								v-if="s.coverFile"
								:src="s.coverFile.thumbnailUrl ?? s.coverFile.url"
								:alt="s.scenarioTitle"
								loading="lazy"
								:class="$style.galleryCoverImg"
							/>
							<div v-else :class="$style.galleryCoverPlaceholder">
								<i class="ti ti-notebook"></i>
								<span v-if="s.system">{{ s.system }}</span>
							</div>
						</MkA>
						<div v-if="isOwnArchive" :class="$style.galleryCardOverlayActions">
							<button
								type="button"
								class="_button"
								:class="$style.iconActionBtn"
								:title="i18n.ts.edit"
								@click.stop="openEditor(s)"
							>
								<i class="ti ti-pencil"></i>
							</button>
						</div>
					</div>

					<div :class="$style.galleryBody">
						<MkA :to="`/moon/sessions/${s.id}`" :class="$style.galleryTitleLink">
							<i class="ti ti-file-text" :class="$style.galleryTitleIcon"></i>
							<span :class="$style.galleryTitle">{{ s.scenarioTitle }}</span>
						</MkA>

						<div :class="$style.galleryDate">{{ formatMoonSessionDateRange(s) }}</div>

						<div :class="$style.galleryBadges">
							<span v-if="s.system" :class="$style.badgeSystem">{{ s.system }}</span>
							<span v-if="s.participationRole" :class="$style.badgeRole">{{ participationRoleLabel(s.participationRole) }}</span>
							<span v-if="s.playStyle" :class="$style.badgeStyle">{{ playStyleLabel(s.playStyle) }}</span>
							<span v-if="s.status !== 'done'" :class="$style.statusBadge">{{ statusLabel(s.status) }}</span>
							<span v-if="s.outcome" :class="$style.badgeOutcome" :title="s.outcome">{{ s.outcome }}</span>
							<span v-if="isOwnArchive && s.effectiveVisibility !== 'public'" :class="$style.visBadge">
								{{ visibilityLabel(s.effectiveVisibility) }}
							</span>
						</div>

						<div v-if="s.characters.length > 0" :class="$style.galleryCharRow">
							<MkA
								v-for="ch in s.characters"
								:key="ch.characterId"
								:to="`/moon/characters/${ch.characterId}`"
								:class="$style.galleryCharChip"
							>
								<span :class="$style.charColorDot" :style="{ background: ch.themeColor || 'var(--MI_THEME-accent)' }"></span>
								<span>{{ ch.name }}</span>
							</MkA>
						</div>

						<div v-else-if="s.participants.length > 0" :class="$style.galleryPcLine" :title="formatParticipantsCompact(s.participants)">
							<i class="ti ti-users"></i> {{ formatParticipantsCompact(s.participants) }}
						</div>

						<div v-if="s.tags.length > 0" :class="$style.galleryTags">
							<span v-for="t in s.tags" :key="t.id" :class="$style.miniTag">#{{ t.name }}</span>
						</div>
					</div>
				</article>
			</div>

			<!-- Table View -->
			<div v-else-if="viewMode === 'table'" class="_panel" :class="$style.tableWrap">
				<table :class="$style.table">
					<thead>
						<tr>
							<th>{{ i18n.ts._moonArchive.tableDate }}</th>
							<th>{{ i18n.ts._moonArchive.tableTitle }}</th>
							<th>{{ i18n.ts._moonArchive.system }}</th>
							<th>{{ i18n.ts._moonArchive.playStyle }}</th>
							<th>{{ i18n.ts._moonArchive.participationRole }}</th>
							<th>{{ i18n.ts._moonArchive.characterFilter }}</th>
							<th>{{ i18n.ts._moonArchive.tableResult }}</th>
							<th>GM / KP</th>
							<th>PC / PL</th>
							<th>{{ i18n.ts._moonArchive.tableLinks }}</th>
							<th v-if="isOwnArchive"></th>
						</tr>
					</thead>
					<tbody>
						<tr v-for="s in sessions" :key="s.id">
							<td :class="$style.tdNowrap">{{ formatMoonSessionDateRange(s) }}</td>
							<td :class="$style.tdTitle">
								<MkA :to="`/moon/sessions/${s.id}`" :class="$style.tableTitleLink">
									<img
										v-if="s.coverFile"
										:src="s.coverFile.thumbnailUrl ?? s.coverFile.url"
										:alt="s.scenarioTitle"
										loading="lazy"
										:class="$style.tableThumb"
									/>
									<span>{{ s.scenarioTitle }}</span>
								</MkA>
							</td>
							<td :class="$style.tdNowrap">
								<span v-if="s.system" :class="$style.badgeSystem">{{ s.system }}</span>
							</td>
							<td :class="$style.tdNowrap">
								<span v-if="s.playStyle" :class="$style.badgeStyle">{{ playStyleLabel(s.playStyle) }}</span>
							</td>
							<td :class="$style.tdNowrap">
								<span v-if="s.participationRole" :class="$style.badgeRole">{{ participationRoleLabel(s.participationRole) }}</span>
							</td>
							<td :class="$style.tdNowrap">
								<div v-if="s.characters.length > 0" :class="$style.tableCharList">
									<MkA
										v-for="ch in s.characters"
										:key="ch.characterId"
										:to="`/moon/characters/${ch.characterId}`"
										:class="$style.galleryCharChip"
									>
										<span :class="$style.charColorDot" :style="{ background: ch.themeColor || 'var(--MI_THEME-accent)' }"></span>
										<span>{{ ch.name }}</span>
									</MkA>
								</div>
							</td>
							<td :class="$style.tdClamp">
								<span v-if="s.outcome" :class="$style.badgeOutcome">{{ s.outcome }}</span>
								<span v-else-if="s.status !== 'done'" :class="$style.statusBadge">{{ statusLabel(s.status) }}</span>
							</td>
							<td :class="$style.tdClamp">{{ [s.kp, s.skp ? `SKP:${s.skp}` : ''].filter(Boolean).join(' / ') }}</td>
							<td :class="$style.tdClamp" :title="formatParticipantsCompact(s.participants)">
								{{ formatParticipantsCompact(s.participants) }}
							</td>
							<td :class="$style.tdNowrap">
								<div :class="$style.tableLinks">
									<MkA v-if="s.noteId" :to="`/notes/${s.noteId}`" class="_link" :title="i18n.ts._moonArchive.openLinkedNote">
										<i class="ti ti-note"></i>
									</MkA>
									<a
										v-for="(u, i) in s.externalUrls.slice(0, 2)"
										:key="i"
										:href="u.url"
										target="_blank"
										rel="noopener noreferrer"
										class="_link"
										:title="u.label || u.url"
									>
										<i class="ti ti-external-link"></i>
									</a>
								</div>
							</td>
							<td v-if="isOwnArchive" :class="$style.tdNowrap">
								<div :class="$style.tableRowActions">
									<MkButton inline @click="openEditor(s)"><i class="ti ti-pencil"></i></MkButton>
									<MkButton inline danger @click="removeSession(s)"><i class="ti ti-trash"></i></MkButton>
								</div>
							</td>
						</tr>
					</tbody>
				</table>
			</div>

			<!-- Detailed Feed View -->
			<div v-else class="_gaps_m">
				<article v-for="s in sessions" :key="s.id" class="_panel" :class="$style.card">
					<MkA v-if="s.coverFile" :to="`/moon/sessions/${s.id}`" :class="$style.feedCoverWrap">
						<img :src="s.coverFile.thumbnailUrl ?? s.coverFile.url" :alt="s.scenarioTitle" loading="lazy" :class="$style.feedCoverImg"/>
					</MkA>
					<div :class="$style.cardHeader">
						<div :class="$style.cardTitleWrap">
							<span v-if="s.system" :class="$style.badgeSystem">{{ s.system }}</span>
							<span v-if="s.playStyle" :class="$style.badgeStyle">{{ playStyleLabel(s.playStyle) }}</span>
							<span v-if="s.participationRole" :class="$style.badgeRole">{{ participationRoleLabel(s.participationRole) }}</span>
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

					<div :class="$style.metaLine">
						<span><i class="ti ti-clock"></i> {{ formatMoonSessionDateRange(s) }}</span>
						<span v-if="s.kp">KP：{{ s.kp }}</span>
						<span v-if="s.skp">SKP：{{ s.skp }}</span>
					</div>

					<div v-if="s.schedules.length > 0" :class="$style.metaLine">
						<i class="ti ti-calendar"></i>
						<span v-for="sc in s.schedules" :key="sc.id" :class="$style.scheduleChip">
							{{ sc.label ? `${sc.label}: ` : '' }}{{ formatSchedule(sc) }}
						</span>
					</div>

					<div v-if="s.participants.length > 0" :class="$style.participants">
						<div v-for="(p, i) in s.participants" :key="i">
							{{ p.role ? `${p.role}：` : '' }}{{ [p.pcName, p.plName].filter(Boolean).join('/') }}
						</div>
					</div>

					<div v-if="s.outcome" :class="$style.outcome">{{ s.outcome }}</div>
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

		<div v-else-if="tab === 'want'" class="_gaps_m">
			<div v-if="isOwnArchive" class="_panel" :class="$style.wantTopBar">
				<div>
					<strong><i class="ti ti-bookmark"></i> {{ i18n.ts._moonArchive.wantListTab }}</strong>
					<div :class="$style.wantTopHint">{{ i18n.ts._moonArchive.wantListHint }}</div>
				</div>
				<MkButton inline primary @click="openNewWantSession">
					<i class="ti ti-plus"></i> {{ i18n.ts._moonArchive.addWantScenario }}
				</MkButton>
			</div>

			<div v-if="loadingWant" :class="$style.empty">{{ i18n.ts.loading }}</div>
			<div v-else-if="wantSessions.length === 0" :class="$style.empty" class="_panel">
				{{ i18n.ts._moonArchive.noWantSessions }}
			</div>
			<div v-else :class="$style.wantGrid">
				<div v-for="s in wantSessions" :key="s.id" class="_panel" :class="$style.wantCard">
					<div :class="$style.wantCardHeader">
						<MkA :to="`/moon/sessions/${s.id}`" class="_link" style="font-weight: 700;">
							{{ s.scenarioTitle }}
						</MkA>
						<span v-if="s.system" :class="$style.badgeSystem">{{ s.system }}</span>
					</div>
					<div v-if="s.comment" :class="$style.wantComment">{{ s.comment }}</div>
					<div v-if="s.tags.length > 0" :class="$style.tagBar">
						<span v-for="t in s.tags" :key="t.id" :class="$style.tagChip">#{{ t.name }}</span>
					</div>
					<div v-if="s.externalUrls.length > 0" :class="$style.links">
						<a v-for="(u, i) in s.externalUrls" :key="i" :href="u.url" target="_blank" rel="noopener noreferrer" class="_link">
							<i class="ti ti-external-link"></i> {{ u.label || u.url }}
						</a>
					</div>
					<div v-if="isOwnArchive" :class="$style.wantCardFooter">
						<MkButton inline primary @click="promoteWantToCalendar(s)">
							<i class="ti ti-calendar-plus"></i> {{ i18n.ts._moonArchive.promoteToCalendarBtn }}
						</MkButton>
						<MkButton inline @click="openEditor(s)">
							<i class="ti ti-pencil"></i>
						</MkButton>
						<MkButton inline danger @click="removeWantSession(s)">
							<i class="ti ti-trash"></i>
						</MkButton>
					</div>
				</div>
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
import { copyToClipboard } from '@/utility/copy-to-clipboard.js';
import { i18n } from '@/i18n.js';
import { $i } from '@/i.js';
import { definePage } from '@/page.js';
import { useMkSelect } from '@/composables/use-mkselect.js';
import {
	DEFAULT_MOON_REPORT_TEMPLATE,
	formatMoonSessionDateRange,
	getMoonSessionPrimaryYear,
	MOON_MAX_TEMPLATES,
	MOON_TEMPLATE_VARIABLES,
} from './types.js';
import type {
	MoonArchiveVisibility,
	MoonPackedCalendar,
	MoonPackedCharacter,
	MoonPackedSchedule,
	MoonPackedSession,
	MoonPackedTag,
	MoonPackedTemplate,
	MoonSessionParticipant,
	MoonSessionParticipationRole,
	MoonSessionPlayStyle,
	MoonSessionSortOrder,
	MoonSessionStatus,
} from './types.js';

const props = defineProps<{
	username?: string;
}>();

const isOwnArchive = computed(() => $i != null && (!props.username || props.username.toLowerCase() === $i.username.toLowerCase()));

const tab = ref('sessions');
const viewMode = ref<'gallery' | 'table' | 'feed'>('gallery');
const loading = ref(false);
const loadingWant = ref(false);
const sessions = ref<MoonPackedSession[]>([]);
const wantSessions = ref<MoonPackedSession[]>([]);
const knownYears = ref<number[]>([]);
const knownSystems = ref<string[]>([]);
const tags = ref<MoonPackedTag[]>([]);
const calendars = ref<MoonPackedCalendar[]>([]);
const characters = ref<MoonPackedCharacter[]>([]);
const templates = ref<MoonPackedTemplate[]>([]);
const clips = ref<Misskey.entities.Clip[]>([]);

const searchQuery = ref('');
const selectedTagId = ref('');
const selectedYear = ref<number | null>(null);
const showDateFilter = ref(false);
const dateFromInput = ref('');
const dateToInput = ref('');

const { model: systemFilter, def: systemFilterDef } = useMkSelect({
	items: computed(() => [
		{ label: i18n.ts.all, value: '' },
		...knownSystems.value.map(sys => ({ label: sys, value: sys })),
	]),
	initialValue: '' as string,
});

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

const { model: playStyleFilter, def: playStyleFilterDef } = useMkSelect({
	items: [
		{ label: i18n.ts.all, value: '' as MoonSessionPlayStyle },
		{ label: i18n.ts._moonArchive.playStyleVoice, value: 'voice' as MoonSessionPlayStyle },
		{ label: i18n.ts._moonArchive.playStyleSemiText, value: 'semi_text' as MoonSessionPlayStyle },
		{ label: i18n.ts._moonArchive.playStyleText, value: 'text' as MoonSessionPlayStyle },
		{ label: i18n.ts._moonArchive.playStyleOffline, value: 'offline' as MoonSessionPlayStyle },
		{ label: i18n.ts._moonArchive.playStyleOther, value: 'other' as MoonSessionPlayStyle },
	],
	initialValue: '' as MoonSessionPlayStyle,
});

const { model: roleFilter, def: roleFilterDef } = useMkSelect({
	items: [
		{ label: i18n.ts.all, value: '' as MoonSessionParticipationRole },
		{ label: i18n.ts._moonArchive.rolePl, value: 'pl' as MoonSessionParticipationRole },
		{ label: i18n.ts._moonArchive.roleGm, value: 'gm' as MoonSessionParticipationRole },
		{ label: i18n.ts._moonArchive.roleSkp, value: 'skp' as MoonSessionParticipationRole },
		{ label: i18n.ts._moonArchive.roleSpectator, value: 'spectator' as MoonSessionParticipationRole },
	],
	initialValue: '' as MoonSessionParticipationRole,
});

const { model: sortOrder, def: sortOrderDef } = useMkSelect({
	items: [
		{ label: i18n.ts._moonArchive.sortPlayedDesc, value: 'played_desc' as MoonSessionSortOrder },
		{ label: i18n.ts._moonArchive.sortPlayedAsc, value: 'played_asc' as MoonSessionSortOrder },
		{ label: i18n.ts._moonArchive.sortCreatedDesc, value: 'created_desc' as MoonSessionSortOrder },
		{ label: i18n.ts._moonArchive.sortTitleAsc, value: 'title_asc' as MoonSessionSortOrder },
	],
	initialValue: 'played_desc' as MoonSessionSortOrder,
});

const { model: calendarFilter, def: calendarFilterDef } = useMkSelect({
	items: computed(() => [
		{ label: i18n.ts.all, value: '' },
		...calendars.value.map(c => ({ label: c.name, value: c.id })),
	]),
	initialValue: '' as string,
});

const { model: characterFilter, def: characterFilterDef } = useMkSelect({
	items: computed(() => [
		{ label: i18n.ts.all, value: '' },
		...characters.value.map(c => ({ label: c.name, value: c.id })),
	]),
	initialValue: '' as string,
});

const hasActiveFilters = computed(() => Boolean(
	searchQuery.value.trim()
	|| systemFilter.value
	|| statusFilter.value
	|| playStyleFilter.value
	|| roleFilter.value
	|| characterFilter.value
	|| calendarFilter.value
	|| selectedTagId.value
	|| selectedYear.value !== null
	|| dateFromInput.value
	|| dateToInput.value,
));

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

function formatParticipantsCompact(list: MoonSessionParticipant[]): string {
	return list
		.map(p => {
			const pair = [p.pcName, p.plName].filter(Boolean).join('/');
			return p.role && pair ? `${p.role}:${pair}` : (p.role || pair);
		})
		.filter(Boolean)
		.join(' / ');
}

function selectYear(yr: number | null) {
	selectedYear.value = yr;
	if (yr !== null) {
		dateFromInput.value = '';
		dateToInput.value = '';
	}
}

function resetFilters() {
	searchQuery.value = '';
	systemFilter.value = '';
	statusFilter.value = '';
	playStyleFilter.value = '';
	roleFilter.value = '';
	characterFilter.value = '';
	calendarFilter.value = '';
	selectedTagId.value = '';
	selectedYear.value = null;
	dateFromInput.value = '';
	dateToInput.value = '';
}

function copyPublicArchiveUrl() {
	if (!$i) return;
	copyToClipboard(`${window.location.origin}/@${$i.username}/sessions`);
	os.success();
}

function mergeFacets(items: MoonPackedSession[]) {
	const yearSet = new Set(knownYears.value);
	const sysSet = new Set(knownSystems.value);
	for (const s of items) {
		yearSet.add(getMoonSessionPrimaryYear(s));
		if (s.system.trim()) sysSet.add(s.system.trim());
	}
	knownYears.value = [...yearSet].sort((a, b) => b - a);
	knownSystems.value = [...sysSet].sort((a, b) => a.localeCompare(b));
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
		const params: Record<string, any> = {
			limit: 200,
			sort: sortOrder.value,
		};
		if (props.username) params.username = props.username;
		if (systemFilter.value) params.system = systemFilter.value;
		if (statusFilter.value) params.status = statusFilter.value;
		if (playStyleFilter.value) params.playStyle = playStyleFilter.value;
		if (roleFilter.value) params.participationRole = roleFilter.value;
		if (characterFilter.value) params.characterId = characterFilter.value;
		if (calendarFilter.value) params.calendarId = calendarFilter.value;
		if (selectedTagId.value) params.tagId = selectedTagId.value;
		if (searchQuery.value.trim()) params.query = searchQuery.value.trim();

		if (selectedYear.value !== null) {
			params.dateFrom = new Date(selectedYear.value, 0, 1, 0, 0, 0, 0).toISOString();
			params.dateTo = new Date(selectedYear.value, 11, 31, 23, 59, 59, 999).toISOString();
		} else {
			if (dateFromInput.value) {
				const d = new Date(`${dateFromInput.value}T00:00:00`);
				if (!Number.isNaN(d.getTime())) params.dateFrom = d.toISOString();
			}
			if (dateToInput.value) {
				const d = new Date(`${dateToInput.value}T23:59:59.999`);
				if (!Number.isNaN(d.getTime())) params.dateTo = d.toISOString();
			}
		}

		const list = await (misskeyApi as any)('moon/archive/sessions/list', params) as MoonPackedSession[];
		sessions.value = list;
		mergeFacets(list);
	} finally {
		loading.value = false;
	}
}

async function fetchWantSessions() {
	loadingWant.value = true;
	try {
		const params: Record<string, any> = {
			status: 'want',
			sort: 'created_desc',
			limit: 200,
		};
		if (props.username) params.username = props.username;
		wantSessions.value = await (misskeyApi as any)('moon/archive/sessions/list', params) as MoonPackedSession[];
	} finally {
		loadingWant.value = false;
	}
}

async function fetchTemplates() {
	if (!isOwnArchive.value) return;
	templates.value = await (misskeyApi as any)('moon/archive/templates/list', {}) as MoonPackedTemplate[];
}

async function fetchMeta() {
	const target = props.username ? { username: props.username } : {};
	const [cals, chars, tagList] = await Promise.all([
		(misskeyApi as any)('moon/archive/calendars/list', target) as Promise<MoonPackedCalendar[]>,
		(misskeyApi as any)('moon/archive/characters/list', { ...target, limit: 200 }) as Promise<MoonPackedCharacter[]>,
		(misskeyApi as any)('moon/archive/tags/list', target) as Promise<MoonPackedTag[]>,
	]);
	calendars.value = cals;
	characters.value = chars;
	tags.value = tagList;
	if (isOwnArchive.value) {
		await fetchTemplates();
		clips.value = await misskeyApi('clips/list', {});
	}
}

watch([
	systemFilter,
	statusFilter,
	playStyleFilter,
	roleFilter,
	characterFilter,
	calendarFilter,
	selectedTagId,
	selectedYear,
	dateFromInput,
	dateToInput,
	sortOrder,
	searchQuery,
], () => {
	fetchSessions();
});

watch(tab, (next) => {
	if (next === 'want') fetchWantSessions();
});

onMounted(async () => {
	await fetchMeta();
	await fetchSessions();
});

async function openEditor(session?: MoonPackedSession, extraProps: Record<string, any> = {}) {
	const { dispose } = await os.popupAsyncWithDialog(import('./session-editor-dialog.vue').then(x => x.default), {
		session: session ?? null,
		tags: tags.value,
		calendars: calendars.value,
		templates: templates.value,
		clips: clips.value,
		characters: characters.value,
		...extraProps,
	}, {
		saved: () => {
			fetchMeta();
			fetchSessions();
			if (tab.value === 'want' || extraProps.promoteFromWant || extraProps.defaultStatus === 'want') {
				fetchWantSessions();
			}
		},
		closed: () => dispose(),
	});
}

function openNewWantSession() {
	openEditor(undefined, { defaultStatus: 'want' });
}

function promoteWantToCalendar(session: MoonPackedSession) {
	const d = new Date();
	const pad2 = (n: number) => String(n).padStart(2, '0');
	const today = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
	openEditor(session, {
		calendarMode: true,
		promoteFromWant: true,
		initialScheduleDate: today,
	});
}

async function removeWantSession(session: MoonPackedSession) {
	await removeSession(session);
	wantSessions.value = wantSessions.value.filter(s => s.id !== session.id);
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
	{ key: 'want', title: i18n.ts._moonArchive.wantListTab, icon: 'ti ti-bookmark' },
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
.viewBar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 10px;
	padding-bottom: 8px;
	border-bottom: 1px solid var(--MI_THEME-divider);
}

.viewSwitch {
	display: inline-flex;
	gap: 4px;
	padding: 3px;
	border-radius: 10px;
	background: var(--MI_THEME-panel);
	border: 1px solid var(--MI_THEME-divider);
}

.viewTab {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 6px 12px;
	border-radius: 7px;
	font-size: 0.88em;
	font-weight: 600;
	opacity: 0.78;
}

.viewTabActive {
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
	opacity: 1;
}

.yearTabs {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	align-items: center;
}

.yearChip {
	padding: 5px 11px;
	border-radius: 8px;
	font-size: 0.85em;
	font-weight: 600;
	border: 1px solid var(--MI_THEME-divider);
	background: var(--MI_THEME-panel);
}

.yearChipActive {
	background: var(--MI_THEME-accent);
	color: var(--MI_THEME-fgOnAccent);
	border-color: var(--MI_THEME-accent);
}

.shareActions {
	margin-left: auto;
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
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

.galleryCharRow, .tableCharList {
	display: flex;
	flex-wrap: wrap;
	gap: 5px;
}

.galleryCharChip {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	font-size: 0.8em;
	font-weight: 600;
	color: inherit;
	text-decoration: none;
	padding: 1px 6px;
	border-radius: 6px;
	background: var(--MI_THEME-bg);

	&:hover {
		text-decoration: underline;
	}
}

.charColorDot {
	width: 8px;
	height: 8px;
	border-radius: 999px;
	flex-shrink: 0;
}

.filters {
	display: flex;
	gap: 10px;
	flex-wrap: wrap;
	align-items: flex-end;
}

.dateFilterRow {
	display: flex;
	gap: 12px;
	flex-wrap: wrap;
	padding: 12px;
	border-radius: 10px;
}

.galleryGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(235px, 1fr));
	gap: 14px;
}

.galleryCard {
	border-radius: 12px;
	overflow: hidden;
	display: flex;
	flex-direction: column;
	transition: transform 0.12s ease, box-shadow 0.12s ease;

	&:hover {
		transform: translateY(-2px);
	}
}

.galleryCoverWrap {
	position: relative;
	aspect-ratio: 16 / 9;
	background: var(--MI_THEME-bg);
	overflow: hidden;
}

.galleryCoverLink {
	display: block;
	width: 100%;
	height: 100%;
	text-decoration: none;
	color: inherit;
}

.galleryCoverImg {
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
}

.galleryCoverPlaceholder {
	width: 100%;
	height: 100%;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 6px;
	opacity: 0.45;
	font-size: 0.9em;
	background: linear-gradient(135deg, var(--MI_THEME-bg), var(--MI_THEME-accentedBg));

	> i {
		font-size: 1.8em;
	}
}

.galleryCardOverlayActions {
	position: absolute;
	top: 6px;
	right: 6px;
	display: flex;
	gap: 4px;
}

.iconActionBtn {
	width: 30px;
	height: 30px;
	border-radius: 999px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	background: rgba(0, 0, 0, 0.62);
	color: #fff;
	font-size: 0.9em;

	&:hover {
		background: var(--MI_THEME-accent);
	}
}

.galleryBody {
	padding: 11px 12px 13px;
	display: flex;
	flex-direction: column;
	gap: 6px;
	flex: 1;
}

.galleryTitleLink {
	display: flex;
	align-items: flex-start;
	gap: 5px;
	color: inherit;
	text-decoration: none;
	font-weight: 700;
	line-height: 1.35;

	&:hover {
		text-decoration: underline;
	}
}

.galleryTitleIcon {
	flex-shrink: 0;
	margin-top: 2px;
	opacity: 0.65;
}

.galleryTitle {
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
	word-break: break-word;
}

.galleryDate {
	font-size: 0.78em;
	opacity: 0.7;
}

.galleryBadges {
	display: flex;
	flex-wrap: wrap;
	gap: 5px;
}

.galleryPcLine {
	font-size: 0.8em;
	opacity: 0.82;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.galleryTags {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
	margin-top: auto;
	padding-top: 2px;
}

.miniTag {
	font-size: 0.73em;
	opacity: 0.75;
	padding: 1px 6px;
	border-radius: 6px;
	border: 1px solid var(--MI_THEME-divider);
}

.tableWrap {
	border-radius: 12px;
	overflow-x: auto;
}

.table {
	width: 100%;
	border-collapse: collapse;
	font-size: 0.88em;

	th, td {
		padding: 9px 11px;
		text-align: left;
		border-bottom: 1px solid var(--MI_THEME-divider);
		vertical-align: middle;
	}

	th {
		font-size: 0.85em;
		font-weight: 700;
		opacity: 0.75;
		white-space: nowrap;
		background: var(--MI_THEME-bg);
	}

	tbody tr:hover {
		background: var(--MI_THEME-accentedBg);
	}
}

.tdNowrap {
	white-space: nowrap;
}

.tdTitle {
	min-width: 180px;
	font-weight: 600;
}

.tdClamp {
	max-width: 240px;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.tableTitleLink {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	color: inherit;
	text-decoration: none;

	&:hover {
		text-decoration: underline;
	}
}

.tableThumb {
	width: 44px;
	height: 26px;
	object-fit: cover;
	border-radius: 4px;
	flex-shrink: 0;
	background: var(--MI_THEME-bg);
}

.tableLinks {
	display: inline-flex;
	gap: 8px;
	align-items: center;
}

.tableRowActions {
	display: inline-flex;
	gap: 4px;
}

.feedCoverWrap {
	display: block;
	overflow: hidden;
	border-radius: 8px;
	background: var(--MI_THEME-bg);
}

.feedCoverImg {
	width: 100%;
	max-height: 300px;
	object-fit: cover;
	display: block;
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

.badge, .statusBadge, .visBadge, .defaultBadge, .badgeSystem, .badgeStyle, .badgeRole, .badgeOutcome {
	font-size: 0.75em;
	padding: 2px 8px;
	border-radius: 6px;
	background: var(--MI_THEME-accentedBg);
	max-width: 100%;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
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

.badgeOutcome {
	background: rgba(31, 136, 120, 0.24);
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

.wantTopBar {
	padding: 14px 16px;
	border-radius: 12px;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	flex-wrap: wrap;
}

.wantTopHint {
	font-size: 0.84em;
	opacity: 0.78;
	margin-top: 4px;
}

.wantGrid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
	gap: 12px;
}

.wantCard {
	padding: 14px;
	border-radius: 12px;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.wantCardHeader {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
}

.wantComment {
	font-size: 0.88em;
	opacity: 0.86;
	white-space: pre-wrap;
	word-break: break-word;
	display: -webkit-box;
	-webkit-line-clamp: 4;
	-webkit-box-orient: vertical;
	overflow: hidden;
}

.wantCardFooter {
	margin-top: auto;
	padding-top: 6px;
	display: flex;
	align-items: center;
	gap: 6px;
	flex-wrap: wrap;
}
</style>
