/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class MoonArchiveCalendarGeneralization1795100009000 {
	name = 'MoonArchiveCalendarGeneralization1795100009000';

	async up(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_session" ADD "entryType" character varying(16) NOT NULL DEFAULT 'trpg'`);
		await queryRunner.query(`ALTER TABLE "moon_session" ADD "location" character varying(512)`);
		await queryRunner.query(`ALTER TABLE "moon_session" ADD "isRecurring" boolean NOT NULL DEFAULT false`);
	}

	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_session" DROP COLUMN "isRecurring"`);
		await queryRunner.query(`ALTER TABLE "moon_session" DROP COLUMN "location"`);
		await queryRunner.query(`ALTER TABLE "moon_session" DROP COLUMN "entryType"`);
	}
}
