/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { DI } from '@/di-symbols.js';
import type { UsersRepository } from '@/models/_.js';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { ApiError } from '@/server/api/error.js';
import { MoonProfileService } from '@/moon-archive/MoonProfileService.js';
import { resolveMoonArchiveOwnerId } from '@/moon-archive/resolve-owner.js';

export const meta = {
	tags: ['moon'],
	requireCredential: false,
	res: { type: 'object', optional: false, nullable: false },
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		userId: { type: 'string', format: 'misskey:id' },
		username: { type: 'string', minLength: 1, maxLength: 128 },
		includeWidgetData: { type: 'boolean', default: false },
	},
	required: [],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		@Inject(DI.usersRepository) private usersRepository: UsersRepository,
		private moonProfileService: MoonProfileService,
	) {
		super(meta, paramDef, async (ps, me) => {
			const ownerId = await resolveMoonArchiveOwnerId(this.usersRepository, ps, me);
			if (!ownerId) {
				throw new ApiError({
					message: 'No such user.',
					code: 'NO_SUCH_USER',
					id: '2a494390-70a9-45ad-9e24-2d8a6423a801',
					httpStatusCode: 404,
				});
			}
			return await this.moonProfileService.showProfile({
				ownerId,
				viewer: me ?? null,
				includeWidgetData: ps.includeWidgetData,
			});
		});
	}
}
