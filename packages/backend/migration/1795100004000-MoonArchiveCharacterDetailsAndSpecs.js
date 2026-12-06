/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class MoonArchiveCharacterDetailsAndSpecs1795100004000 {
	name = 'MoonArchiveCharacterDetailsAndSpecs1795100004000';

	async up(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "alignment" character varying(32) NOT NULL DEFAULT ''`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "arcana" character varying(32) NOT NULL DEFAULT ''`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "arcanaPosition" character varying(16) NOT NULL DEFAULT ''`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "age" integer`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "heightCm" double precision`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "weightKg" double precision`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "birthdayMonth" integer`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "birthdayDay" integer`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "showBirthdayOnCalendar" boolean NOT NULL DEFAULT false`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "notifyBirthday" boolean NOT NULL DEFAULT false`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "spoilerNotice" character varying(256)`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "spoilerBody" text`);
	}

	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "spoilerBody"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "spoilerNotice"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "notifyBirthday"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "showBirthdayOnCalendar"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "birthdayDay"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "birthdayMonth"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "weightKg"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "heightCm"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "age"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "arcanaPosition"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "arcana"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "alignment"`);
	}
}
