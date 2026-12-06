/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export const MOON_MAX_IMAGE_BYTES = 400 * 1024;
export const MOON_ALLOWED_IMAGE_TYPES = ['image/webp', 'image/png', 'image/jpeg', 'image/avif'] as const;
export const MOON_SMART_COMPRESSION_LEVEL = 4 as const;

export type MoonImageCompressionLevel = 0 | 1 | 2 | 3 | 4;

export type MoonSmartCompressResult = {
	blob: Blob;
	mimeType: 'image/webp' | 'image/jpeg';
	ext: 'webp' | 'jpg';
};

function loadImageElement(file: Blob): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const url = URL.createObjectURL(file);
		const img = new Image();
		img.onload = () => {
			URL.revokeObjectURL(url);
			resolve(img);
		};
		img.onerror = () => {
			URL.revokeObjectURL(url);
			reject(new Error('Failed to decode image'));
		};
		img.src = url;
	});
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
	return new Promise((resolve) => {
		canvas.toBlob((blob) => resolve(blob), mimeType, quality);
	});
}

/**
 * 静止画 (PNG/JPEG/WebP/AVIF) を対象に、指定サイズ (既定 400KB) 以下になるまで
 * 段階的にリサイズ＋ WebP 圧縮して返す。
 * - 動画・音声・GIF・SVG などの対象外 MIME は処理しない (null を返す)。
 * - すでに WebP かつ上限以下で、再圧縮しても小さくならない場合は null を返す。
 */
export async function compressImageBlobToMaxBytes(
	file: Blob,
	maxBytes: number = MOON_MAX_IMAGE_BYTES,
): Promise<MoonSmartCompressResult | null> {
	if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
		return null;
	}

	const img = await loadImageElement(file);
	const origW = img.naturalWidth || img.width;
	const origH = img.naturalHeight || img.height;
	if (!origW || !origH) {
		throw new Error('INVALID_IMAGE');
	}

	const maxEdgeSteps = [1600, 1280, 1024, 800, 640];
	const qualitySteps = [0.85, 0.75, 0.65, 0.55, 0.45, 0.35, 0.25];

	// すでに上限以下の場合は 1600px/q=0.85 の 1 回だけ試して、元より小さくなるなら採用する
	if (file.size <= maxBytes && origW <= 1600 && origH <= 1600) {
		if (file.type === 'image/webp') {
			return null;
		}
		const canvas = window.document.createElement('canvas');
		canvas.width = origW;
		canvas.height = origH;
		const ctx = canvas.getContext('2d');
		if (!ctx) return null;
		ctx.drawImage(img, 0, 0, origW, origH);
		const blob = await canvasToBlob(canvas, 'image/webp', 0.85);
		if (blob && blob.type === 'image/webp' && blob.size < file.size && blob.size <= maxBytes) {
			return { blob, mimeType: 'image/webp', ext: 'webp' };
		}
		return null;
	}

	let smallestCandidate: MoonSmartCompressResult | null = null;

	for (const maxEdge of maxEdgeSteps) {
		const scale = Math.min(1, maxEdge / Math.max(origW, origH));
		const targetW = Math.max(1, Math.round(origW * scale));
		const targetH = Math.max(1, Math.round(origH * scale));
		const canvas = window.document.createElement('canvas');
		canvas.width = targetW;
		canvas.height = targetH;
		const ctx = canvas.getContext('2d');
		if (!ctx) throw new Error('CANVAS_UNAVAILABLE');
		ctx.drawImage(img, 0, 0, targetW, targetH);

		let webpSupported = false;
		for (const quality of qualitySteps) {
			const blob = await canvasToBlob(canvas, 'image/webp', quality);
			if (blob && blob.type === 'image/webp') {
				webpSupported = true;
				if (!smallestCandidate || blob.size < smallestCandidate.blob.size) {
					smallestCandidate = { blob, mimeType: 'image/webp', ext: 'webp' };
				}
				if (blob.size <= maxBytes) {
					if (file.size <= maxBytes && blob.size >= file.size) {
						return null;
					}
					return { blob, mimeType: 'image/webp', ext: 'webp' };
				}
			} else {
				break;
			}
		}

		// Fallback to JPEG if browser lacks WebP canvas encoder
		if (!webpSupported) {
			for (const quality of qualitySteps) {
				const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
				if (blob) {
					if (!smallestCandidate || blob.size < smallestCandidate.blob.size) {
						smallestCandidate = { blob, mimeType: 'image/jpeg', ext: 'jpg' };
					}
					if (blob.size <= maxBytes) {
						if (file.size <= maxBytes && blob.size >= file.size) {
							return null;
						}
						return { blob, mimeType: 'image/jpeg', ext: 'jpg' };
					}
				}
			}
		}
	}

	if (smallestCandidate && smallestCandidate.blob.size < file.size) {
		return smallestCandidate;
	}

	return null;
}

/**
 * 静止画を検証し、400KB 以下になるまでリサイズ＋ WebP 圧縮して File として返す。
 * 動画・音声・GIF は拒否する。
 */
export async function compressMoonArchiveImage(file: File, maxBytes: number = MOON_MAX_IMAGE_BYTES): Promise<File> {
	if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') {
		throw new Error('UNSUPPORTED_MEDIA_TYPE');
	}

	const isAlreadyAllowed = (MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type);
	if (isAlreadyAllowed && file.size <= maxBytes) {
		const optimized = await compressImageBlobToMaxBytes(file, maxBytes);
		if (optimized) {
			const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
			return new File([optimized.blob], `${baseName}.${optimized.ext}`, { type: optimized.mimeType });
		}
		return file;
	}

	const result = await compressImageBlobToMaxBytes(file, maxBytes);
	if (result && result.blob.size <= maxBytes) {
		const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
		return new File([result.blob], `${baseName}.${result.ext}`, { type: result.mimeType });
	}

	throw new Error('IMAGE_TOO_LARGE');
}
