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
		calendarId: { type: 'string', format: 'misskey:id', nullable: true },
		entryType: { type: 'string', enum: ['memo', 'trpg'] },
		visibility: { type: 'string', enum: ['public', 'local', 'private'] },
		status: { type: 'string', enum: ['want', 'planned', 'ongoing', 'done', 'canceled'] },
		location: { type: 'string', maxLength: 512, nullable: true },
		isRecurring: { type: 'boolean' },
		system: { type: 'string', maxLength: 128 },
		playStyle: { type: 'string', enum: ['', 'voice', 'semi_text', 'text', 'offline', 'other'] },
		participationRole: { type: 'string', enum: ['', 'pl', 'gm', 'skp', 'spectator'] },
		playedAt: { type: 'string', maxLength: 64, nullable: true },
		playedEndAt: { type: 'string', maxLength: 64, nullable: true },
		scenarioTitle: { type: 'string', minLength: 1, maxLength: 256 },
		kp: { type: 'string', maxLength: 256, nullable: true },
		kpUser: {
			type: 'object',
			nullable: true,
			properties: {
				userId: { type: 'string', maxLength: 32, nullable: true },
				acct: { type: 'string', maxLength: 256 },
				name: { type: 'string', maxLength: 128, nullable: true },
				avatarUrl: { type: 'string', maxLength: 2048, nullable: true },
			},
			required: ['acct'],
		},
		skp: { type: 'string', maxLength: 256, nullable: true },
		skpUser: {
			type: 'object',
			nullable: true,
			properties: {
				userId: { type: 'string', maxLength: 32, nullable: true },
				acct: { type: 'string', maxLength: 256 },
				name: { type: 'string', maxLength: 128, nullable: true },
				avatarUrl: { type: 'string', maxLength: 2048, nullable: true },
			},
			required: ['acct'],
		},
		participants: {
			type: 'array',
			maxItems: 100,
			items: {
				type: 'object',
				properties: {
					role: { type: 'string', maxLength: 64 },
					pcName: { type: 'string', maxLength: 128 },
					plName: { type: 'string', maxLength: 128 },
					user: {
						type: 'object',
						nullable: true,
						properties: {
							userId: { type: 'string', maxLength: 32, nullable: true },
							acct: { type: 'string', maxLength: 256 },
							name: { type: 'string', maxLength: 128, nullable: true },
							avatarUrl: { type: 'string', maxLength: 2048, nullable: true },
						},
						required: ['acct'],
					},
				},
				required: ['role', 'pcName', 'plName'],
			},
		},
		outcome: { type: 'string', maxLength: 512, nullable: true },
		quote: { type: 'string', maxLength: 4000, nullable: true },
		comment: { type: 'string', maxLength: 20000, nullable: true },
		spoilerComment: { type: 'string', maxLength: 20000, nullable: true },
		memo: { type: 'string', maxLength: 20000, nullable: true },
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
		coverFileId: { type: 'string', format: 'misskey:id', nullable: true },
		accentColor: { type: 'string', maxLength: 16, nullable: true },
		detailFileIds: { type: 'array', maxItems: 4, items: { type: 'string', format: 'misskey:id' } },
		characterLinks: {
			type: 'array',
			maxItems: 20,
			items: {
				type: 'object',
				properties: {
					characterId: { type: 'string', format: 'misskey:id' },
					roleLabel: { type: 'string', maxLength: 64, nullable: true },
				},
				required: ['characterId'],
			},
		},
		noteId: { type: 'string', format: 'misskey:id', nullable: true },
		clipId: { type: 'string', format: 'misskey:id', nullable: true },
		tagIds: { type: 'array', maxItems: 30, items: { type: 'string', format: 'misskey:id' } },
		schedules: {
			type: 'array',
			maxItems: 200,
			items: {
				type: 'object',
				properties: {
					id: { type: 'string', format: 'misskey:id' },
					label: { type: 'string', maxLength: 128, nullable: true },
					startAt: { type: 'string', maxLength: 64 },
					endAt: { type: 'string', maxLength: 64, nullable: true },
					allDay: { type: 'boolean' },
					remindMinutesBefore: { type: 'array', maxItems: 8, items: { type: 'integer', minimum: 0 } },
				},
				required: ['startAt'],
			},
		},
	},
	required: ['id'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(private moonArchiveService: MoonArchiveService) {
		super(meta, paramDef, async (ps, me) => {
			return await this.moonArchiveService.updateSession(me, ps);
		});
	}
}
