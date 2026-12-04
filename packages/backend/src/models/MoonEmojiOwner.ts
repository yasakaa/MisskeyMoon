/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { id } from './util/id.js';
import { MiEmoji } from './Emoji.js';
import { MiUser } from './User.js';

// MisskeyMoon独自: 上流のemojiテーブルを変更せず、登録者だけを別管理する。
@Entity('moon_emoji_owner')
export class MoonEmojiOwner {
	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_emoji_owner' })
	public emojiId: string;

	@ManyToOne(() => MiEmoji, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'emojiId', foreignKeyConstraintName: 'FK_moon_emoji_owner_emoji' })
	public emoji: MiEmoji;

	@Index('IDX_moon_emoji_owner_userId')
	@Column(id())
	public userId: string;

	// アカウント削除後も絵文字本体は残し、本人による管理権限だけを失効させる。
	@ManyToOne(() => MiUser, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_moon_emoji_owner_user' })
	public user: MiUser;
}
