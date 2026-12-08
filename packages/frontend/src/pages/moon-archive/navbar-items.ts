/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { computed } from 'vue';
import { $i } from '@/i.js';
import { i18n } from '@/i18n.js';

/**
 * Consolidated sidebar items for MisskeyMoon (2 top-level entries):
 * - Calendar (independent general-purpose schedule / calendar)
 * - TRPG Archive hub (entry point to sessions, characters, cushions, and tags via MoonArchiveNav)
 */
export const MOON_ARCHIVE_NAVBAR_ITEMS = {
	moonCalendar: {
		title: i18n.ts._moonArchive.calendarTitle,
		icon: 'ti ti-calendar-event',
		show: computed(() => $i != null),
		to: '/moon/calendar',
	},
	moonSessions: {
		title: i18n.ts._moonArchive.archiveHubTitle,
		icon: 'ti ti-notebook',
		show: computed(() => $i != null),
		to: '/moon/sessions',
	},
};
