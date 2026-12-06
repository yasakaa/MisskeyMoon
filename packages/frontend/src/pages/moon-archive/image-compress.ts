/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export {
	compressImageBlobToMaxBytes,
	compressMoonArchiveImage,
	MOON_ALLOWED_IMAGE_TYPES,
	MOON_MAX_IMAGE_BYTES,
	MOON_SMART_COMPRESSION_LEVEL,
} from '@/utility/moon-image-compress.js';
export type {
	MoonImageCompressionLevel,
	MoonSmartCompressResult,
} from '@/utility/moon-image-compress.js';
