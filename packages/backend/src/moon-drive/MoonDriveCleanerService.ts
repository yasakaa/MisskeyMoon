/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs';
import { Inject, Injectable } from '@nestjs/common';
import FFmpeg from 'fluent-ffmpeg';
import sharp from 'sharp';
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
import type { PutObjectCommandInput } from '@aws-sdk/client-s3';

/**
 * Misskey 標準「圧縮：高（レベル 3）」と同じ静止画設定 (2000 * 0.75 * 0.75 = 1125px / WebP quality 85)。
 */
export const MOON_HIGH_IMAGE_MAX_EDGE = 1125;
export const MOON_HIGH_IMAGE_QUALITY = 85;
export const MOON_CLEANER_DEFAULT_MIN_IMAGE_BYTES = 200 * 1024;
export const MOON_CLEANER_DEFAULT_MIN_VIDEO_BYTES = 1024 * 1024;
export const MOON_CLEANER_MAX_VIDEO_INPUT_BYTES = 250 * 1024 * 1024;

/**
 * 静止画の圧縮対象。音声・GIF・SVG・APNG は対象外。
 */
export const MOON_COMPRESSIBLE_STATIC_IMAGE_MIMES = [
	'image/jpeg',
	'image/png',
	'image/webp',
	'image/avif',
	'image/bmp',
] as const;

/**
 * 動画の圧縮対象 (Misskey 標準アップローダー対象形式 + WebM)。音声ファイルは対象外。
 */
export const MOON_COMPRESSIBLE_VIDEO_MIMES = [
	'video/mp4',
	'video/quicktime',
	'video/x-matroska',
	'video/webm',
] as const;

export type MoonCleanerMediaType = 'all' | 'image' | 'video';

export type MoonBufferCompressResult =
	| { skipped: true; reason: 'animated' | 'not_smaller' | 'already_optimal' }
	| { skipped: false; buffer: Buffer; width: number; height: number };

/**
 * 静止画バッファを Misskey 標準「圧縮：高」（長辺最大 1125px / WebP 品質 85）で圧縮する。
 * アニメーション画像 (pages > 1) や圧縮しても小さくならない画像はスキップする。
 */
export async function compressStaticImageBufferToHighWebp(
	inputBuffer: Buffer,
	sourceMime?: string,
): Promise<MoonBufferCompressResult> {
	const meta = await sharp(inputBuffer, { animated: true }).metadata();
	if (meta.pages != null && meta.pages > 1) {
		return { skipped: true, reason: 'animated' };
	}

	const { data, info } = await sharp(inputBuffer)
		.rotate()
		.resize(MOON_HIGH_IMAGE_MAX_EDGE, MOON_HIGH_IMAGE_MAX_EDGE, {
			fit: 'inside',
			withoutEnlargement: true,
		})
		.webp({
			quality: MOON_HIGH_IMAGE_QUALITY,
			smartSubsample: true,
			effort: 4,
		})
		.toBuffer({ resolveWithObject: true });

	if (data.length >= inputBuffer.length) {
		return { skipped: true, reason: 'not_smaller' };
	}

	// すでに WebP かつ 1125px 以内で削減率が 5% 未満なら不要な再劣化を避けてスキップ
	const origW = meta.width ?? 0;
	const origH = meta.height ?? 0;
	if (
		sourceMime === 'image/webp'
		&& origW > 0 && origW <= MOON_HIGH_IMAGE_MAX_EDGE
		&& origH > 0 && origH <= MOON_HIGH_IMAGE_MAX_EDGE
		&& data.length >= Math.floor(inputBuffer.length * 0.95)
	) {
		return { skipped: true, reason: 'already_optimal' };
	}

	return {
		skipped: false,
		buffer: data,
		width: info.width,
		height: info.height,
	};
}

/**
 * 動画ファイルを Misskey 標準「圧縮：高」相当の省容量 MP4 (H.264 CRF 30 / 最大長辺 1280px / AAC 96k) に変換する。
 */
export async function compressVideoFileToHighMp4(inputPath: string, outputPath: string): Promise<void> {
	await new Promise<void>((resolve, reject) => {
		FFmpeg(inputPath)
			.outputOptions([
				'-c:v libx264',
				'-preset veryfast',
				'-crf 30',
				'-vf scale=\'min(1280,iw)\':\'min(1280,ih)\':force_original_aspect_ratio=decrease:force_divisible_by=2',
				'-pix_fmt yuv420p',
				'-movflags +faststart',
				'-c:a aac',
				'-b:a 96k',
				'-sn',
			])
			.format('mp4')
			.output(outputPath)
			.on('end', () => resolve())
			.on('error', (err) => reject(err))
			.run();
	});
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
		mediaType?: MoonCleanerMediaType;
		minImageBytes?: number;
		minVideoBytes?: number;
		limit?: number;
	}) {
		const mediaType: MoonCleanerMediaType = opts?.mediaType ?? 'all';
		const minImageBytes = Math.max(50 * 1024, Math.min(20 * 1024 * 1024, Math.trunc(opts?.minImageBytes ?? MOON_CLEANER_DEFAULT_MIN_IMAGE_BYTES)));
		const minVideoBytes = Math.max(256 * 1024, Math.min(200 * 1024 * 1024, Math.trunc(opts?.minVideoBytes ?? MOON_CLEANER_DEFAULT_MIN_VIDEO_BYTES)));
		const limit = Math.max(1, Math.min(200, Math.trunc(opts?.limit ?? 50)));

		const nonWebpImageMimes = ['image/jpeg', 'image/png', 'image/avif', 'image/bmp'];
		const imageCondition = `(
			(file.type IN (:...nonWebpImageMimes) AND file.size > :minImageBytes)
			OR (
				file.type = 'image/webp'
				AND (
					file.size > :webpThresholdBytes
					OR COALESCE((file.properties->>'width')::int, 0) > :highMaxEdge
					OR COALESCE((file.properties->>'height')::int, 0) > :highMaxEdge
				)
			)
		)`;
		const videoCondition = `(file.type IN (:...videoMimes) AND file.size > :minVideoBytes AND file.size <= :maxVideoInputBytes)`;

		const params = {
			userId,
			nonWebpImageMimes,
			minImageBytes,
			webpThresholdBytes: Math.max(400 * 1024, minImageBytes),
			highMaxEdge: MOON_HIGH_IMAGE_MAX_EDGE,
			videoMimes: [...MOON_COMPRESSIBLE_VIDEO_MIMES],
			minVideoBytes,
			maxVideoInputBytes: MOON_CLEANER_MAX_VIDEO_INPUT_BYTES,
		};

		const filterCondition = mediaType === 'image'
			? imageCondition
			: mediaType === 'video'
				? videoCondition
				: `(${imageCondition} OR ${videoCondition})`;

		const baseQb = this.driveFilesRepository.createQueryBuilder('file')
			.where('file.userId = :userId', { userId })
			.andWhere('file.isLink = FALSE')
			.andWhere(filterCondition, params);

		const [rows, agg] = await Promise.all([
			baseQb.clone()
				.orderBy('file.size', 'DESC')
				.addOrderBy('file.id', 'DESC')
				.take(limit)
				.getMany(),
			baseQb.clone()
				.select('COUNT(file.id)', 'cnt')
				.addSelect('COALESCE(SUM(file.size), 0)', 'totalSize')
				.addSelect(`SUM(CASE WHEN file.type LIKE 'image/%' THEN 1 ELSE 0 END)`, 'imageCount')
				.addSelect(`SUM(CASE WHEN file.type LIKE 'video/%' THEN 1 ELSE 0 END)`, 'videoCount')
				.getRawOne<{ cnt: string; totalSize: string; imageCount: string; videoCount: string }>(),
		]);

		const packedFiles = await this.driveFileEntityService.packMany(rows, { self: true });

		return {
			mediaType,
			minImageBytes,
			minVideoBytes,
			totalCount: Number(agg?.cnt ?? 0),
			totalSize: Number(agg?.totalSize ?? 0),
			imageCount: Number(agg?.imageCount ?? 0),
			videoCount: Number(agg?.videoCount ?? 0),
			files: packedFiles,
		};
	}

	private async uploadObjectStrict(key: string, body: fs.ReadStream | Buffer, contentType: string, filename: string): Promise<void> {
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

	private async replaceStoredFileAtomically(opts: {
		file: {
			id: string;
			userId: string | null;
			name: string;
			size: number;
			storedInternal: boolean;
			accessKey: string | null;
			webpublicUrl: string | null;
			webpublicAccessKey: string | null;
			thumbnailUrl: string | null;
			thumbnailAccessKey: string | null;
			blurhash: string | null;
		};
		compressedPath: string;
		compressedSize: number;
		targetMime: 'image/webp' | 'video/mp4';
		targetExt: 'webp' | 'mp4';
		fallbackWidth?: number;
		fallbackHeight?: number;
	}) {
		const { file, compressedPath, compressedSize, targetMime, targetExt, fallbackWidth, fallbackHeight } = opts;
		const oldSize = file.size;
		const oldStoredInternal = file.storedInternal;
		const oldKeys = [
			file.accessKey,
			file.webpublicUrl ? file.webpublicAccessKey : null,
			file.thumbnailUrl ? file.thumbnailAccessKey : null,
		].filter((k): k is string => Boolean(k));

		const info = await this.fileInfoService.getFileInfo(compressedPath, {
			fileName: file.name,
			skipSensitiveDetection: true,
		});

		const alts = await this.driveService.generateAlts(compressedPath, targetMime, true);
		const newName = correctFilename(file.name, targetExt);

		const newUploadedKeys: string[] = [];
		const useObjectStorage = Boolean(this.meta.useObjectStorage);

		let newUrl: string;
		let newAccessKey: string;
		let newWebpublicUrl: string | null = null;
		let newWebpublicAccessKey: string | null = null;
		let newThumbnailUrl: string | null = null;
		let newThumbnailAccessKey: string | null = null;

		try {
			if (useObjectStorage) {
				const baseUrl = this.meta.objectStorageBaseUrl
					?? `${this.meta.objectStorageUseSSL ? 'https' : 'http'}://${this.meta.objectStorageEndpoint}${this.meta.objectStoragePort ? `:${this.meta.objectStoragePort}` : ''}/${this.meta.objectStorageBucket}`;
				const prefix = this.meta.objectStoragePrefix ? `${this.meta.objectStoragePrefix}/` : '';

				newAccessKey = `${prefix}${randomUUID()}.${targetExt}`;
				newUrl = `${baseUrl}/${newAccessKey}`;
				await this.uploadObjectStrict(newAccessKey, fs.createReadStream(compressedPath), targetMime, newName);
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
				newUrl = this.internalStorageService.saveFromPath(newAccessKey, compressedPath);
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

			const newProperties: { width?: number; height?: number } = {};
			const w = info.width ?? fallbackWidth;
			const h = info.height ?? fallbackHeight;
			if (w && h) {
				newProperties.width = w;
				newProperties.height = h;
			}

			await this.driveFilesRepository.update(file.id, {
				name: newName,
				type: targetMime,
				md5: info.md5,
				size: compressedSize,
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
		} catch (err) {
			await this.deleteOldStorageKeys(!useObjectStorage, newUploadedKeys).catch(() => {});
			throw err;
		}

		// DB 更新完了後、旧オブジェクトをクラウド / ローカルストレージから削除する
		const deletedOldObjectCount = await this.deleteOldStorageKeys(oldStoredInternal, oldKeys);

		const packedUpdated = await this.driveFileEntityService.pack(file.id, { self: true });
		if (file.userId) {
			this.globalEventService.publishDriveStream(file.userId, 'fileUpdated', packedUpdated);
		}

		this.logger.succ(`Compressed drive file ${file.id} (${targetMime}): ${oldSize} -> ${compressedSize} bytes (deleted ${deletedOldObjectCount} old object(s))`);

		return {
			skipped: false,
			oldSize,
			newSize: compressedSize,
			savedBytes: Math.max(0, oldSize - compressedSize),
			deletedOldObjectCount,
			file: packedUpdated,
		};
	}

	/**
	 * 既存ドライブファイル (本人の所有する静止画・動画) を Misskey 標準「圧縮：高」相当へインプレース再圧縮し、
	 * 新しいオブジェクトの保存と DB 更新が完了した後に旧オブジェクトをストレージ（クラウド含む）から削除する。
	 * drive_file.id を維持するため、既存ノート・アイコン・卓報告・キャラ詳細からのリンクは一切切れない。
	 */
	public async compressDriveFileInPlace(me: MiLocalUser, fileId: string) {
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

		if (!file.accessKey) {
			return { skipped: true, reason: 'missing_access_key' as const, oldSize: file.size, newSize: file.size, savedBytes: 0, deletedOldObjectCount: 0, file: packedOriginal };
		}

		const isStaticImage = (MOON_COMPRESSIBLE_STATIC_IMAGE_MIMES as readonly string[]).includes(file.type);
		const isVideo = (MOON_COMPRESSIBLE_VIDEO_MIMES as readonly string[]).includes(file.type);

		if (!isStaticImage && !isVideo) {
			return { skipped: true, reason: 'unsupported_type' as const, oldSize: file.size, newSize: file.size, savedBytes: 0, deletedOldObjectCount: 0, file: packedOriginal };
		}

		if (isStaticImage) {
			const inputBuffer = file.storedInternal
				? await fs.promises.readFile(this.internalStorageService.resolvePath(file.accessKey))
				: await this.s3Service.getObjectBuffer(this.meta, file.accessKey);

			const compressed = await compressStaticImageBufferToHighWebp(inputBuffer, file.type);
			if (compressed.skipped) {
				return {
					skipped: true,
					reason: compressed.reason,
					oldSize: file.size,
					newSize: file.size,
					savedBytes: 0,
					deletedOldObjectCount: 0,
					file: packedOriginal,
				};
			}

			const [tmpOutPath, cleanupOut] = await createTemp();
			try {
				await fs.promises.writeFile(tmpOutPath, compressed.buffer);
				return await this.replaceStoredFileAtomically({
					file,
					compressedPath: tmpOutPath,
					compressedSize: compressed.buffer.length,
					targetMime: 'image/webp',
					targetExt: 'webp',
					fallbackWidth: compressed.width,
					fallbackHeight: compressed.height,
				});
			} finally {
				cleanupOut();
			}
		}

		// Video compression (High / compact MP4)
		if (file.size > MOON_CLEANER_MAX_VIDEO_INPUT_BYTES) {
			return { skipped: true, reason: 'too_large_video' as const, oldSize: file.size, newSize: file.size, savedBytes: 0, deletedOldObjectCount: 0, file: packedOriginal };
		}

		const [tmpInPath, cleanupIn] = await createTemp();
		const [tmpOutPath, cleanupOut] = await createTemp();
		try {
			const inputPath = file.storedInternal
				? this.internalStorageService.resolvePath(file.accessKey)
				: (await this.s3Service.downloadObjectToFile(this.meta, file.accessKey, tmpInPath), tmpInPath);

			await compressVideoFileToHighMp4(inputPath, tmpOutPath);

			const outStat = await fs.promises.stat(tmpOutPath);
			// 動画は 10% 以上削減できる場合のみ置き換える（すでに十分圧縮済みの動画の再劣化を防ぐ）
			if (outStat.size <= 0 || outStat.size >= Math.floor(file.size * 0.90)) {
				return {
					skipped: true,
					reason: 'already_optimal' as const,
					oldSize: file.size,
					newSize: file.size,
					savedBytes: 0,
					deletedOldObjectCount: 0,
					file: packedOriginal,
				};
			}

			return await this.replaceStoredFileAtomically({
				file,
				compressedPath: tmpOutPath,
				compressedSize: outStat.size,
				targetMime: 'video/mp4',
				targetExt: 'mp4',
			});
		} finally {
			cleanupIn();
			cleanupOut();
		}
	}
}
