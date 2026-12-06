/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class MoonArchiveCharactersAndDetailImages1795100003000 {
	name = 'MoonArchiveCharactersAndDetailImages1795100003000';

	async up(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_session" ADD "detailFileIds" jsonb NOT NULL DEFAULT '[]'`);
		await queryRunner.query(`
			CREATE TABLE "moon_character" (
				"id" character varying(32) NOT NULL,
				"userId" character varying(32) NOT NULL,
				"visibility" character varying(16) NOT NULL DEFAULT 'local',
				"name" character varying(128) NOT NULL,
				"ruby" character varying(128),
				"system" character varying(128) NOT NULL DEFAULT '',
				"status" character varying(32) NOT NULL DEFAULT 'alive',
				"themeColor" character varying(32),
				"summary" character varying(256),
				"profileFields" jsonb NOT NULL DEFAULT '[]',
				"bioMarkdown" text,
				"externalUrls" jsonb NOT NULL DEFAULT '[]',
				"avatarFileId" character varying(32),
				"backgroundFileId" character varying(32),
				"detailFileIds" jsonb NOT NULL DEFAULT '[]',
				"memo" text,
				"createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
				"updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
				CONSTRAINT "PK_moon_character" PRIMARY KEY ("id")
			)
		`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_character_userId" ON "moon_character" ("userId")`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_character_createdAt" ON "moon_character" ("createdAt")`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD CONSTRAINT "FK_moon_character_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD CONSTRAINT "FK_moon_character_avatarFile" FOREIGN KEY ("avatarFileId") REFERENCES "drive_file"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
		await queryRunner.query(`ALTER TABLE "moon_character" ADD CONSTRAINT "FK_moon_character_backgroundFile" FOREIGN KEY ("backgroundFileId") REFERENCES "drive_file"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);

		await queryRunner.query(`
			CREATE TABLE "moon_session_character" (
				"sessionId" character varying(32) NOT NULL,
				"characterId" character varying(32) NOT NULL,
				"roleLabel" character varying(64),
				CONSTRAINT "PK_moon_session_character" PRIMARY KEY ("sessionId", "characterId")
			)
		`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_session_character_characterId" ON "moon_session_character" ("characterId")`);
		await queryRunner.query(`ALTER TABLE "moon_session_character" ADD CONSTRAINT "FK_moon_session_character_session" FOREIGN KEY ("sessionId") REFERENCES "moon_session"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
		await queryRunner.query(`ALTER TABLE "moon_session_character" ADD CONSTRAINT "FK_moon_session_character_character" FOREIGN KEY ("characterId") REFERENCES "moon_character"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
	}

	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_session_character" DROP CONSTRAINT "FK_moon_session_character_character"`);
		await queryRunner.query(`ALTER TABLE "moon_session_character" DROP CONSTRAINT "FK_moon_session_character_session"`);
		await queryRunner.query(`DROP INDEX "public"."IDX_moon_session_character_characterId"`);
		await queryRunner.query(`DROP TABLE "moon_session_character"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP CONSTRAINT "FK_moon_character_backgroundFile"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP CONSTRAINT "FK_moon_character_avatarFile"`);
		await queryRunner.query(`ALTER TABLE "moon_character" DROP CONSTRAINT "FK_moon_character_user"`);
		await queryRunner.query(`DROP INDEX "public"."IDX_moon_character_createdAt"`);
		await queryRunner.query(`DROP INDEX "public"."IDX_moon_character_userId"`);
		await queryRunner.query(`DROP TABLE "moon_character"`);
		await queryRunner.query(`ALTER TABLE "moon_session" DROP COLUMN "detailFileIds"`);
	}
}
