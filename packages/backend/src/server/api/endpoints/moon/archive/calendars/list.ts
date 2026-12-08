/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { DI } from '@/di-symbols.js';
import type { UsersRepository } from '@/models/_.js';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { MoonArchiveService } from '@/moon-archive/MoonArchiveService.js';
import { resolveMoonArchiveOwnerId } from '@/moon-archive/resolve-owner.js';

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
			const ownerId = await resolveMoonArchiveOwnerId(this.usersRepository, ps, me);
			if (!ownerId) return [];
			return await this.moonArchiveService.listCalendars(ownerId, me);
		});
	}
}
