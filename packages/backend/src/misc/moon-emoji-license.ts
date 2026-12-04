/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { ApiError } from '@/server/api/error.js';

// MisskeyMoon独自: 許諾内容の判定はせず、記載漏れとDB上限だけを確認する。
export function moonRequireEmojiLicense(license: unknown): asserts license is string {
	if (typeof license !== 'string' || license.trim().length === 0 || license.length > 1024) {
		throw new ApiError({
			message: 'ライセンスを空欄にすることはできません。作者・利用条件・必要な問い合わせ先などを1024文字以内で記載してください。',
			code: 'EMOJI_LICENSE_REQUIRED',
			id: '03296649-a03c-4c79-bdfc-cdd53617c30a',
		});
	}
}
