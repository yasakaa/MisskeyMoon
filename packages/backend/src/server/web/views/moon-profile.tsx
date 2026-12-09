/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { MoonPublicProfileOgpData } from '@/moon-archive/MoonProfileService.js';
import type { CommonProps } from '@/server/web/views/_.js';
import { Layout } from '@/server/web/views/base.js';

export function MoonProfilePage(props: CommonProps<{
	moonProfile: MoonPublicProfileOgpData;
}>) {
	const p = props.moonProfile;
	const ogTitle = p.displayTitle;
	const ogDescription = p.description || `${p.owner.name || `@${p.owner.username}`} の卓用プロフィール`;

	function ogBlock() {
		return (
			<>
				<meta property="og:type" content="profile" />
				<meta property="og:title" content={ogTitle} />
				<meta property="og:description" content={ogDescription} />
				<meta property="og:url" content={`${props.config.url}/@${p.owner.username}/profile`} />
				{p.bannerUrl ? (
					<>
						<meta property="og:image" content={p.bannerUrl} />
						<meta property="twitter:card" content="summary_large_image" />
					</>
				) : null}
			</>
		);
	}

	function metaBlock() {
		return (
			<>
				{p.profile?.noCrawle ? <meta name="robots" content="noindex" /> : null}
				{p.profile?.preventAiLearning ? (
					<>
						<meta name="robots" content="noimageai" />
						<meta name="robots" content="noai" />
					</>
				) : null}
				<meta name="misskey:user-username" content={p.owner.username} />
				<meta name="misskey:user-id" content={p.owner.id} />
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
