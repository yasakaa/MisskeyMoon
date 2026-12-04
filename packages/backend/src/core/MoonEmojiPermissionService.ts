/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { DataSource, IsNull } from 'typeorm';
import { DI } from '@/di-symbols.js';
import { MiEmoji } from '@/models/Emoji.js';
import { MoonEmojiOwner } from '@/models/MoonEmojiOwner.js';
import { RoleService } from '@/core/RoleService.js';
import { ApiError } from '@/server/api/error.js';

// MisskeyMoon独自: 従来の全件管理権限と、自分の登録分のみの限定管理権限をここへ集約する。
@Injectable()
export class MoonEmojiPermissionService {
	constructor(
		@Inject(DI.db) private db: DataSource,
		private roleService: RoleService,
	) {}

	public async requireAccess(user: { id: string }): Promise<boolean> {
		const policies = await this.roleService.getUserPolicies(user.id);
		const fullAccess = policies.canManageCustomEmojis || await this.roleService.isAdministrator(user);
		if (!fullAccess && !policies.moonCanManageOwnCustomEmojis) this.deny();
		return fullAccess;
	}

	public async requireOwnedEmoji(
		user: { id: string },
		criteria: { id: string } | { name: string },
	): Promise<{ id: string } | { name: string }> {
		if (await this.requireAccess(user)) return criteria;
		const emoji = await this.db.getRepository(MiEmoji).findOneBy({ ...criteria, host: IsNull() });
		if (!emoji || !await this.db.getRepository(MoonEmojiOwner).existsBy({ emojiId: emoji.id, userId: user.id })) {
			this.deny();
		}
		// 名前指定や改名と競合しても、所有権を確認した絵文字そのものを対象にする。
		return { id: emoji.id };
	}

	public requireOwnFile(user: { id: string }, file: { userId: string | null }): void {
		// 限定管理権限では他人のドライブファイルをID指定で取り込むことを許可しない。
		if (file.userId !== user.id) this.deny();
	}

	private deny(): never {
		throw new ApiError({
			message: 'この絵文字を管理する権限がありません。',
			code: 'ROLE_PERMISSION_DENIED',
			kind: 'permission',
			id: 'cab95585-8247-485e-92e4-f970fb1755ac',
		});
	}
}
