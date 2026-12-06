/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export const MOON_MAX_IMAGE_BYTES = 400 * 1024;
export const MOON_ALLOWED_IMAGE_TYPES = ['image/webp', 'image/png', 'image/jpeg', 'image/avif'] as const;

function loadImageElement(file: File): Promise<HTMLImageElement> {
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
 * 静止画を検証し、400KB 以下になるまでリサイズ＋ WebP 圧縮して File として返す。
 * 動画・音声・GIF は拒否する。
 */
export async function compressMoonArchiveImage(file: File, maxBytes: number = MOON_MAX_IMAGE_BYTES): Promise<File> {
	if (!file.type.startsWith('image/') || file.type === 'image/gif') {
		throw new Error('UNSUPPORTED_MEDIA_TYPE');
	}

	const isAlreadyAllowed = (MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type);
	if (isAlreadyAllowed && file.size <= maxBytes) {
		return file;
	}

	const img = await loadImageElement(file);
	const origW = img.naturalWidth || img.width;
	const origH = img.naturalHeight || img.height;
	if (!origW || !origH) {
		throw new Error('INVALID_IMAGE');
	}

	const maxEdgeSteps = [1600, 1280, 1024, 800];
	const qualitySteps = [0.85, 0.75, 0.65, 0.55, 0.45, 0.35];
	const baseName = file.name.replace(/\.[^.]+$/, '') || 'cover';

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

		for (const quality of qualitySteps) {
			const blob = await canvasToBlob(canvas, 'image/webp', quality);
			if (blob && blob.type === 'image/webp' && blob.size <= maxBytes) {
				return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
			}
		}

		// Fallback to JPEG if browser lacks WebP canvas encoder
		for (const quality of qualitySteps) {
			const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
			if (blob && blob.size <= maxBytes) {
				return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
			}
		}
	}

	throw new Error('IMAGE_TOO_LARGE');
}
