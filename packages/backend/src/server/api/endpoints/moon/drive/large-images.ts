/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { MoonDriveCleanerService } from '@/moon-archive/MoonDriveCleanerService.js';

export const meta = {
	tags: ['moon', 'drive'],
	requireCredential: true,
	kind: 'read:drive',
	res: { type: 'object', optional: false, nullable: false },
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		mediaType: { type: 'string', enum: ['all', 'image', 'video'], default: 'all' },
		minImageBytes: { type: 'integer', minimum: 51200, maximum: 20971520, default: 204800 },
		minVideoBytes: { type: 'integer', minimum: 262144, maximum: 209715200, default: 1048576 },
		limit: { type: 'integer', minimum: 1, maximum: 200, default: 50 },
	},
	required: [],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(private moonDriveCleanerService: MoonDriveCleanerService) {
		super(meta, paramDef, async (ps, me) => {
			return await this.moonDriveCleanerService.listLargeStaticImages(me.id, {
				mediaType: ps.mediaType,
				minImageBytes: ps.minImageBytes,
				minVideoBytes: ps.minVideoBytes,
				limit: ps.limit,
			});
		});
	}
}
