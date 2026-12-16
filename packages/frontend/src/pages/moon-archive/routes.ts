/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { AsyncComponentLoader } from 'vue';
import type { RouteDef } from '@/lib/nirax.js';

type PageLoader = (loader: AsyncComponentLoader) => ReturnType<typeof import('vue').defineAsyncComponent>;

export function createMoonArchiveUserRoutes(page: PageLoader) {
	return [{
		path: '/@:username/profile',
		component: page(() => import('@/pages/moon-archive/profile.vue')),
	}, {
		path: '/@:username/sessions',
		component: page(() => import('@/pages/moon-archive/sessions.vue')),
	}, {
		path: '/@:username/characters',
		component: page(() => import('@/pages/moon-archive/characters.vue')),
	}, {
		path: '/@:username/archive-tags',
		component: page(() => import('@/pages/moon-archive/tag-hub.vue')),
	}, {
		path: '/@:username/calendar',
		component: page(() => import('@/pages/moon-archive/calendar.vue')),
	}, {
		path: '/@:username/cushions',
		component: page(() => import('@/pages/moon-archive/cushions.vue')),
	}, {
		path: '/@:username/guide',
		component: page(() => import('@/pages/moon-archive/guide.vue')),
	}] as const satisfies RouteDef[];
}

export function createMoonArchiveRoutes(page: PageLoader) {
	return [{
		path: '/moon/profile',
		component: page(() => import('@/pages/moon-archive/profile.vue')),
	}, {
		path: '/moon/sessions/:sessionId',
		component: page(() => import('@/pages/moon-archive/session-detail.vue')),
	}, {
		path: '/moon/sessions',
		component: page(() => import('@/pages/moon-archive/sessions.vue')),
	}, {
		path: '/moon/characters/chart',
		component: page(() => import('@/pages/moon-archive/character-chart.vue')),
		loginRequired: true,
	}, {
		path: '/moon/characters/:characterId',
		component: page(() => import('@/pages/moon-archive/character-detail.vue')),
	}, {
		path: '/moon/characters',
		component: page(() => import('@/pages/moon-archive/characters.vue')),
	}, {
		path: '/moon/tags',
		component: page(() => import('@/pages/moon-archive/tag-hub.vue')),
	}, {
		path: '/moon/calendar',
		component: page(() => import('@/pages/moon-archive/calendar.vue')),
	}, {
		path: '/moon/cushions/:cushionId',
		component: page(() => import('@/pages/moon-archive/cushion-detail.vue')),
	}, {
		path: '/moon/cushions',
		component: page(() => import('@/pages/moon-archive/cushions.vue')),
	}, {
		path: '/moon/guide',
		component: page(() => import('@/pages/moon-archive/guide.vue')),
	}] as const satisfies RouteDef[];
}
