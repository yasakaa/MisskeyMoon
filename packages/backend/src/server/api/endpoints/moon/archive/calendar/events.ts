/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { DI } from '@/di-symbols.js';
import type { UsersRepository } from '@/models/_.js';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { MoonCalendarExportService } from '@/moon-archive/MoonCalendarExportService.js';

export const meta = {
	tags: ['moon'],
	requireCredential: false,
	res: { type: 'object', optional: false, nullable: false },
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		userId: { type: 'string', format: 'misskey:id' },
		username: { type: 'string', maxLength: 128 },
		start: { type: 'string', minLength: 1, maxLength: 64 },
		end: { type: 'string', minLength: 1, maxLength: 64 },
		calendarId: { type: 'string', format: 'misskey:id', nullable: true },
		includeBirthdays: { type: 'boolean', default: true },
		includeCanceled: { type: 'boolean', default: false },
	},
	required: ['start', 'end'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		@Inject(DI.usersRepository) private usersRepository: UsersRepository,
		private moonCalendarExportService: MoonCalendarExportService,
	) {
		super(meta, paramDef, async (ps, me) => {
			let ownerId = ps.userId ?? me?.id ?? null;
			if (!ownerId && ps.username) {
				const user = await this.usersRepository.findOneBy({
					usernameLower: ps.username.toLowerCase(),
					host: IsNull(),
				});
				ownerId = user?.id ?? null;
			}
			if (!ownerId) return { schedules: [], birthdays: [] };
			return await this.moonCalendarExportService.getCalendarEvents({
				ownerId,
				viewer: me,
				start: ps.start,
				end: ps.end,
				calendarId: ps.calendarId,
				includeBirthdays: ps.includeBirthdays,
				includeCanceled: ps.includeCanceled,
			});
		});
	}
}
