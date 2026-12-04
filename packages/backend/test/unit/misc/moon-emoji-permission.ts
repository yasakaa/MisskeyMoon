/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { describe, expect, test, vi } from 'vitest';
import { MoonEmojiPermissionService } from '@/core/MoonEmojiPermissionService.js';
import { moonRequireEmojiLicense } from '@/misc/moon-emoji-license.js';
import { CustomEmojiService } from '@/core/CustomEmojiService.js';
import { MiEmoji } from '@/models/Emoji.js';
import { MoonEmojiOwner } from '@/models/MoonEmojiOwner.js';

describe('moonRequireEmojiLicense', () => {
	test('accepts non-empty licenses up to 1024 characters', () => {
		expect(() => moonRequireEmojiLicense('CC0 1.0')).not.toThrow();
		expect(() => moonRequireEmojiLicense('a'.repeat(1024))).not.toThrow();
	});

	test('rejects missing, empty, whitespace-only, and over-limit licenses', () => {
		for (const invalid of [null, undefined, '', '   ', '\u3000\t\n', 'a'.repeat(1025)]) {
			expect(() => moonRequireEmojiLicense(invalid)).toThrow();
		}
	});
});

describe('MoonEmojiPermissionService', () => {
	function createService(opts: {
		policies?: Partial<{ canManageCustomEmojis: boolean; moonCanManageOwnCustomEmojis: boolean }>;
		isAdmin?: boolean;
		emoji?: { id: string } | null;
		isOwner?: boolean;
	}) {
		const emojiRepo = {
			findOneBy: vi.fn().mockResolvedValue(opts.emoji ?? null),
		};
		const ownerRepo = {
			existsBy: vi.fn().mockResolvedValue(opts.isOwner ?? false),
		};
		const db = {
			getRepository: vi.fn((entity: unknown) => {
				if (entity === MiEmoji) return emojiRepo;
				if (entity === MoonEmojiOwner) return ownerRepo;
				throw new Error('Unexpected repository request');
			}),
		};
		const roleService = {
			getUserPolicies: vi.fn().mockResolvedValue({
				canManageCustomEmojis: false,
				moonCanManageOwnCustomEmojis: false,
				...opts.policies,
			}),
			isAdministrator: vi.fn().mockResolvedValue(opts.isAdmin ?? false),
		};
		return {
			service: new MoonEmojiPermissionService(db as any, roleService as any),
			emojiRepo,
			ownerRepo,
		};
	}

	test('grants full access to administrators and full emoji managers', async () => {
		const admin = createService({ isAdmin: true });
		expect(await admin.service.requireAccess({ id: 'u1' })).toBe(true);

		const manager = createService({ policies: { canManageCustomEmojis: true } });
		expect(await manager.service.requireAccess({ id: 'u2' })).toBe(true);
	});

	test('grants limited access to own-emoji managers and denies unauthorized users', async () => {
		const limited = createService({ policies: { moonCanManageOwnCustomEmojis: true } });
		expect(await limited.service.requireAccess({ id: 'u3' })).toBe(false);

		const denied = createService({});
		await expect(denied.service.requireAccess({ id: 'u4' })).rejects.toThrow();
	});

	test('requireOwnFile allows only files owned by the user', () => {
		const { service } = createService({ policies: { moonCanManageOwnCustomEmojis: true } });
		expect(() => service.requireOwnFile({ id: 'u1' }, { userId: 'u1' })).not.toThrow();
		expect(() => service.requireOwnFile({ id: 'u1' }, { userId: 'u2' })).toThrow();
		expect(() => service.requireOwnFile({ id: 'u1' }, { userId: null })).toThrow();
	});

	test('requireOwnedEmoji resolves owned emoji to id and blocks others or unowned emojis', async () => {
		const own = createService({
			policies: { moonCanManageOwnCustomEmojis: true },
			emoji: { id: 'e1' },
			isOwner: true,
		});
		expect(await own.service.requireOwnedEmoji({ id: 'u1' }, { name: 'cat' })).toEqual({ id: 'e1' });

		const notOwned = createService({
			policies: { moonCanManageOwnCustomEmojis: true },
			emoji: { id: 'e2' },
			isOwner: false,
		});
		await expect(notOwned.service.requireOwnedEmoji({ id: 'u1' }, { id: 'e2' })).rejects.toThrow();

		const missing = createService({
			policies: { moonCanManageOwnCustomEmojis: true },
			emoji: null,
			isOwner: true,
		});
		await expect(missing.service.requireOwnedEmoji({ id: 'u1' }, { id: 'e3' })).rejects.toThrow();

		const full = createService({ policies: { canManageCustomEmojis: true } });
		expect(await full.service.requireOwnedEmoji({ id: 'u1' }, { name: 'any' })).toEqual({ name: 'any' });
		expect(full.emojiRepo.findOneBy).not.toHaveBeenCalled();
	});
});

describe('CustomEmojiService ownership and license rules', () => {
	function createEmojiService() {
		const txInsert = vi.fn().mockResolvedValue(undefined);
		const txFindOneByOrFail = vi.fn().mockImplementation(async (_target: unknown, where: { id: string }) => ({
			id: where.id,
			name: 'sample',
			host: null,
		}));
		const emojisRepository = {
			target: MiEmoji,
			insertOne: vi.fn().mockImplementation(async (row: any) => row),
			update: vi.fn().mockResolvedValue(undefined),
			findOneBy: vi.fn().mockResolvedValue({ id: 'e1', name: 'legacy', host: null, license: null }),
			findOneByOrFail: vi.fn().mockResolvedValue({ id: 'e1', name: 'legacy', host: null, license: null }),
			manager: {
				transaction: vi.fn(async (cb: any) => cb({
					insert: txInsert,
					findOneByOrFail: txFindOneByOrFail,
				})),
			},
		};
		const service = new CustomEmojiService(
			{} as any,
			emojisRepository as any,
			{} as any,
			{ gen: () => 'emoji-1' } as any,
			{
				packDetailed: vi.fn().mockResolvedValue({ id: 'emoji-1' }),
				packDetailedMany: vi.fn().mockResolvedValue([]),
			} as any,
			{ log: vi.fn() } as any,
			{ publishBroadcastStream: vi.fn() } as any,
		);
		service.localEmojisCache = { refresh: vi.fn() } as any;
		return { service, emojisRepository, txInsert };
	}

	test('records owner in the same transaction when adding a local emoji with moderator', async () => {
		const { service, txInsert } = createEmojiService();
		await service.add({
			originalUrl: 'https://example.test/a.png',
			publicUrl: 'https://example.test/a.png',
			fileType: 'image/png',
			name: 'sample',
			category: null,
			aliases: [],
			host: null,
			license: 'CC0 1.0',
			isSensitive: false,
			localOnly: false,
			roleIdsThatCanBeUsedThisEmojiAsReaction: [],
		}, { id: 'u1' } as any);

		expect(txInsert).toHaveBeenCalledTimes(2);
		expect(txInsert).toHaveBeenNthCalledWith(2, MoonEmojiOwner, { emojiId: 'emoji-1', userId: 'u1' });
	});

	test('rejects blank license on local add and setLicenseBulk, while allowing remote add without license', async () => {
		const { service, emojisRepository } = createEmojiService();
		await expect(service.add({
			originalUrl: 'https://example.test/a.png',
			publicUrl: 'https://example.test/a.png',
			fileType: 'image/png',
			name: 'blank',
			category: null,
			aliases: [],
			host: null,
			license: '   ',
			isSensitive: false,
			localOnly: false,
			roleIdsThatCanBeUsedThisEmojiAsReaction: [],
		}, { id: 'u1' } as any)).rejects.toThrow();

		await service.add({
			originalUrl: 'https://remote.test/a.png',
			publicUrl: 'https://remote.test/a.png',
			fileType: 'image/png',
			name: 'remote_ok',
			category: null,
			aliases: [],
			host: 'remote.test',
			license: null,
			isSensitive: false,
			localOnly: false,
			roleIdsThatCanBeUsedThisEmojiAsReaction: [],
		});
		expect(emojisRepository.insertOne).toHaveBeenCalledTimes(1);

		await expect(service.setLicenseBulk(['e1'], '')).rejects.toThrow();
	});

	test('allows omitting license on update for legacy emoji, but rejects clearing license to blank', async () => {
		const { service } = createEmojiService();
		expect(await service.update({ id: 'e1', category: 'cats' })).toBeNull();
		await expect(service.update({ id: 'e1', license: null })).rejects.toThrow();
	});
});
