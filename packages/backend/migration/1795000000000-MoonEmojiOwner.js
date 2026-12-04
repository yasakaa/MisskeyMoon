/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// MisskeyMoon独自: 既存絵文字の登録者は推測せず、新規登録分から対応行を作成する。
export class MoonEmojiOwner1795000000000 {
	name = 'MoonEmojiOwner1795000000000';

	async up(queryRunner) {
		await queryRunner.query(`CREATE TABLE "moon_emoji_owner" ("emojiId" character varying(32) NOT NULL, "userId" character varying(32) NOT NULL, CONSTRAINT "PK_moon_emoji_owner" PRIMARY KEY ("emojiId"), CONSTRAINT "FK_moon_emoji_owner_emoji" FOREIGN KEY ("emojiId") REFERENCES "emoji"("id") ON DELETE CASCADE, CONSTRAINT "FK_moon_emoji_owner_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE)`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_emoji_owner_userId" ON "moon_emoji_owner" ("userId")`);
	}

	async down(queryRunner) {
		await queryRunner.query(`DROP TABLE "moon_emoji_owner"`);
	}
}
