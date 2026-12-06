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
	kind: 'write:drive',
	res: { type: 'object', optional: false, nullable: false },
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		fileId: { type: 'string', format: 'misskey:id' },
		maxBytes: { type: 'integer', minimum: 51200, maximum: 5242880, default: 409600 },
	},
	required: ['fileId'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(private moonDriveCleanerService: MoonDriveCleanerService) {
		super(meta, paramDef, async (ps, me) => {
			return await this.moonDriveCleanerService.compressDriveFileInPlace(me, ps.fileId, ps.maxBytes);
		});
	}
}
