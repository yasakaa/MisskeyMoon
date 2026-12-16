/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { MoonProfileService } from '@/moon-archive/MoonProfileService.js';

export const meta = {
	tags: ['moon'],
	requireCredential: true,
	kind: 'write:account',
	res: { type: 'object', optional: false, nullable: false },
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		visibility: { type: 'string', enum: ['public', 'local', 'private'] },
		displayTitle: { type: 'string', maxLength: 128, nullable: true },
		subtitle: { type: 'string', maxLength: 256, nullable: true },
		noticeText: { type: 'string', maxLength: 4000, nullable: true },
		bannerFileId: { type: 'string', format: 'misskey:id', nullable: true },
		accentColor: { type: 'string', maxLength: 16, nullable: true },
		themeConfig: {
			type: 'object',
			nullable: true,
			properties: {
				colorMode: { type: 'string', enum: ['site', 'accent', 'full'] },
				layoutPreset: { type: 'string', enum: ['standard', 'editorial', 'minimal'] },
				themeName: { type: 'string', maxLength: 64, nullable: true },
				base: { type: 'string', maxLength: 16, nullable: true },
				accent: { type: 'string', maxLength: 16, nullable: true },
				bg: { type: 'string', maxLength: 16, nullable: true },
				panel: { type: 'string', maxLength: 16, nullable: true },
				fg: { type: 'string', maxLength: 16, nullable: true },
				divider: { type: 'string', maxLength: 16, nullable: true },
			},
		},
		externalLinks: {
			type: 'array',
			maxItems: 12,
			items: {
				type: 'object',
				properties: {
					label: { type: 'string', maxLength: 64 },
					url: { type: 'string', maxLength: 512 },
				},
				required: ['label', 'url'],
			},
		},
		sections: {
			type: 'array',
			maxItems: 20,
			items: {
				type: 'object',
				properties: {
					id: { type: 'string', maxLength: 32 },
					title: { type: 'string', maxLength: 100 },
					body: { type: 'string', maxLength: 10000 },
					defaultOpen: { type: 'boolean' },
					layout: { type: 'string', enum: ['full', 'half'] },
				},
				required: ['title', 'body'],
			},
		},
		showSnsLink: { type: 'boolean' },
		showCalendar: { type: 'boolean' },
		showCharacters: { type: 'boolean' },
		showSessions: { type: 'boolean' },
		showPlannedSessions: { type: 'boolean' },
		showCushions: { type: 'boolean' },
		showSnsProfileWidget: { type: 'boolean' },
	},
	required: [],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(private moonProfileService: MoonProfileService) {
		super(meta, paramDef, async (ps, me) => {
			return await this.moonProfileService.updateProfile(me, ps as any);
		});
	}
}
