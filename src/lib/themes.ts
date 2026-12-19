// Themes (owner, 2026-10-14): a whole look saved under a name and used again on any dashboard: colours, font,
// corners, depth, blur, spacing, see-through tiles, border, accent, hover, text size, grid dots and the background
// picture with its dimming. Not in a theme: your name, group snap and status dots (how gro behaves, not how it
// looks). Kept on gro's server (src/lib/server/themes.ts), shared by every dashboard. Pure.
import type { Look } from '#lib/theme.js';

export const THEME_KEYS = ['palette', 'custom', 'font', 'depth', 'blur', 'corners', 'dots', 'picture', 'pictureDim', 'space', 'gap', 'solid', 'accent', 'pairs', 'text', 'border', 'borderColour', 'hover'] as const;
export type ThemeLook = Partial<Pick<Look, (typeof THEME_KEYS)[number]>>;
/** A saved theme as the page sees it: its look (`picture` only says whether it has one) and its colours to show. */
export type ThemeInfo = { id: string; name: string; look: ThemeLook; picture: boolean };

/** The part of a look a theme keeps. */
export const themeLook = (look: Look): ThemeLook => Object.fromEntries(THEME_KEYS.filter((k) => look[k] !== undefined).map((k) => [k, look[k]])) as ThemeLook;

/** The change to a look that puts a theme on it: every theme part set, the ones it has not (own colours, a
 * picture) taken off. `picture`: when the theme's picture was set on this dashboard, if it has one. */
export function wearing(theme: ThemeLook, picture?: string): Partial<Look> {
	const off = Object.fromEntries(THEME_KEYS.map((k) => [k, undefined]));
	const { picture: _, ...rest } = theme;
	return { ...off, ...rest, picture } as Partial<Look>;
}

/** Whether a dashboard's look is this theme now (the picture compared only by whether there is one). */
export function isWorn(look: Look, t: ThemeInfo): boolean {
	const now = themeLook(look);
	return THEME_KEYS.every((k) => (k === 'picture' ? !!now.picture === t.picture : JSON.stringify(now[k]) === JSON.stringify(t.look[k])));
}
