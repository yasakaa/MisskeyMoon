/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class MoonArchiveThemeConfig1795100013000 {
	name = 'MoonArchiveThemeConfig1795100013000';

	async up(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_profile" ADD "themeConfig" jsonb NOT NULL DEFAULT '{}'`);
		await queryRunner.query(`ALTER TABLE "moon_session" ADD "accentColor" character varying(16)`);
	}

	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_session" DROP COLUMN "accentColor"`);
		await queryRunner.query(`ALTER TABLE "moon_profile" DROP COLUMN "themeConfig"`);
	}
}
