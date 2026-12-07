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
		system: { type: 'string', maxLength: 128 },
		status: { type: 'string', enum: ['alive', 'lost', 'missing', 'retired', 'other'] },
		gender: { type: 'string', enum: ['male', 'female', 'androgynous', 'intersex', 'agender', 'unknown', 'other'] },
		tagId: { type: 'string', format: 'misskey:id' },
		query: { type: 'string', maxLength: 256 },
		sort: {
			type: 'string',
			enum: [
				'created_desc',
				'updated_desc',
				'name_asc',
				'age_asc',
				'age_desc',
				'height_asc',
				'height_desc',
				'weight_asc',
				'weight_desc',
				'birthday_asc',
				'birthday_desc',
			],
			default: 'created_desc',
		},
		limit: { type: 'integer', minimum: 1, maximum: 200, default: 100 },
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
			return await this.moonArchiveService.listCharacters({
				ownerId,
				viewer: me,
				system: ps.system,
				status: ps.status,
				gender: ps.gender,
				tagId: ps.tagId,
				query: ps.query,
				sort: ps.sort,
				limit: ps.limit,
				offset: ps.offset,
			});
		});
	}
}
