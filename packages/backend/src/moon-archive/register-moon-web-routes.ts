/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { FastifyInstance, FastifyReply } from 'fastify';
import { HtmlTemplateService } from '@/server/web/HtmlTemplateService.js';
import { MoonSessionPage } from '@/server/web/views/moon-session.js';
import { MoonCharacterPage } from '@/server/web/views/moon-character.js';
import { MoonCushionPage } from '@/server/web/views/moon-cushion.js';
import { MoonProfilePage } from '@/server/web/views/moon-profile.js';
import type { MoonArchiveService } from './MoonArchiveService.js';
import type { MoonCushionService } from './MoonCushionService.js';
import type { MoonCalendarExportService } from './MoonCalendarExportService.js';
import type { MoonProfileService } from './MoonProfileService.js';

export function registerMoonArchiveWebRoutes(
	fastify: FastifyInstance,
	deps: {
		htmlTemplateService: HtmlTemplateService;
		renderBase: (reply: FastifyReply) => Promise<FastifyReply>;
		moonArchiveService?: MoonArchiveService;
		moonCushionService?: MoonCushionService;
		moonCalendarExportService?: MoonCalendarExportService;
		moonProfileService?: MoonProfileService;
	},
): void {
	const {
		htmlTemplateService,
		renderBase,
		moonArchiveService,
		moonCushionService,
		moonCalendarExportService,
		moonProfileService,
	} = deps;

	// MoonArchive public session detail (OGP only for public visibility)
	fastify.get<{ Params: { sessionId: string; } }>('/moon/sessions/:sessionId', async (request, reply) => {
		const session = moonArchiveService
			? await moonArchiveService.getPublicSessionOgpData(request.params.sessionId)
			: null;

		if (session) {
			reply.header('Cache-Control', 'public, max-age=15');
			if (session.profile?.preventAiLearning) {
				reply.header('X-Robots-Tag', 'noimageai, noai');
			}
			return await HtmlTemplateService.replyHtml(reply, MoonSessionPage({
				session,
				...(await htmlTemplateService.getCommonData()),
			}));
		} else {
			return await renderBase(reply);
		}
	});

	// MoonArchive public character detail (OGP only for public visibility)
	fastify.get<{ Params: { characterId: string; } }>('/moon/characters/:characterId', async (request, reply) => {
		const character = moonArchiveService
			? await moonArchiveService.getPublicCharacterOgpData(request.params.characterId)
			: null;

		if (character) {
			reply.header('Cache-Control', 'public, max-age=15');
			if (character.profile?.preventAiLearning) {
				reply.header('X-Robots-Tag', 'noimageai, noai');
			}
			return await HtmlTemplateService.replyHtml(reply, MoonCharacterPage({
				character,
				...(await htmlTemplateService.getCommonData()),
			}));
		} else {
			return await renderBase(reply);
		}
	});

	// MoonArchive public/password cushion memo (OGP never leaks spoiler body or media!)
	fastify.get<{ Params: { cushionId: string; } }>('/moon/cushions/:cushionId', async (request, reply) => {
		const cushion = moonCushionService
			? await moonCushionService.getPublicCushionOgpData(request.params.cushionId)
			: null;

		if (cushion) {
			reply.header('Cache-Control', 'public, max-age=15');
			if (cushion.profile?.preventAiLearning) {
				reply.header('X-Robots-Tag', 'noimageai, noai');
			}
			return await HtmlTemplateService.replyHtml(reply, MoonCushionPage({
				cushion,
				...(await htmlTemplateService.getCommonData()),
			}));
		} else {
			return await renderBase(reply);
		}
	});

	// MoonArchive public TRPG Profile OGP (param name `:user` matches ClientServerService `/@:user/:sub?`)
	fastify.get<{ Params: { user: string; } }>('/@:user/profile', async (request, reply) => {
		const moonProfile = moonProfileService
			? await moonProfileService.getPublicProfileOgpData(request.params.user)
			: null;

		if (moonProfile) {
			reply.header('Cache-Control', 'public, max-age=15');
			if (moonProfile.profile?.preventAiLearning) {
				reply.header('X-Robots-Tag', 'noimageai, noai');
			}
			return await HtmlTemplateService.replyHtml(reply, MoonProfilePage({
				moonProfile,
				...(await htmlTemplateService.getCommonData()),
			}));
		} else {
			return await renderBase(reply);
		}
	});

	// MoonArchive iCalendar (.ics) subscription feed (secret token gated)
	fastify.get<{ Params: { token: string; }; Querystring: { birthdays?: string; } }>('/moon/calendars/:token.ics', async (request, reply) => {
		if (!moonCalendarExportService) {
			reply.code(404);
			return 'Not Found';
		}
		const includeBirthdays = request.query.birthdays === '1' || request.query.birthdays === 'true';
		const ics = await moonCalendarExportService.generateIcsByToken(request.params.token, includeBirthdays);
		if (!ics) {
			reply.code(404);
			return 'Not Found';
		}
		reply.header('Content-Type', 'text/calendar; charset=utf-8');
		reply.header('Cache-Control', 'private, max-age=300');
		reply.header('X-Robots-Tag', 'noindex, nofollow');
		reply.header('Content-Disposition', `inline; filename="${ics.filename.replace(/"/g, '')}"`);
		return ics.content;
	});
}
