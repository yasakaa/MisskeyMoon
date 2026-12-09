/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { MoonArchiveService } from './MoonArchiveService.js';
import { MoonArchiveCleanupService } from './MoonArchiveCleanupService.js';
import { MoonCushionService } from './MoonCushionService.js';
import { MoonCalendarExportService } from './MoonCalendarExportService.js';
import { MoonProfileService } from './MoonProfileService.js';

export const MOON_ARCHIVE_PROVIDERS = [
	MoonArchiveService,
	MoonArchiveCleanupService,
	MoonCushionService,
	MoonCalendarExportService,
	MoonProfileService,
];
