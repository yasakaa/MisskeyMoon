/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// MisskeyMoon独自: TRPG卓記録・カレンダー・テンプレート・共通タグの独立テーブル群。
export class MoonArchiveBase1795100000000 {
	name = 'MoonArchiveBase1795100000000';

	async up(queryRunner) {
		await queryRunner.query(`CREATE TABLE "moon_calendar" (
			"id" character varying(32) NOT NULL,
			"userId" character varying(32) NOT NULL,
			"name" character varying(128) NOT NULL,
			"visibility" character varying(16) NOT NULL DEFAULT 'local',
			"color" character varying(32),
			"icalToken" character varying(64) NOT NULL,
			"sortOrder" integer NOT NULL DEFAULT 0,
			"createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
			"updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
			CONSTRAINT "PK_moon_calendar" PRIMARY KEY ("id"),
			CONSTRAINT "FK_moon_calendar_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE
		)`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_calendar_userId" ON "moon_calendar" ("userId")`);
		await queryRunner.query(`CREATE UNIQUE INDEX "IDX_moon_calendar_icalToken" ON "moon_calendar" ("icalToken")`);

		await queryRunner.query(`CREATE TABLE "moon_session" (
			"id" character varying(32) NOT NULL,
			"userId" character varying(32) NOT NULL,
			"calendarId" character varying(32),
			"visibility" character varying(16) NOT NULL DEFAULT 'local',
			"status" character varying(16) NOT NULL DEFAULT 'done',
			"system" character varying(128) NOT NULL DEFAULT '',
			"scenarioTitle" character varying(256) NOT NULL,
			"kp" character varying(256),
			"skp" character varying(256),
			"participants" jsonb NOT NULL DEFAULT '[]'::jsonb,
			"outcome" character varying(512),
			"quote" text,
			"comment" text,
			"spoilerComment" text,
			"memo" text,
			"externalUrls" jsonb NOT NULL DEFAULT '[]'::jsonb,
			"coverFileId" character varying(32),
			"noteId" character varying(32),
			"clipId" character varying(32),
			"createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
			"updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
			CONSTRAINT "PK_moon_session" PRIMARY KEY ("id"),
			CONSTRAINT "FK_moon_session_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE,
			CONSTRAINT "FK_moon_session_calendar" FOREIGN KEY ("calendarId") REFERENCES "moon_calendar"("id") ON DELETE SET NULL,
			CONSTRAINT "FK_moon_session_coverFile" FOREIGN KEY ("coverFileId") REFERENCES "drive_file"("id") ON DELETE SET NULL,
			CONSTRAINT "FK_moon_session_note" FOREIGN KEY ("noteId") REFERENCES "note"("id") ON DELETE SET NULL,
			CONSTRAINT "FK_moon_session_clip" FOREIGN KEY ("clipId") REFERENCES "clip"("id") ON DELETE SET NULL
		)`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_session_userId" ON "moon_session" ("userId")`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_session_calendarId" ON "moon_session" ("calendarId")`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_session_status" ON "moon_session" ("status")`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_session_createdAt" ON "moon_session" ("createdAt")`);

		await queryRunner.query(`CREATE TABLE "moon_session_schedule" (
			"id" character varying(32) NOT NULL,
			"sessionId" character varying(32) NOT NULL,
			"userId" character varying(32) NOT NULL,
			"label" character varying(128),
			"startAt" TIMESTAMP WITH TIME ZONE NOT NULL,
			"endAt" TIMESTAMP WITH TIME ZONE,
			"allDay" boolean NOT NULL DEFAULT false,
			"remindMinutesBefore" integer array NOT NULL DEFAULT '{}'::integer[],
			"remindedOffsets" integer array NOT NULL DEFAULT '{}'::integer[],
			CONSTRAINT "PK_moon_session_schedule" PRIMARY KEY ("id"),
			CONSTRAINT "FK_moon_session_schedule_session" FOREIGN KEY ("sessionId") REFERENCES "moon_session"("id") ON DELETE CASCADE,
			CONSTRAINT "FK_moon_session_schedule_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE
		)`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_session_schedule_sessionId" ON "moon_session_schedule" ("sessionId")`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_session_schedule_userId" ON "moon_session_schedule" ("userId")`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_session_schedule_startAt" ON "moon_session_schedule" ("startAt")`);

		await queryRunner.query(`CREATE TABLE "moon_report_template" (
			"id" character varying(32) NOT NULL,
			"userId" character varying(32) NOT NULL,
			"name" character varying(128) NOT NULL,
			"defaultSystem" character varying(128) NOT NULL DEFAULT '',
			"formatTemplate" text NOT NULL,
			"defaultRoles" jsonb NOT NULL DEFAULT '[]'::jsonb,
			"defaultVisibility" character varying(16) NOT NULL DEFAULT 'local',
			"defaultClipId" character varying(32),
			"createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
			"updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
			CONSTRAINT "PK_moon_report_template" PRIMARY KEY ("id"),
			CONSTRAINT "FK_moon_report_template_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE,
			CONSTRAINT "FK_moon_report_template_clip" FOREIGN KEY ("defaultClipId") REFERENCES "clip"("id") ON DELETE SET NULL
		)`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_report_template_userId" ON "moon_report_template" ("userId")`);

		await queryRunner.query(`CREATE TABLE "moon_tag" (
			"id" character varying(32) NOT NULL,
			"userId" character varying(32) NOT NULL,
			"name" character varying(64) NOT NULL,
			"color" character varying(32),
			"group" character varying(32) NOT NULL DEFAULT 'custom',
			"sortOrder" integer NOT NULL DEFAULT 0,
			"createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
			CONSTRAINT "PK_moon_tag" PRIMARY KEY ("id"),
			CONSTRAINT "FK_moon_tag_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE
		)`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_tag_userId" ON "moon_tag" ("userId")`);
		await queryRunner.query(`CREATE UNIQUE INDEX "UQ_moon_tag_user_name" ON "moon_tag" ("userId", "name")`);

		await queryRunner.query(`CREATE TABLE "moon_entity_tag" (
			"tagId" character varying(32) NOT NULL,
			"entityType" character varying(16) NOT NULL,
			"entityId" character varying(32) NOT NULL,
			CONSTRAINT "PK_moon_entity_tag" PRIMARY KEY ("tagId", "entityType", "entityId"),
			CONSTRAINT "FK_moon_entity_tag_tag" FOREIGN KEY ("tagId") REFERENCES "moon_tag"("id") ON DELETE CASCADE
		)`);
		await queryRunner.query(`CREATE INDEX "IDX_moon_entity_tag_entity" ON "moon_entity_tag" ("entityType", "entityId")`);
	}

	async down(queryRunner) {
		await queryRunner.query(`DROP TABLE "moon_entity_tag"`);
		await queryRunner.query(`DROP TABLE "moon_tag"`);
		await queryRunner.query(`DROP TABLE "moon_report_template"`);
		await queryRunner.query(`DROP TABLE "moon_session_schedule"`);
		await queryRunner.query(`DROP TABLE "moon_session"`);
		await queryRunner.query(`DROP TABLE "moon_calendar"`);
	}
}
