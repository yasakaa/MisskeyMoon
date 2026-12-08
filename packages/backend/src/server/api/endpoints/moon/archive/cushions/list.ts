/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { DI } from '@/di-symbols.js';
import type { UsersRepository } from '@/models/_.js';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { MoonCushionService } from '@/moon-archive/MoonCushionService.js';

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
		targetType: { type: 'string', enum: ['session', 'character'] },
		targetId: { type: 'string', format: 'misskey:id' },
		accessMode: { type: 'string', enum: ['public', 'password', 'private'] },
		query: { type: 'string', maxLength: 256 },
		limit: { type: 'integer', minimum: 1, maximum: 200, default: 100 },
	},
	required: [],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		@Inject(DI.usersRepository) private usersRepository: UsersRepository,
		private moonCushionService: MoonCushionService,
	) {
		super(meta, paramDef, async (ps, me) => {
			if (ps.targetType && ps.targetId) {
				return await this.moonCushionService.listCushions({
					viewer: me ?? null,
					targetType: ps.targetType,
					targetId: ps.targetId,
					accessMode: ps.accessMode,
					query: ps.query,
					limit: ps.limit,
				});
			}

			let ownerId = ps.userId ?? null;
			if (!ownerId && ps.username) {
				const user = await this.usersRepository.findOneBy({
					usernameLower: ps.username.toLowerCase(),
					host: IsNull(),
				});
				ownerId = user?.id ?? null;
			}
			if (!ownerId && !ps.username) {
				ownerId = me?.id ?? null;
			}
			if (!ownerId) return [];

			return await this.moonCushionService.listCushions({
				ownerId,
				viewer: me ?? null,
				accessMode: ps.accessMode,
				query: ps.query,
				limit: ps.limit,
			});
		});
	}
}
