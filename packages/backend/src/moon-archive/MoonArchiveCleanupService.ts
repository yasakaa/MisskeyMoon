/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { DI } from '@/di-symbols.js';
import Logger from '@/logger.js';

/**
 * Keeps MoonArchive JSONB ID references clean when core Misskey Drive files or Clips are deleted.
 * Injected with `@Optional()` from core services so MoonArchive remains cleanly detachable.
 */
@Injectable()
export class MoonArchiveCleanupService {
	private logger = new Logger('moon-archive-cleanup', 'magenta');

	constructor(
		@Inject(DI.db) private db: DataSource,
	) {}

	public async onDriveFileDeleted(fileId: string, ownerId?: string | null): Promise<void> {
		try {
			if (ownerId) {
				await this.db.query(
					'UPDATE "moon_session" SET "detailFileIds" = "detailFileIds" - $1::text WHERE "userId" = $2 AND "detailFileIds" ? $1::text',
					[fileId, ownerId],
				);
				await this.db.query(
					'UPDATE "moon_character" SET "profileFileIds" = "profileFileIds" - $1::text, "detailFileIds" = "detailFileIds" - $1::text WHERE "userId" = $2 AND ("profileFileIds" ? $1::text OR "detailFileIds" ? $1::text)',
					[fileId, ownerId],
				);
				await this.db.query(
					'UPDATE "moon_character" SET "avatarFileId" = "profileFileIds"->>0, "profileFileIds" = "profileFileIds" - 0 WHERE "userId" = $1 AND "avatarFileId" IS NULL AND jsonb_array_length("profileFileIds") > 0',
					[ownerId],
				);
				await this.db.query(
					'UPDATE "moon_cushion" SET "mediaFileIds" = "mediaFileIds" - $1::text WHERE "userId" = $2 AND "mediaFileIds" ? $1::text',
					[fileId, ownerId],
				);
			} else {
				await this.db.query(
					'UPDATE "moon_session" SET "detailFileIds" = "detailFileIds" - $1::text WHERE "detailFileIds" ? $1::text',
					[fileId],
				);
				await this.db.query(
					'UPDATE "moon_character" SET "profileFileIds" = "profileFileIds" - $1::text, "detailFileIds" = "detailFileIds" - $1::text WHERE "profileFileIds" ? $1::text OR "detailFileIds" ? $1::text',
					[fileId],
				);
				await this.db.query(
					'UPDATE "moon_cushion" SET "mediaFileIds" = "mediaFileIds" - $1::text WHERE "mediaFileIds" ? $1::text',
					[fileId],
				);
			}
		} catch (err) {
			this.logger.warn(`Failed to prune MoonArchive drive file references for ${fileId}: ${err}`);
		}
	}

	public async onClipDeleted(clipId: string, ownerId?: string | null): Promise<void> {
		try {
			if (ownerId) {
				await this.db.query(
					'UPDATE "moon_character" SET "clipIds" = "clipIds" - $1::text WHERE "userId" = $2 AND "clipIds" ? $1::text',
					[clipId, ownerId],
				);
			} else {
				await this.db.query(
					'UPDATE "moon_character" SET "clipIds" = "clipIds" - $1::text WHERE "clipIds" ? $1::text',
					[clipId],
				);
			}
		} catch (err) {
			this.logger.warn(`Failed to prune MoonArchive clip references for ${clipId}: ${err}`);
		}
	}
}
