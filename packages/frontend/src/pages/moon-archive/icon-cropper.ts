/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { defineAsyncComponent, markRaw } from 'vue';
import type * as Misskey from 'misskey-js';
import * as os from '@/os.js';
import type { UploaderFeatures } from '@/composables/use-uploader.js';
import { MOON_ALLOWED_IMAGE_TYPES } from './types.js';
import type { MoonPackedCoverFile } from './types.js';

/**
 * Misskey 標準の MkUploaderDialog を安全に開くラッパー。
 * os.launchUploader はキャンセル時に Promise が永遠に解決されないため、
 * canceled / closed 時も確実に [] で解決する。
 */
export function launchUploaderSafe(
	files: File[],
	options?: {
		folderId?: string | null;
		multiple?: boolean;
		features?: UploaderFeatures;
	},
): Promise<Misskey.entities.DriveFile[]> {
	if (files.length === 0) return Promise.resolve([]);
	return new Promise((resolve, reject) => {
		let settled = false;
		let dispose: (() => void) | null = null;
		const finish = (result: Misskey.entities.DriveFile[]) => {
			if (settled) return;
			settled = true;
			resolve(result);
		};
		os.popupAsyncWithDialog(import('@/components/MkUploaderDialog.vue').then(x => x.default), {
			files: markRaw(files),
			folderId: options?.folderId,
			multiple: options?.multiple,
			features: options?.features,
		}, {
			done: (driveFiles: Misskey.entities.DriveFile[]) => {
				finish(driveFiles);
			},
			canceled: () => {
				finish([]);
			},
			closed: () => {
				finish([]);
				dispose?.();
			},
		}).then(d => {
			dispose = d.dispose;
		}, err => {
			if (!settled) {
				settled = true;
				reject(err);
			}
		});
	});
}

/**
 * Misskey 標準の MkCropperDialog を開き、確定時はクロップ後の File、キャンセル時は null を返す。
 * (os.cropImageFile はキャンセル時に Promise が永遠に解決されないため安全なラッパーを用意)
 */
export function cropImageFileSafe(imageFile: File, aspectRatio: number | null = 1): Promise<File | null> {
	return new Promise(resolve => {
		let settled = false;
		const finish = (result: File | null) => {
			if (settled) return;
			settled = true;
			resolve(result);
		};
		const { dispose } = os.popup(defineAsyncComponent(() => import('@/components/MkCropperDialog.vue')), {
			imageFile,
			aspectRatio,
		}, {
			ok: (x: File | Blob) => {
				const out = x instanceof File
					? x
					: new File([x], imageFile.name.replace(/\.[^.]+$/, '') + '-icon.png', { type: x.type || 'image/png' });
				finish(out);
			},
			cancel: () => {
				finish(null);
			},
			closed: () => {
				finish(null);
				dispose();
			},
		});
	});
}

/**
 * 既存のドライブ画像 URL 等をクロップ用に File へ変換する。
 */
export async function fetchImageUrlAsFile(url: string, fallbackName = 'character-icon.png'): Promise<File> {
	const res = await window.fetch(url, { credentials: 'same-origin' });
	if (!res.ok) {
		throw new Error(`HTTP ${res.status}`);
	}
	const blob = await res.blob();
	const mime = blob.type && blob.type.startsWith('image/') ? blob.type : 'image/png';
	const safeName = fallbackName.trim() || 'character-icon.png';
	return new File([blob], safeName, { type: mime });
}

/**
 * File をクロップして Misskey ドライブへアップロードし、MoonPackedCoverFile として返す。
 * skipCrop=true の場合はクロップをスキップしてそのままアップロードする。
 */
export async function uploadCharacterIconFile(
	sourceFile: File,
	opts: { aspectRatio?: number | null; skipCrop?: boolean } = {},
): Promise<MoonPackedCoverFile | null> {
	if (!(MOON_ALLOWED_IMAGE_TYPES as readonly string[]).includes(sourceFile.type)) {
		throw new Error('UNSUPPORTED_IMAGE_TYPE');
	}
	const fileToUpload = opts.skipCrop
		? sourceFile
		: await cropImageFileSafe(sourceFile, opts.aspectRatio !== undefined ? opts.aspectRatio : 1);
	if (!fileToUpload) return null;

	const uploadedFiles = await launchUploaderSafe([fileToUpload], { multiple: false });
	const uploaded = uploadedFiles[0];
	if (!uploaded) return null;
	return {
		id: uploaded.id,
		url: uploaded.url,
		thumbnailUrl: uploaded.thumbnailUrl ?? null,
		name: uploaded.name,
		type: uploaded.type,
		size: uploaded.size,
		blurhash: uploaded.blurhash ?? null,
		isSensitive: uploaded.isSensitive,
	};
}
