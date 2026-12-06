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
	kind: 'write:notes',
	res: { type: 'object', optional: false, nullable: false },
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		sessionId: { type: 'string', format: 'misskey:id' },
		templateId: { type: 'string', format: 'misskey:id', nullable: true },
		customText: { type: 'string', maxLength: 40000, nullable: true },
		cw: { type: 'string', maxLength: 5000, nullable: true },
		visibility: { type: 'string', enum: ['public', 'home', 'followers', 'specified'] },
		localOnly: { type: 'boolean' },
		clipId: { type: 'string', format: 'misskey:id', nullable: true },
		attachCoverFile: { type: 'boolean' },
		includeSessionUrl: { type: 'boolean' },
	},
	required: ['sessionId'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(private moonArchiveService: MoonArchiveService) {
		super(meta, paramDef, async (ps, me) => {
			return await this.moonArchiveService.postSessionNote(me, ps);
		});
	}
}
