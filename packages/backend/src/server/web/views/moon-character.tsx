/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { MoonPublicCharacterOgpData } from '@/moon-archive/MoonArchiveService.js';
import type { CommonProps } from '@/server/web/views/_.js';
import { Layout } from '@/server/web/views/base.js';

export function MoonCharacterPage(props: CommonProps<{
	character: MoonPublicCharacterOgpData;
}>) {
	const c = props.character;
	const ogTitle = c.system ? `${c.name} (${c.system})` : c.name;
	const ogDescription = [c.ruby, c.summary]
		.filter((v): v is string => Boolean(v && v.trim()))
		.map(v => v.trim().replace(/\s+/g, ' '))
		.join(' / ')
		.slice(0, 200);

	function ogBlock() {
		return (
			<>
				<meta property="og:type" content="profile" />
				<meta property="og:title" content={ogTitle} />
				{ogDescription ? <meta property="og:description" content={ogDescription} /> : null}
				<meta property="og:url" content={`${props.config.url}/moon/characters/${c.id}`} />
				{c.imageUrl && !c.imageIsSensitive ? (
					<>
						<meta property="og:image" content={c.imageUrl} />
						<meta property="twitter:card" content="summary_large_image" />
					</>
				) : c.owner.avatarUrl ? (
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
				{c.profile?.noCrawle ? <meta name="robots" content="noindex" /> : null}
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
