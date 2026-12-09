/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class MoonArchiveProfile1795100012000 {
	name = 'MoonArchiveProfile1795100012000';

	async up(queryRunner) {
		await queryRunner.query(`
			CREATE TABLE "moon_profile" (
				"userId" character varying(32) NOT NULL,
				"visibility" character varying(16) NOT NULL DEFAULT 'public',
				"displayTitle" character varying(128),
				"subtitle" character varying(256),
				"noticeText" text,
				"bannerFileId" character varying(32),
				"accentColor" character varying(16),
				"externalLinks" jsonb NOT NULL DEFAULT '[]',
				"sections" jsonb NOT NULL DEFAULT '[]',
				"showSnsLink" boolean NOT NULL DEFAULT true,
				"showCalendar" boolean NOT NULL DEFAULT true,
				"showCharacters" boolean NOT NULL DEFAULT true,
				"showSessions" boolean NOT NULL DEFAULT true,
				"showPlannedSessions" boolean NOT NULL DEFAULT true,
				"showCushions" boolean NOT NULL DEFAULT true,
				"showSnsProfileWidget" boolean NOT NULL DEFAULT true,
				"createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
				"updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
				CONSTRAINT "PK_moon_profile" PRIMARY KEY ("userId")
			)
		`);
		await queryRunner.query(`ALTER TABLE "moon_profile" ADD CONSTRAINT "FK_moon_profile_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
		await queryRunner.query(`ALTER TABLE "moon_profile" ADD CONSTRAINT "FK_moon_profile_bannerFile" FOREIGN KEY ("bannerFileId") REFERENCES "drive_file"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
	}

	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "moon_profile" DROP CONSTRAINT "FK_moon_profile_bannerFile"`);
		await queryRunner.query(`ALTER TABLE "moon_profile" DROP CONSTRAINT "FK_moon_profile_user"`);
		await queryRunner.query(`DROP TABLE "moon_profile"`);
	}
}
