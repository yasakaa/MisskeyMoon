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
		visibility: { type: 'string', enum: ['public', 'local', 'private'] },
		name: { type: 'string', minLength: 1, maxLength: 128 },
		ruby: { type: 'string', maxLength: 128, nullable: true },
		system: { type: 'string', maxLength: 128 },
		status: { type: 'string', enum: ['alive', 'lost', 'missing', 'retired', 'other'] },
		themeColor: { type: 'string', maxLength: 32, nullable: true },
		summary: { type: 'string', maxLength: 256, nullable: true },
		profileFields: {
			type: 'array',
			maxItems: 30,
			items: {
				type: 'object',
				properties: {
					key: { type: 'string', maxLength: 64 },
					value: { type: 'string', maxLength: 256 },
				},
				required: ['key', 'value'],
			},
		},
		bioMarkdown: { type: 'string', maxLength: 20000, nullable: true },
		externalUrls: {
			type: 'array',
			maxItems: 20,
			items: {
				type: 'object',
				properties: {
					label: { type: 'string', maxLength: 128 },
					url: { type: 'string', maxLength: 2048 },
				},
				required: ['label', 'url'],
			},
		},
		avatarFileId: { type: 'string', format: 'misskey:id', nullable: true },
		backgroundFileId: { type: 'string', format: 'misskey:id', nullable: true },
		detailFileIds: { type: 'array', maxItems: 4, items: { type: 'string', format: 'misskey:id' } },
		memo: { type: 'string', maxLength: 20000, nullable: true },
		tagIds: { type: 'array', maxItems: 30, items: { type: 'string', format: 'misskey:id' } },
	},
	required: ['id'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(private moonArchiveService: MoonArchiveService) {
		super(meta, paramDef, async (ps, me) => {
			return await this.moonArchiveService.updateCharacter(me, ps);
		});
	}
}
