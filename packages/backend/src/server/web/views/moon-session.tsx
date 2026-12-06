/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { MoonPublicSessionOgpData } from '@/moon-archive/MoonArchiveService.js';
import type { CommonProps } from '@/server/web/views/_.js';
import { Layout } from '@/server/web/views/base.js';

export function MoonSessionPage(props: CommonProps<{
	session: MoonPublicSessionOgpData;
}>) {
	const s = props.session;
	const ogTitle = s.system ? `${s.scenarioTitle} (${s.system})` : s.scenarioTitle;
	const ogDescription = [s.outcome, s.quote, s.comment]
		.filter((v): v is string => Boolean(v && v.trim()))
		.map(v => v.trim().replace(/\s+/g, ' '))
		.join(' / ')
		.slice(0, 200);

	function ogBlock() {
		return (
			<>
				<meta property="og:type" content="article" />
				<meta property="og:title" content={ogTitle} />
				{ogDescription ? <meta property="og:description" content={ogDescription} /> : null}
				<meta property="og:url" content={`${props.config.url}/moon/sessions/${s.id}`} />
				{s.coverImageUrl && !s.coverIsSensitive ? (
					<>
						<meta property="og:image" content={s.coverImageUrl} />
						<meta property="twitter:card" content="summary_large_image" />
					</>
				) : s.owner.avatarUrl ? (
					<>
						<meta property="og:image" content={s.owner.avatarUrl} />
						<meta property="twitter:card" content="summary" />
					</>
				) : null}
			</>
		);
	}

	function metaBlock() {
		return (
			<>
				{s.profile?.noCrawle ? <meta name="robots" content="noindex" /> : null}
				{s.profile?.preventAiLearning ? (
					<>
						<meta name="robots" content="noimageai" />
						<meta name="robots" content="noai" />
					</>
				) : null}
				<meta name="misskey:user-username" content={s.owner.username} />
				<meta name="misskey:user-id" content={s.owner.id} />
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
