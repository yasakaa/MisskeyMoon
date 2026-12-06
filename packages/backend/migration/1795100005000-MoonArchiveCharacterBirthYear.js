/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class MoonArchiveCharacterBirthYear1795100005000 {
	name = 'MoonArchiveCharacterBirthYear1795100005000';

	async up(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "birthdayYear" integer`);
	}

	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "birthdayYear"`);
	}
}
