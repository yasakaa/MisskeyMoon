/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { execFileSync } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import sharp from 'sharp';
import { describe, expect, test } from 'vitest';
import {
	compressStaticImageBufferToHighWebp,
	compressVideoFileToHighMp4,
	MOON_COMPRESSIBLE_STATIC_IMAGE_MIMES,
	MOON_COMPRESSIBLE_VIDEO_MIMES,
	MOON_HIGH_IMAGE_MAX_EDGE,
} from '@/moon-archive/MoonDriveCleanerService.js';

describe('MoonDriveCleanerService High-preset image & video compression', () => {
	test('allowlists include static images and videos but exclude audio, gif, and svg', () => {
		const imageMimes = MOON_COMPRESSIBLE_STATIC_IMAGE_MIMES as readonly string[];
		const videoMimes = MOON_COMPRESSIBLE_VIDEO_MIMES as readonly string[];

		expect(imageMimes).toContain('image/png');
		expect(imageMimes).toContain('image/jpeg');
		expect(imageMimes).toContain('image/webp');
		expect(imageMimes).not.toContain('image/gif');
		expect(imageMimes).not.toContain('image/svg+xml');
		expect(imageMimes).not.toContain('audio/mpeg');

		expect(videoMimes).toContain('video/mp4');
		expect(videoMimes).toContain('video/quicktime');
		expect(videoMimes).toContain('video/x-matroska');
		expect(videoMimes).toContain('video/webm');
		expect(videoMimes).not.toContain('audio/mpeg');
	});

	test('compresses a large PNG using Misskey High preset (max 1125px WebP)', async () => {
		const width = 1800;
		const height = 1200;
		const raw = crypto.randomBytes(width * height * 3);
		const largePng = await sharp(raw, { raw: { width, height, channels: 3 } })
			.png({ compressionLevel: 1 })
			.toBuffer();

		const result = await compressStaticImageBufferToHighWebp(largePng, 'image/png');
		expect(result.skipped).toBe(false);
		if (!result.skipped) {
			expect(result.buffer.length).toBeLessThan(largePng.length);
			const meta = await sharp(result.buffer).metadata();
			expect(meta.format).toBe('webp');
			expect(meta.width).toBeLessThanOrEqual(MOON_HIGH_IMAGE_MAX_EDGE);
			expect(meta.height).toBeLessThanOrEqual(MOON_HIGH_IMAGE_MAX_EDGE);
		}
	});

	test('skips animated multi-page WebP images without flattening them', async () => {
		const frame1 = Buffer.alloc(32 * 32 * 3, 200);
		const frame2 = Buffer.alloc(32 * 32 * 3, 50);
		const stacked = Buffer.concat([frame1, frame2]);
		const animatedWebp = await sharp(stacked, {
			raw: { width: 32, height: 64, channels: 3, pageHeight: 32 },
		})
			.webp({ delay: [100, 100] })
			.toBuffer();

		const animMeta = await sharp(animatedWebp, { animated: true }).metadata();
		expect(animMeta.pages).toBe(2);

		const result = await compressStaticImageBufferToHighWebp(animatedWebp, 'image/webp');
		expect(result).toEqual({ skipped: true, reason: 'animated' });
	});

	test('skips already-compressed small WebP without degrading it', async () => {
		const raw = Buffer.alloc(640 * 480 * 3, 128);
		const alreadyWebp = await sharp(raw, { raw: { width: 640, height: 480, channels: 3 } })
			.webp({ quality: 85 })
			.toBuffer();

		const result = await compressStaticImageBufferToHighWebp(alreadyWebp, 'image/webp');
		expect(result.skipped).toBe(true);
	});

	test('compresses a synthetic video into compact H.264 MP4', async () => {
		const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'moon-vid-test-'));
		const inPath = path.join(tmpDir, 'input.mp4');
		const outPath = path.join(tmpDir, 'output.mp4');
		try {
			// Generate a 1-second 640x360 high-bitrate synthetic MP4 via ffmpeg CLI
			execFileSync('ffmpeg', [
				'-y',
				'-f', 'lavfi',
				'-i', 'testsrc=duration=1:size=640x360:rate=24',
				'-c:v', 'libx264',
				'-crf', '10',
				'-pix_fmt', 'yuv420p',
				inPath,
			], { stdio: 'ignore' });

			const inStat = await fs.promises.stat(inPath);
			expect(inStat.size).toBeGreaterThan(0);

			await compressVideoFileToHighMp4(inPath, outPath);

			const outStat = await fs.promises.stat(outPath);
			expect(outStat.size).toBeGreaterThan(0);
			expect(outStat.size).toBeLessThan(inStat.size);
		} finally {
			await fs.promises.rm(tmpDir, { recursive: true, force: true });
		}
	}, 30000);
});
