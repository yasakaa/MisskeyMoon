/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class MoonArchiveCharacterProfileImages1795100006000 {
	name = 'MoonArchiveCharacterProfileImages1795100006000';

	async up(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "profileFileIds" jsonb NOT NULL DEFAULT '[]'`);
	}

	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "profileFileIds"`);
	}
}
