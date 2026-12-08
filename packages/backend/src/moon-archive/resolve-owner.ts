/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { IsNull } from 'typeorm';
import type { UsersRepository } from '@/models/_.js';
import type { MiLocalUser } from '@/models/User.js';

/**
 * Resolve archive target ownerId with strict priority:
 *   1. Explicit `ps.userId`
 *   2. Explicit `ps.username` (local user lookup; returns null if not found — NEVER falls back to `me.id`)
 *   3. Logged-in caller `me.id` (only when neither `userId` nor `username` was specified)
 */
export async function resolveMoonArchiveOwnerId(
	usersRepository: UsersRepository,
	ps: { userId?: string; username?: string },
	me: MiLocalUser | null | undefined,
): Promise<string | null> {
	if (ps.userId) return ps.userId;
	if (ps.username) {
		const user = await usersRepository.findOneBy({
			usernameLower: ps.username.toLowerCase(),
			host: IsNull(),
		});
		return user?.id ?? null;
	}
	return me?.id ?? null;
}
