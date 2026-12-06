/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class MoonArchiveCharacterGender1795100007000 {
	name = 'MoonArchiveCharacterGender1795100007000';

	async up(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "gender" character varying(32) NOT NULL DEFAULT ''`);
	}

	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "gender"`);
	}
}
