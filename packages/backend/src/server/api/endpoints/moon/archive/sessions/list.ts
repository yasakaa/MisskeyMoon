/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { DI } from '@/di-symbols.js';
import type { UsersRepository } from '@/models/_.js';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { MoonArchiveService } from '@/moon-archive/MoonArchiveService.js';

export const meta = {
	tags: ['moon'],
	requireCredential: false,
	res: {
		type: 'array',
		optional: false, nullable: false,
		items: { type: 'object', optional: false, nullable: false },
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		userId: { type: 'string', format: 'misskey:id' },
		username: { type: 'string', maxLength: 128 },
		status: { type: 'string', enum: ['want', 'planned', 'ongoing', 'done', 'canceled'] },
		calendarId: { type: 'string', format: 'misskey:id' },
		system: { type: 'string', maxLength: 128 },
		tagId: { type: 'string', format: 'misskey:id' },
		query: { type: 'string', maxLength: 256 },
		limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
		offset: { type: 'integer', minimum: 0, default: 0 },
	},
	required: [],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		@Inject(DI.usersRepository) private usersRepository: UsersRepository,
		private moonArchiveService: MoonArchiveService,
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
			if (!ownerId) return [];
			return await this.moonArchiveService.listSessions({
				ownerId,
				viewer: me,
				status: ps.status,
				calendarId: ps.calendarId,
				system: ps.system,
				tagId: ps.tagId,
				query: ps.query,
				limit: ps.limit,
				offset: ps.offset,
			});
		});
	}
}
