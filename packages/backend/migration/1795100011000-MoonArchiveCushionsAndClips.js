/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class MoonArchiveCushionsAndClips1795100011000 {
	name = 'MoonArchiveCushionsAndClips1795100011000';

	async up(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_character" ADD "clipIds" jsonb NOT NULL DEFAULT '[]'`);
		await queryRunner.query(`
			CREATE TABLE "moon_cushion" (
				"id" character varying(32) NOT NULL,
				"userId" character varying(32) NOT NULL,
				"accessMode" character varying(16) NOT NULL DEFAULT 'public',
				"title" character varying(128) NOT NULL,
				"cautionText" character varying(256),
				"passwordHint" character varying(256),
				"passwordHash" character varying(256),
				"maskedPreview" character varying(1000),
				"bodyMarkdown" text NOT NULL DEFAULT '',
				"mediaFileIds" jsonb NOT NULL DEFAULT '[]',
				"createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
				"updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
				CONSTRAINT "PK_moon_cushion" PRIMARY KEY ("id")
			)
		`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_cushion_userId" ON "moon_cushion" ("userId")`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_cushion_createdAt" ON "moon_cushion" ("createdAt")`);
		await queryRunner.query(`ALTER TABLE "moon_cushion" ADD CONSTRAINT "FK_moon_cushion_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);

		await queryRunner.query(`
			CREATE TABLE "moon_cushion_link" (
				"cushionId" character varying(32) NOT NULL,
				"targetType" character varying(16) NOT NULL,
				"targetId" character varying(32) NOT NULL,
				"createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
				CONSTRAINT "PK_moon_cushion_link" PRIMARY KEY ("cushionId", "targetType", "targetId")
			)
		`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_cushion_link_target" ON "moon_cushion_link" ("targetType", "targetId")`);
		await queryRunner.query(`ALTER TABLE "moon_cushion_link" ADD CONSTRAINT "FK_moon_cushion_link_cushion" FOREIGN KEY ("cushionId") REFERENCES "moon_cushion"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
	}

	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_cushion_link" DROP CONSTRAINT "FK_moon_cushion_link_cushion"`);
		await queryRunner.query(`DROP INDEX "public"."IDX_moon_cushion_link_target"`);
		await queryRunner.query(`DROP TABLE "moon_cushion_link"`);
		await queryRunner.query(`ALTER TABLE "moon_cushion" DROP CONSTRAINT "FK_moon_cushion_user"`);
		await queryRunner.query(`DROP INDEX "public"."IDX_moon_cushion_createdAt"`);
		await queryRunner.query(`DROP INDEX "public"."IDX_moon_cushion_userId"`);
		await queryRunner.query(`DROP TABLE "moon_cushion"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP COLUMN "clipIds"`);
	}
}
