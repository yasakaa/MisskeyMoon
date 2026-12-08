/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class MoonArchiveCharacterIcon1795100010000 {
	name = 'MoonArchiveCharacterIcon1795100010000';

	async up(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "iconFileId" character varying(32)`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD CONSTRAINT "FK_moon_character_iconFile" FOREIGN KEY ("iconFileId") REFERENCES "drive_file"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
	}

	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_character" DROP CONSTRAINT "FK_moon_character_iconFile"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "iconFileId"`);
	}
}
