/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// MisskeyMoon独自: 卓報告テンプレートのデフォルト指定フラグを追加する。
export class MoonArchiveTemplateDefault1795100001000 {
	name = 'MoonArchiveTemplateDefault1795100001000';

	async up(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_report_template" ADD "isDefault" boolean NOT NULL DEFAULT false`);
	}

	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_report_template" DROP COLUMN "isDefault"`);
	}
}
