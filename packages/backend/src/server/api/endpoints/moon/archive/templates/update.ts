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
	res: { type: 'object', optional: false, nullable: false },
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		id: { type: 'string', format: 'misskey:id' },
		name: { type: 'string', minLength: 1, maxLength: 128 },
		defaultSystem: { type: 'string', maxLength: 128 },
		formatTemplate: { type: 'string', maxLength: 8000 },
		defaultRoles: { type: 'array', maxItems: 32, items: { type: 'string', maxLength: 64 } },
		defaultVisibility: { type: 'string', enum: ['public', 'local', 'private'] },
		defaultClipId: { type: 'string', format: 'misskey:id', nullable: true },
		isDefault: { type: 'boolean' },
	},
	required: ['id'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(private moonArchiveService: MoonArchiveService) {
		super(meta, paramDef, async (ps, me) => {
			return await this.moonArchiveService.updateTemplate(me, ps);
		});
	}
}
