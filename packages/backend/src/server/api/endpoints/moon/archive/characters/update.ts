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
		gender: { type: 'string', enum: ['', 'male', 'female', 'androgynous', 'intersex', 'agender', 'unknown', 'other'] },
		themeColor: { type: 'string', maxLength: 32, nullable: true },
		summary: { type: 'string', maxLength: 256, nullable: true },
		alignment: {
			type: 'string',
			enum: [
				'',
				'lawful_good',
				'neutral_good',
				'chaotic_good',
				'lawful_neutral',
				'true_neutral',
				'chaotic_neutral',
				'lawful_evil',
				'neutral_evil',
				'chaotic_evil',
			],
		},
		arcana: { type: 'string', maxLength: 32 },
		arcanaPosition: { type: 'string', enum: ['', 'upright', 'reversed'] },
		age: { type: 'integer', minimum: -100000, maximum: 1000000, nullable: true },
		heightCm: { type: 'number', minimum: 0, maximum: 100000, nullable: true },
		weightKg: { type: 'number', minimum: 0, maximum: 1000000, nullable: true },
		birthdayYear: { type: 'integer', minimum: -100000, maximum: 100000, nullable: true },
		birthdayMonth: { type: 'integer', minimum: 1, maximum: 12, nullable: true },
		birthdayDay: { type: 'integer', minimum: 1, maximum: 31, nullable: true },
		showBirthdayOnCalendar: { type: 'boolean' },
		notifyBirthday: { type: 'boolean' },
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
		spoilerNotice: { type: 'string', maxLength: 256, nullable: true },
		spoilerBody: { type: 'string', maxLength: 20000, nullable: true },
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
		iconFileId: { type: 'string', format: 'misskey:id', nullable: true },
		profileFileIds: { type: 'array', maxItems: 2, items: { type: 'string', format: 'misskey:id' } },
		backgroundFileId: { type: 'string', format: 'misskey:id', nullable: true },
		detailFileIds: { type: 'array', maxItems: 4, items: { type: 'string', format: 'misskey:id' } },
		clipIds: { type: 'array', maxItems: 5, items: { type: 'string', format: 'misskey:id' } },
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
