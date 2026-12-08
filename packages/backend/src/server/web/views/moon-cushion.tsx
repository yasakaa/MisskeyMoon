/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { MoonPublicCushionOgpData } from '@/moon-archive/MoonCushionService.js';
import type { CommonProps } from '@/server/web/views/_.js';
import { Layout } from '@/server/web/views/base.js';

export function MoonCushionPage(props: CommonProps<{
	cushion: MoonPublicCushionOgpData;
}>) {
	const c = props.cushion;
	const prefix = c.accessMode === 'password' ? '🔐 ' : '🛡️ ';
	const ogTitle = `${prefix}${c.title}`;
	// NEVER include spoiler body or attached spoiler media in OGP!
	const ogDescription = [c.cautionText, c.maskedPreview]
		.filter((v): v is string => Boolean(v && v.trim()))
		.map(v => v.trim().replace(/\s+/g, ' '))
		.join(' / ')
		.slice(0, 200)
		|| (c.accessMode === 'password' ? 'パスワード保護されたクッションメモ' : 'ワンクッション付きメモ');

	function ogBlock() {
		return (
			<>
				<meta property="og:type" content="article" />
				<meta property="og:title" content={ogTitle} />
				<meta property="og:description" content={ogDescription} />
				<meta property="og:url" content={`${props.config.url}/moon/cushions/${c.id}`} />
				{c.owner.avatarUrl ? (
					<>
						<meta property="og:image" content={c.owner.avatarUrl} />
						<meta property="twitter:card" content="summary" />
					</>
				) : null}
			</>
		);
	}

	function metaBlock() {
		return (
			<>
				{(c.accessMode === 'password' || c.profile?.noCrawle) ? <meta name="robots" content="noindex" /> : null}
				{c.profile?.preventAiLearning ? (
					<>
						<meta name="robots" content="noimageai" />
						<meta name="robots" content="noai" />
					</>
				) : null}
				<meta name="misskey:user-username" content={c.owner.username} />
				<meta name="misskey:user-id" content={c.owner.id} />
			</>
		);
	}

	return (
		<Layout
			{...props}
			title={`${ogTitle} | ${props.instanceName}`}
			desc={ogDescription}
			metaSlot={metaBlock()}
			ogSlot={ogBlock()}
		>
		</Layout>
	);
}
