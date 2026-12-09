/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { MoonCalendar } from './MoonCalendar.js';
import { MoonSession } from './MoonSession.js';
import { MoonSessionSchedule } from './MoonSessionSchedule.js';
import { MoonReportTemplate } from './MoonReportTemplate.js';
import { MoonTag } from './MoonTag.js';
import { MoonEntityTag } from './MoonEntityTag.js';
import { MoonCharacter } from './MoonCharacter.js';
import { MoonSessionCharacter } from './MoonSessionCharacter.js';
import { MoonCushion } from './MoonCushion.js';
import { MoonCushionLink } from './MoonCushionLink.js';
import { MoonProfile } from './MoonProfile.js';

export const MOON_ARCHIVE_ENTITIES = [
	MoonCalendar,
	MoonSession,
	MoonSessionSchedule,
	MoonReportTemplate,
	MoonTag,
	MoonEntityTag,
	MoonCharacter,
	MoonSessionCharacter,
	MoonCushion,
	MoonCushionLink,
	MoonProfile,
] as const;
