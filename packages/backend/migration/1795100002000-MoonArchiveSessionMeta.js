/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class MoonArchiveSessionMeta1795100002000 {
	name = 'MoonArchiveSessionMeta1795100002000';

	async up(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_session" ADD "playStyle" character varying(32) NOT NULL DEFAULT ''`);
		await queryRunner.query(`ALTER TABLE "moon_session" ADD "participationRole" character varying(32) NOT NULL DEFAULT ''`);
		await queryRunner.query(`ALTER TABLE "moon_session" ADD "playedAt" TIMESTAMP WITH TIME ZONE`);
		await queryRunner.query(`ALTER TABLE "moon_session" ADD "playedEndAt" TIMESTAMP WITH TIME ZONE`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_session_playedAt" ON "moon_session" ("playedAt")`);
	}

	async down(queryRunner) {
		await queryRunner.query(`DROP INDEX "public"."IDX_moon_session_playedAt"`);
		await queryRunner.query(`ALTER TABLE "moon_session" DROP COLUMN "playedEndAt"`);
		await queryRunner.query(`ALTER TABLE "moon_session" DROP COLUMN "playedAt"`);
		await queryRunner.query(`ALTER TABLE "moon_session" DROP COLUMN "participationRole"`);
		await queryRunner.query(`ALTER TABLE "moon_session" DROP COLUMN "playStyle"`);
	}
}
