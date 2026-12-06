/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import * as crypto from 'node:crypto';
import sharp from 'sharp';
import { describe, expect, test } from 'vitest';
import {
	compressStaticImageBufferToWebp,
	MOON_CLEANER_DEFAULT_MAX_BYTES,
	MOON_COMPRESSIBLE_STATIC_IMAGE_MIMES,
} from '@/moon-archive/MoonDriveCleanerService.js';

describe('MoonDriveCleanerService smart compression', () => {
	test('allowlist excludes audio, video, gif, and svg', () => {
		const mimes = MOON_COMPRESSIBLE_STATIC_IMAGE_MIMES as readonly string[];
		expect(mimes).toContain('image/png');
		expect(mimes).toContain('image/jpeg');
		expect(mimes).toContain('image/webp');
		expect(mimes).not.toContain('image/gif');
		expect(mimes).not.toContain('image/svg+xml');
		expect(mimes).not.toContain('video/mp4');
		expect(mimes).not.toContain('audio/mpeg');
	});

	test('compresses a large noisy PNG down to <= 400KB WebP', async () => {
		const width = 1800;
		const height = 1200;
		// Generate high-entropy RGBA image so uncompressed PNG exceeds 400KB
		const raw = crypto.randomBytes(width * height * 3);
		const largePng = await sharp(raw, { raw: { width, height, channels: 3 } })
			.png({ compressionLevel: 1 })
			.toBuffer();

		expect(largePng.length).toBeGreaterThan(MOON_CLEANER_DEFAULT_MAX_BYTES);

		const result = await compressStaticImageBufferToWebp(largePng, MOON_CLEANER_DEFAULT_MAX_BYTES);
		expect(result.skipped).toBe(false);
		if (!result.skipped) {
			expect(result.buffer.length).toBeLessThanOrEqual(MOON_CLEANER_DEFAULT_MAX_BYTES);
			expect(result.buffer.length).toBeLessThan(largePng.length);
			const meta = await sharp(result.buffer).metadata();
			expect(meta.format).toBe('webp');
			expect(meta.width).toBeLessThanOrEqual(1600);
			expect(meta.height).toBeLessThanOrEqual(1600);
		}
	});

	test('skips animated multi-page WebP images without flattening them', async () => {
		// Create a 2-frame stacked raw buffer and encode as animated WebP (pageHeight = 32)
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

		const result = await compressStaticImageBufferToWebp(animatedWebp, MOON_CLEANER_DEFAULT_MAX_BYTES);
		expect(result).toEqual({ skipped: true, reason: 'animated' });
	});
});
