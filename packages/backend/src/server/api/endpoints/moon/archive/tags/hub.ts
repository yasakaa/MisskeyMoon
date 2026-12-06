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
	res: { type: 'object', optional: false, nullable: false },
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		tagId: { type: 'string', format: 'misskey:id' },
		userId: { type: 'string', format: 'misskey:id' },
		username: { type: 'string', maxLength: 128 },
	},
	required: ['tagId'],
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
			if (!ownerId) return { tag: null, sessions: [], characters: [] };
			return await this.moonArchiveService.getTagHub({
				ownerId,
				viewer: me,
				tagId: ps.tagId,
			});
		});
	}
}
