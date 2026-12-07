/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { MoonCalendarExportService } from '@/moon-archive/MoonCalendarExportService.js';

export const meta = {
	tags: ['moon'],
	requireCredential: true,
	kind: 'read:account',
	res: { type: 'object', optional: false, nullable: false },
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		format: {
			type: 'string',
			enum: ['csv_sessions', 'csv_characters', 'html_archive', 'json_backup'],
		},
	},
	required: ['format'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(private moonCalendarExportService: MoonCalendarExportService) {
		super(meta, paramDef, async (ps, me) => {
			return await this.moonCalendarExportService.exportOwnerArchive(me, ps.format);
		});
	}
}
