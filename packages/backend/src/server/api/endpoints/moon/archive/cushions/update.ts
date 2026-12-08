/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { MoonCushionService } from '@/moon-archive/MoonCushionService.js';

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
		accessMode: { type: 'string', enum: ['public', 'password', 'private'] },
		title: { type: 'string', minLength: 1, maxLength: 128 },
		cautionText: { type: 'string', maxLength: 256, nullable: true },
		password: { type: 'string', maxLength: 128, nullable: true },
		passwordHint: { type: 'string', maxLength: 256, nullable: true },
		maskedPreview: { type: 'string', maxLength: 1000, nullable: true },
		bodyMarkdown: { type: 'string', maxLength: 40000 },
		mediaFileIds: { type: 'array', maxItems: 10, items: { type: 'string', format: 'misskey:id' } },
		sessionIds: { type: 'array', maxItems: 20, items: { type: 'string', format: 'misskey:id' } },
		characterIds: { type: 'array', maxItems: 20, items: { type: 'string', format: 'misskey:id' } },
	},
	required: ['id'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(private moonCushionService: MoonCushionService) {
		super(meta, paramDef, async (ps, me) => {
			return await this.moonCushionService.updateCushion(me, ps);
		});
	}
}
