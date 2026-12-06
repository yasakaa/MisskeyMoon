/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs';
import { Inject, Injectable } from '@nestjs/common';
import sharp from 'sharp';
import type { PutObjectCommandInput } from '@aws-sdk/client-s3';
import { DI } from '@/di-symbols.js';
import type { DriveFilesRepository, MiMeta } from '@/models/_.js';
import type { MiLocalUser } from '@/models/User.js';
import { DriveService } from '@/core/DriveService.js';
import { DriveFileEntityService } from '@/core/entities/DriveFileEntityService.js';
import { FileInfoService } from '@/core/FileInfoService.js';
import { GlobalEventService } from '@/core/GlobalEventService.js';
import { InternalStorageService } from '@/core/InternalStorageService.js';
import { QueueService } from '@/core/QueueService.js';
import { S3Service } from '@/core/S3Service.js';
import { ApiError } from '@/server/api/error.js';
import { createTemp } from '@/misc/create-temp.js';
import { correctFilename } from '@/misc/correct-filename.js';
import { contentDisposition } from '@/misc/content-disposition.js';
import Logger from '@/logger.js';

export const MOON_CLEANER_DEFAULT_MAX_BYTES = 400 * 1024;

/**
 * 静止画のみを圧縮対象とする。動画・音声・GIF・SVG・APNG は一切対象外。
 */
export const MOON_COMPRESSIBLE_STATIC_IMAGE_MIMES = [
	'image/jpeg',
	'image/png',
	'image/webp',
	'image/avif',
	'image/bmp',
] as const;

export type MoonBufferCompressResult =
	| { skipped: true; reason: 'animated' | 'not_smaller' }
	| { skipped: false; buffer: Buffer; width: number; height: number };

/**
 * 静止画バッファを WebP で maxBytes 以下になるまで段階的にリサイズ＋圧縮する。
 * アニメーション画像 (pages > 1) や圧縮しても小さくならない画像はスキップする。
 */
export async function compressStaticImageBufferToWebp(
	inputBuffer: Buffer,
	maxBytes: number = MOON_CLEANER_DEFAULT_MAX_BYTES,
): Promise<MoonBufferCompressResult> {
	const meta = await sharp(inputBuffer, { animated: true }).metadata();
	if (meta.pages != null && meta.pages > 1) {
		return { skipped: true, reason: 'animated' };
	}

	const maxEdgeSteps = [1600, 1280, 1024, 800, 640];
	const qualitySteps = [82, 72, 62, 52, 42, 32];

	let best: { buffer: Buffer; width: number; height: number } | null = null;

	for (const maxEdge of maxEdgeSteps) {
		for (const quality of qualitySteps) {
			const { data, info } = await sharp(inputBuffer)
				.rotate()
				.resize(maxEdge, maxEdge, { fit: 'inside', withoutEnlargement: true })
				.webp({
					quality,
					smartSubsample: true,
					effort: 4,
				})
				.toBuffer({ resolveWithObject: true });

			if (!best || data.length < best.buffer.length) {
				best = { buffer: data, width: info.width, height: info.height };
			}

			if (data.length <= maxBytes) {
				if (data.length >= inputBuffer.length) {
					return { skipped: true, reason: 'not_smaller' };
				}
				return {
					skipped: false,
					buffer: data,
					width: info.width,
					height: info.height,
				};
			}
		}
	}

	if (best && best.buffer.length < inputBuffer.length) {
		return {
			skipped: false,
			buffer: best.buffer,
			width: best.width,
			height: best.height,
		};
	}

	return { skipped: true, reason: 'not_smaller' };
}

@Injectable()
export class MoonDriveCleanerService {
	private logger: Logger;

	constructor(
		@Inject(DI.meta)
		private meta: MiMeta,

		@Inject(DI.driveFilesRepository)
		private driveFilesRepository: DriveFilesRepository,

		private driveService: DriveService,
		private driveFileEntityService: DriveFileEntityService,
		private fileInfoService: FileInfoService,
		private internalStorageService: InternalStorageService,
		private s3Service: S3Service,
		private queueService: QueueService,
		private globalEventService: GlobalEventService,
	) {
		this.logger = new Logger('moon-drive-cleaner', 'cyan');
	}

	public async listLargeStaticImages(userId: string, opts?: {
		minBytes?: number;
		limit?: number;
	}) {
		const thresholdBytes = Math.max(50 * 1024, Math.min(20 * 1024 * 1024, Math.trunc(opts?.minBytes ?? MOON_CLEANER_DEFAULT_MAX_BYTES)));
		const limit = Math.max(1, Math.min(200, Math.trunc(opts?.limit ?? 50)));

		const baseQb = this.driveFilesRepository.createQueryBuilder('file')
			.where('file.userId = :userId', { userId })
			.andWhere('file.isLink = FALSE')
			.andWhere('file.type IN (:...types)', { types: [...MOON_COMPRESSIBLE_STATIC_IMAGE_MIMES] })
			.andWhere('file.size > :thresholdBytes', { thresholdBytes });

		const [rows, agg] = await Promise.all([
			baseQb.clone()
				.orderBy('file.size', 'DESC')
				.addOrderBy('file.id', 'DESC')
				.take(limit)
				.getMany(),
			baseQb.clone()
				.select('COUNT(file.id)', 'cnt')
				.addSelect('COALESCE(SUM(file.size), 0)', 'totalSize')
				.getRawOne<{ cnt: string; totalSize: string }>(),
		]);

		const packedFiles = await this.driveFileEntityService.packMany(rows, { self: true });

		return {
			thresholdBytes,
			totalCount: Number(agg?.cnt ?? 0),
			totalSize: Number(agg?.totalSize ?? 0),
			files: packedFiles,
		};
	}

	private async uploadObjectStrict(key: string, body: Buffer, contentType: string, filename: string): Promise<void> {
		const params: PutObjectCommandInput = {
			Bucket: this.meta.objectStorageBucket ?? undefined,
			Key: key,
			Body: body,
			ContentType: contentType,
			CacheControl: 'max-age=31536000, immutable',
			ContentDisposition: contentDisposition('inline', filename),
		};
		if (this.meta.objectStorageSetPublicRead) {
			params.ACL = 'public-read';
		}
		const result = await this.s3Service.upload(this.meta, params);
		if (!('Bucket' in result)) {
			throw new Error(`Object storage upload aborted for key: ${key}`);
		}
	}

	private async deleteOldStorageKeys(storedInternal: boolean, keys: string[]): Promise<number> {
		let deletedCount = 0;
		for (const key of keys) {
			if (storedInternal) {
				this.internalStorageService.del(key);
				deletedCount++;
			} else {
				try {
					await this.driveService.deleteObjectStorageFile(key);
					deletedCount++;
				} catch (err) {
					this.logger.warn(`Immediate S3 delete failed for ${key}, queuing delete job: ${err}`);
					this.queueService.createDeleteObjectStorageFileJob(key);
					deletedCount++;
				}
			}
		}
		return deletedCount;
	}

	/**
	 * 既存ドライブファイル (本人の所有する静止画のみ) を WebP (<= maxBytes) へインプレース再圧縮し、
	 * 新しいオブジェクトの保存と DB 更新が完了した後に旧オブジェクトをストレージ（クラウド含む）から削除する。
	 * drive_file.id を維持するため、既存ノート・アイコン・卓報告・キャラ詳細からのリンクは一切切れない。
	 */
	public async compressDriveFileInPlace(me: MiLocalUser, fileId: string, maxBytes: number = MOON_CLEANER_DEFAULT_MAX_BYTES) {
		const targetMaxBytes = Math.max(50 * 1024, Math.min(5 * 1024 * 1024, Math.trunc(maxBytes)));

		const file = await this.driveFilesRepository.findOneBy({ id: fileId, userId: me.id });
		if (!file) {
			throw new ApiError({
				message: 'No such file.',
				code: 'NO_SUCH_FILE',
				id: '9f38b46d-3ef5-4b11-94c8-2f179eb7d801',
			});
		}

		const packedOriginal = await this.driveFileEntityService.pack(file, { self: true });

		if (file.isLink) {
			return { skipped: true, reason: 'remote_link' as const, oldSize: file.size, newSize: file.size, savedBytes: 0, deletedOldObjectCount: 0, file: packedOriginal };
		}

		if (!(MOON_COMPRESSIBLE_STATIC_IMAGE_MIMES as readonly string[]).includes(file.type)) {
			return { skipped: true, reason: 'unsupported_type' as const, oldSize: file.size, newSize: file.size, savedBytes: 0, deletedOldObjectCount: 0, file: packedOriginal };
		}

		if (file.size <= targetMaxBytes) {
			return { skipped: true, reason: 'already_small' as const, oldSize: file.size, newSize: file.size, savedBytes: 0, deletedOldObjectCount: 0, file: packedOriginal };
		}

		if (!file.accessKey) {
			return { skipped: true, reason: 'missing_access_key' as const, oldSize: file.size, newSize: file.size, savedBytes: 0, deletedOldObjectCount: 0, file: packedOriginal };
		}

		const oldSize = file.size;
		const oldStoredInternal = file.storedInternal;
		const oldKeys = [
			file.accessKey,
			file.webpublicUrl ? file.webpublicAccessKey : null,
			file.thumbnailUrl ? file.thumbnailAccessKey : null,
		].filter((k): k is string => Boolean(k));

		let inputBuffer: Buffer;
		if (oldStoredInternal) {
			inputBuffer = await fs.promises.readFile(this.internalStorageService.resolvePath(file.accessKey));
		} else {
			inputBuffer = await this.s3Service.getObjectBuffer(this.meta, file.accessKey);
		}

		const compressed = await compressStaticImageBufferToWebp(inputBuffer, targetMaxBytes);
		if (compressed.skipped) {
			return {
				skipped: true,
				reason: compressed.reason,
				oldSize,
				newSize: oldSize,
				savedBytes: 0,
				deletedOldObjectCount: 0,
				file: packedOriginal,
			};
		}

		const [tmpPath, cleanup] = await createTemp();
		const newUploadedKeys: string[] = [];
		const useObjectStorage = Boolean(this.meta.useObjectStorage);

		try {
			await fs.promises.writeFile(tmpPath, compressed.buffer);

			const info = await this.fileInfoService.getFileInfo(tmpPath, {
				fileName: file.name,
				skipSensitiveDetection: true,
			});

			const alts = await this.driveService.generateAlts(tmpPath, 'image/webp', true);
			const newName = correctFilename(file.name, 'webp');

			let newUrl: string;
			let newAccessKey: string;
			let newWebpublicUrl: string | null = null;
			let newWebpublicAccessKey: string | null = null;
			let newThumbnailUrl: string | null = null;
			let newThumbnailAccessKey: string | null = null;

			if (useObjectStorage) {
				const baseUrl = this.meta.objectStorageBaseUrl
					?? `${this.meta.objectStorageUseSSL ? 'https' : 'http'}://${this.meta.objectStorageEndpoint}${this.meta.objectStoragePort ? `:${this.meta.objectStoragePort}` : ''}/${this.meta.objectStorageBucket}`;
				const prefix = this.meta.objectStoragePrefix ? `${this.meta.objectStoragePrefix}/` : '';

				newAccessKey = `${prefix}${randomUUID()}.webp`;
				newUrl = `${baseUrl}/${newAccessKey}`;
				await this.uploadObjectStrict(newAccessKey, compressed.buffer, 'image/webp', newName);
				newUploadedKeys.push(newAccessKey);

				if (alts.webpublic) {
					newWebpublicAccessKey = `${prefix}webpublic-${randomUUID()}.${alts.webpublic.ext}`;
					newWebpublicUrl = `${baseUrl}/${newWebpublicAccessKey}`;
					await this.uploadObjectStrict(newWebpublicAccessKey, alts.webpublic.data, alts.webpublic.type, correctFilename(newName, alts.webpublic.ext));
					newUploadedKeys.push(newWebpublicAccessKey);
				}

				if (alts.thumbnail) {
					newThumbnailAccessKey = `${prefix}thumbnail-${randomUUID()}.${alts.thumbnail.ext}`;
					newThumbnailUrl = `${baseUrl}/${newThumbnailAccessKey}`;
					await this.uploadObjectStrict(newThumbnailAccessKey, alts.thumbnail.data, alts.thumbnail.type, `${newName}.thumbnail`);
					newUploadedKeys.push(newThumbnailAccessKey);
				}
			} else {
				newAccessKey = randomUUID();
				newUrl = this.internalStorageService.saveFromBuffer(newAccessKey, compressed.buffer);
				newUploadedKeys.push(newAccessKey);

				if (alts.webpublic) {
					newWebpublicAccessKey = `webpublic-${randomUUID()}`;
					newWebpublicUrl = this.internalStorageService.saveFromBuffer(newWebpublicAccessKey, alts.webpublic.data);
					newUploadedKeys.push(newWebpublicAccessKey);
				}

				if (alts.thumbnail) {
					newThumbnailAccessKey = `thumbnail-${randomUUID()}`;
					newThumbnailUrl = this.internalStorageService.saveFromBuffer(newThumbnailAccessKey, alts.thumbnail.data);
					newUploadedKeys.push(newThumbnailAccessKey);
				}
			}

			const newProperties: { width?: number; height?: number } = {
				width: info.width ?? compressed.width,
				height: info.height ?? compressed.height,
			};

			try {
				await this.driveFilesRepository.update(file.id, {
					name: newName,
					type: 'image/webp',
					md5: info.md5,
					size: compressed.buffer.length,
					url: newUrl,
					accessKey: newAccessKey,
					webpublicUrl: newWebpublicUrl,
					webpublicAccessKey: newWebpublicAccessKey,
					webpublicType: alts.webpublic?.type ?? null,
					thumbnailUrl: newThumbnailUrl,
					thumbnailAccessKey: newThumbnailAccessKey,
					blurhash: info.blurhash ?? file.blurhash,
					properties: newProperties,
					storedInternal: !useObjectStorage,
				});
			} catch (dbErr) {
				// DB 更新に失敗した場合は新しく保存したオブジェクトをロールバック削除し、旧オブジェクトを保護する
				await this.deleteOldStorageKeys(!useObjectStorage, newUploadedKeys).catch(() => {});
				throw dbErr;
			}

			// DB 更新完了後、旧オブジェクトをクラウド / ローカルストレージから削除する
			const deletedOldObjectCount = await this.deleteOldStorageKeys(oldStoredInternal, oldKeys);

			const packedUpdated = await this.driveFileEntityService.pack(file.id, { self: true });
			if (file.userId) {
				this.globalEventService.publishDriveStream(file.userId, 'fileUpdated', packedUpdated);
			}

			const newSize = compressed.buffer.length;
			this.logger.succ(`Compressed drive file ${file.id}: ${oldSize} -> ${newSize} bytes (deleted ${deletedOldObjectCount} old object(s))`);

			return {
				skipped: false,
				oldSize,
				newSize,
				savedBytes: Math.max(0, oldSize - newSize),
				deletedOldObjectCount,
				file: packedUpdated,
			};
		} finally {
			cleanup();
		}
	}
}
