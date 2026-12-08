/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { MoonCushionService } from '@/moon-archive/MoonCushionService.js';

export const meta = {
	tags: ['moon'],
	requireCredential: false,
	limit: {
		duration: 15 * 60 * 1000,
		max: 60,
	},
	res: { type: 'object', optional: false, nullable: false },
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		id: { type: 'string', format: 'misskey:id' },
		password: { type: 'string', maxLength: 128 },
	},
	required: ['id'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(private moonCushionService: MoonCushionService) {
		super(meta, paramDef, async (ps, me) => {
			return await this.moonCushionService.showCushion({
				id: ps.id,
				viewer: me ?? null,
				password: ps.password,
			});
		});
	}
}
