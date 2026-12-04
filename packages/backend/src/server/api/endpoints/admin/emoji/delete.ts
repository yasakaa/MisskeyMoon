/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { CustomEmojiService } from '@/core/CustomEmojiService.js';
import { MoonEmojiPermissionService } from '@/core/MoonEmojiPermissionService.js';

export const meta = {
	tags: ['admin'],

	requireCredential: true,
	// MisskeyMoon独自: 従来の全件管理権限と限定管理権限を専用サービスで検証する。
	kind: 'write:admin:emoji',

	errors: {
		noSuchEmoji: {
			message: 'No such emoji.',
			code: 'NO_SUCH_EMOJI',
			id: 'be83669b-773a-44b7-b1f8-e5e5170ac3c2',
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		id: { type: 'string', format: 'misskey:id' },
	},
	required: ['id'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		private customEmojiService: CustomEmojiService,
		private moonEmojiPermissionService: MoonEmojiPermissionService,
	) {
		super(meta, paramDef, async (ps, me) => {
			await this.moonEmojiPermissionService.requireOwnedEmoji(me, { id: ps.id });
			await this.customEmojiService.delete(ps.id, me);
		});
	}
}
