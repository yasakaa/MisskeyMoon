/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { ref } from 'vue';
import lightTheme from '@@/themes/_light.json5';
import darkTheme from '@@/themes/_dark.json5';
import { compile, themeProps } from '@@/js/theme.js';
import type { CompiledTheme, Theme } from '@@/js/theme.js';
import { themeManager } from '@/theme.js';
import { mainRouter } from '@/router.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import type { MoonArchiveThemeConfig, MoonPackedProfile } from './types.js';

const MOON_ARCHIVE_ROUTE_PATHS = new Set([
	'/@:username/profile',
	'/@:username/sessions',
	'/@:username/characters',
	'/@:username/archive-tags',
	'/@:username/calendar',
	'/@:username/cushions',
	'/@:username/guide',
]);

export function isMoonArchiveRoutePath(routePath: string | null | undefined): boolean {
	if (!routePath) return false;
	return routePath.startsWith('/moon/') || MOON_ARCHIVE_ROUTE_PATHS.has(routePath);
}

export const DEFAULT_MOON_THEME_CONFIG: MoonArchiveThemeConfig = {
	colorMode: 'site',
	layoutPreset: 'standard',
	themeName: null,
	base: null,
	accent: null,
	bg: null,
	panel: null,
	fg: null,
	divider: null,
};

export function parseColorToHex(raw: string | null | undefined, rejectTranslucent = false): string | null {
	if (!raw) return null;
	const s = raw.trim();
	const hex6 = s.match(/^#([0-9a-fA-F]{6})$/);
	if (hex6) return `#${hex6[1].toLowerCase()}`;
	const hex3 = s.match(/^#([0-9a-fA-F]{3})$/);
	if (hex3) {
		const [r, g, b] = hex3[1].toLowerCase().split('');
		return `#${r}${r}${g}${g}${b}${b}`;
	}
	const rgb = s.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*[,/]\s*([0-9.]+%?))?\s*\)$/i);
	if (rgb) {
		if (rejectTranslucent && rgb[4] != null) {
			const rawAlpha = rgb[4].endsWith('%') ? parseFloat(rgb[4]) / 100 : parseFloat(rgb[4]);
			if (Number.isFinite(rawAlpha) && rawAlpha < 0.99) return null;
		}
		const toHex = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
		return `#${toHex(rgb[1])}${toHex(rgb[2])}${toHex(rgb[3])}`;
	}
	return null;
}

export function hexToRgba(hex: string, alpha: number): string {
	const clean = parseColorToHex(hex);
	if (!clean) return `rgba(139, 92, 246, ${alpha})`;
	const r = parseInt(clean.slice(1, 3), 16);
	const g = parseInt(clean.slice(3, 5), 16);
	const b = parseInt(clean.slice(5, 7), 16);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getHexLuminance(hex: string): number {
	const clean = parseColorToHex(hex);
	if (!clean) return 0.5;
	const r = parseInt(clean.slice(1, 3), 16) / 255;
	const g = parseInt(clean.slice(3, 5), 16) / 255;
	const b = parseInt(clean.slice(5, 7), 16) / 255;
	const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
	return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function pickContrastFg(hex: string): string {
	const clean = parseColorToHex(hex);
	if (!clean) return '#ffffff';
	return getHexLuminance(clean) > 0.42 ? '#141414' : '#ffffff';
}

export function captureCurrentMisskeyTheme(): Pick<MoonArchiveThemeConfig, 'themeName' | 'base' | 'accent' | 'bg' | 'panel' | 'fg' | 'divider'> {
	const compiled = themeManager.currentCompiledTheme as Record<string, unknown> | null;
	const current = themeManager.currentTheme;
	const rootStyle = typeof window !== 'undefined' ? window.getComputedStyle(window.document.documentElement) : null;

	const read = (key: string, rejectTranslucent = false): string | null => {
		const fromCompiled = compiled?.[key];
		if (typeof fromCompiled === 'string') {
			return parseColorToHex(fromCompiled, rejectTranslucent);
		}
		const fromCss = rootStyle?.getPropertyValue(`--MI_THEME-${key}`);
		return parseColorToHex(fromCss, rejectTranslucent);
	};

	const base: 'light' | 'dark' = current?.base === 'dark'
		|| (current?.base == null && typeof window !== 'undefined' && window.document.documentElement.dataset.colorScheme === 'dark')
		? 'dark'
		: 'light';

	return {
		themeName: current?.name ?? null,
		base,
		accent: read('accent'),
		bg: read('bg'),
		panel: read('panel'),
		fg: read('fg'),
		divider: read('divider', true),
	};
}

export function buildMoonThemeStyleVars(
	theme: MoonArchiveThemeConfig | null | undefined,
	overrideAccent?: string | null,
	disableCustomTheme = false,
): Record<string, string> {
	const fallbackVars: Record<string, string> = {
		'--moon-accent': 'var(--MI_THEME-accent)',
		'--moon-profile-accent': 'var(--MI_THEME-accent)',
		'--moon-accent-soft': 'var(--MI_THEME-accentedBg)',
		'--moon-accent-glow': 'color-mix(in srgb, var(--MI_THEME-accent) 28%, transparent)',
	};
	if (disableCustomTheme) return fallbackVars;
	const overrideHex = parseColorToHex(overrideAccent);
	const mode = theme?.colorMode ?? 'site';
	const themeAccent = mode !== 'site' ? parseColorToHex(theme?.accent) : null;
	const effectiveAccent = overrideHex ?? themeAccent;

	if (effectiveAccent) {
		return {
			'--moon-accent': effectiveAccent,
			'--moon-profile-accent': effectiveAccent,
			'--moon-accent-soft': hexToRgba(effectiveAccent, 0.14),
			'--moon-accent-glow': hexToRgba(effectiveAccent, 0.28),
		};
	}

	return fallbackVars;
}

type MoonDocumentThemeEntry = {
	theme: MoonArchiveThemeConfig | null | undefined;
	overrideAccent?: string | null;
	disableCustomTheme: boolean;
};

function compileMoonDocumentTheme(entry: MoonDocumentThemeEntry): {
	compiled: CompiledTheme;
	colorScheme: 'light' | 'dark';
} | null {
	if (entry.disableCustomTheme) return null;
	const theme = entry.theme;
	const mode = theme?.colorMode ?? 'site';
	const overrideHex = parseColorToHex(entry.overrideAccent);
	const themeAccent = mode !== 'site' ? parseColorToHex(theme?.accent) : null;
	const effectiveAccent = overrideHex ?? themeAccent;

	if (mode === 'full' && theme) {
		const bg = parseColorToHex(theme.bg);
		const panel = parseColorToHex(theme.panel);
		const fg = parseColorToHex(theme.fg);
		if (bg && panel && fg) {
			const bgLum = getHexLuminance(bg);
			const colorScheme: 'light' | 'dark' = bgLum < 0.25
				? 'dark'
				: bgLum > 0.65
					? 'light'
					: (theme.base ?? (bgLum < 0.42 ? 'dark' : 'light'));
			const baseTemplate = colorScheme === 'dark' ? darkTheme : lightTheme;
			const rawDivider = parseColorToHex(theme.divider);
			const isCorruptedDivider = (colorScheme === 'dark' && rawDivider === '#ffffff')
				|| (colorScheme === 'light' && rawDivider === '#000000');
			const safeDivider = rawDivider && !isCorruptedDivider ? rawDivider : null;

			const synthetic: Theme = {
				id: '__moon_archive_theme__',
				name: theme.themeName || 'Moon Theme',
				author: 'MoonArchive',
				base: colorScheme,
				props: {
					...baseTemplate.props,
					bg,
					panel,
					fg,
					deckBg: '@bg',
					...(effectiveAccent ? {
						accent: effectiveAccent,
						fgOnAccent: pickContrastFg(effectiveAccent),
						link: effectiveAccent,
					} : {}),
					...(safeDivider ? { divider: safeDivider } : {}),
				},
			};
			try {
				return {
					compiled: compile(synthetic),
					colorScheme,
				};
			} catch {
				return null;
			}
		}
	}

	if (effectiveAccent) {
		const viewerTheme = themeManager.currentTheme;
		const viewerBase: 'light' | 'dark' = viewerTheme?.base === 'dark'
			|| (viewerTheme?.base == null && typeof window !== 'undefined' && window.document.documentElement.dataset.colorScheme === 'dark')
			? 'dark'
			: 'light';
		const baseTemplate = viewerBase === 'dark' ? darkTheme : lightTheme;
		const merged: Theme = {
			id: '__moon_archive_accent__',
			name: theme?.themeName || 'Moon Accent',
			author: 'MoonArchive',
			base: viewerBase,
			props: {
				...baseTemplate.props,
				...(viewerTheme?.props ?? {}),
				accent: effectiveAccent,
				fgOnAccent: pickContrastFg(effectiveAccent),
				link: effectiveAccent,
			},
		};
		try {
			return {
				compiled: compile(merged),
				colorScheme: viewerBase,
			};
		} catch {
			return null;
		}
	}

	return null;
}

function applyCompiledThemeToDocument(compiled: CompiledTheme, colorScheme: 'light' | 'dark'): void {
	if (typeof window === 'undefined') return;
	const docEl = window.document.documentElement;
	docEl.dataset.colorScheme = colorScheme;
	docEl.style.setProperty('color-scheme', colorScheme);

	for (const tag of window.document.head.children) {
		if (tag.tagName === 'META' && tag.getAttribute('name') === 'theme-color') {
			if (compiled.htmlThemeColor) {
				tag.setAttribute('content', compiled.htmlThemeColor);
			}
			break;
		}
	}

	for (const key of themeProps) {
		const value = compiled[key];
		if (value) {
			docEl.style.setProperty(`--MI_THEME-${key}`, value.toString());
		} else {
			docEl.style.removeProperty(`--MI_THEME-${key}`);
		}
	}
}

function restoreViewerDocumentTheme(): void {
	const viewerCompiled = themeManager.currentCompiledTheme;
	const viewerTheme = themeManager.currentTheme;
	if (!viewerCompiled || !viewerTheme) return;
	const colorScheme: 'light' | 'dark' = viewerTheme.base === 'dark' ? 'dark' : 'light';
	applyCompiledThemeToDocument(viewerCompiled, colorScheme);
}

const activeDocumentThemes = new Map<symbol, MoonDocumentThemeEntry>();
let isMoonDocumentThemeApplied = false;
let themeManagerListenerBound = false;

function reapplyActiveMoonDocumentTheme(): void {
	let latest: MoonDocumentThemeEntry | null = null;
	for (const entry of activeDocumentThemes.values()) {
		latest = entry;
	}
	if (!latest) {
		if (isMoonDocumentThemeApplied && !isMoonArchiveRoutePath(mainRouter.currentRoute.value.path)) {
			isMoonDocumentThemeApplied = false;
			restoreViewerDocumentTheme();
		}
		return;
	}
	const compiledResult = compileMoonDocumentTheme(latest);
	if (compiledResult) {
		isMoonDocumentThemeApplied = true;
		applyCompiledThemeToDocument(compiledResult.compiled, compiledResult.colorScheme);
	} else if (isMoonDocumentThemeApplied) {
		isMoonDocumentThemeApplied = false;
		restoreViewerDocumentTheme();
	}
}

function ensureThemeManagerListener(): void {
	if (themeManagerListenerBound) return;
	themeManagerListenerBound = true;
	themeManager.on('themeChanged', () => {
		if (activeDocumentThemes.size > 0) {
			reapplyActiveMoonDocumentTheme();
		}
	});
	mainRouter.on('change', () => {
		if (!isMoonArchiveRoutePath(mainRouter.currentRoute.value.path) && isMoonDocumentThemeApplied) {
			activeDocumentThemes.clear();
			isMoonDocumentThemeApplied = false;
			restoreViewerDocumentTheme();
		}
	});
}

export function syncMoonDocumentTheme(token: symbol, entry: MoonDocumentThemeEntry): void {
	ensureThemeManagerListener();
	activeDocumentThemes.delete(token);
	activeDocumentThemes.set(token, entry);
	reapplyActiveMoonDocumentTheme();
}

export function releaseMoonDocumentTheme(token: symbol): void {
	if (!activeDocumentThemes.has(token)) return;
	activeDocumentThemes.delete(token);
	reapplyActiveMoonDocumentTheme();
}

// Shared viewer opt-out state (per browser session)
const STORAGE_DISABLE_CUSTOM = 'moonArchive:viewerDisableCustomTheme';

function readInitialDisable(): boolean {
	try {
		return window.sessionStorage.getItem(STORAGE_DISABLE_CUSTOM) === '1';
	} catch {
		return false;
	}
}

export const viewerDisableCustomTheme = ref<boolean>(readInitialDisable());

export function setViewerDisableCustomTheme(next: boolean): void {
	viewerDisableCustomTheme.value = next;
	try {
		if (next) window.sessionStorage.setItem(STORAGE_DISABLE_CUSTOM, '1');
		else window.sessionStorage.removeItem(STORAGE_DISABLE_CUSTOM);
	} catch {
		// ignore storage errors
	}
}

// Per-owner in-memory theme cache
const ownerThemeCache = new Map<string, MoonArchiveThemeConfig>();
const inflightRequests = new Map<string, Promise<MoonArchiveThemeConfig>>();

export function cacheMoonOwnerTheme(userId: string, username: string | null | undefined, config: MoonArchiveThemeConfig): void {
	ownerThemeCache.set(`id:${userId}`, config);
	if (username) {
		ownerThemeCache.set(`u:${username.toLowerCase()}`, config);
	}
}

export function invalidateMoonOwnerThemeCache(userId?: string | null, username?: string | null): void {
	if (userId) ownerThemeCache.delete(`id:${userId}`);
	if (username) ownerThemeCache.delete(`u:${username.toLowerCase()}`);
}

export function getCachedMoonOwnerTheme(opts: {
	userId?: string | null;
	username?: string | null;
}): MoonArchiveThemeConfig | null {
	const key = opts.userId ? `id:${opts.userId}` : opts.username ? `u:${opts.username.toLowerCase()}` : '';
	if (!key) return null;
	return ownerThemeCache.get(key) ?? null;
}

export async function fetchMoonOwnerTheme(opts: {
	userId?: string | null;
	username?: string | null;
}): Promise<MoonArchiveThemeConfig> {
	const key = opts.userId ? `id:${opts.userId}` : opts.username ? `u:${opts.username.toLowerCase()}` : '';
	if (!key) return DEFAULT_MOON_THEME_CONFIG;
	const cached = ownerThemeCache.get(key);
	if (cached) return cached;
	const pending = inflightRequests.get(key);
	if (pending) return pending;

	const req = (async () => {
		try {
			const params: Record<string, unknown> = { includeWidgetData: true };
			if (opts.userId) params.userId = opts.userId;
			else if (opts.username) params.username = opts.username;
			const res = await (misskeyApi as any)('moon/archive/profile/show', params) as MoonPackedProfile;
			const cfg = res.themeConfig ?? DEFAULT_MOON_THEME_CONFIG;
			cacheMoonOwnerTheme(res.userId, res.owner.username, cfg);
			return cfg;
		} catch {
			return DEFAULT_MOON_THEME_CONFIG;
		} finally {
			inflightRequests.delete(key);
		}
	})();
	inflightRequests.set(key, req);
	return req;
}
