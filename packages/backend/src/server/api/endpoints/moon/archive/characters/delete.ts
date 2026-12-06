/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { MoonArchiveService } from '@/moon-archive/MoonArchiveService.js';

export const meta = {
	tags: ['moon'],
	requireCredential: true,
	kind: 'write:account',
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		id: { type: 'string', format: 'misskey:id' },
	},
	required: ['id'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(private moonArchiveService: MoonArchiveService) {
		super(meta, paramDef, async (ps, me) => {
			await this.moonArchiveService.deleteCharacter(me, ps.id);
		});
	}
}
