/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class MoonArchiveSessionLinkedUsers1795100008000 {
	name = 'MoonArchiveSessionLinkedUsers1795100008000';

	async up(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_session" ADD "kpUser" jsonb`);
		await queryRunner.query(`ALTER TABLE "moon_session" ADD "skpUser" jsonb`);
	}

	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_session" DROP COLUMN "skpUser"`);
		await queryRunner.query(`ALTER TABLE "moon_session" DROP COLUMN "kpUser"`);
	}
}
