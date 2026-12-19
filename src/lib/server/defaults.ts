import { preset } from '#lib/modules/simple.js';
import { PLUS_PICTURE } from '#lib/migrate.js';
import { DEFAULT_MODULE_LOOK, SCHEMA_VERSION, type Dashboard } from '#lib/schema.js';
import { DEFAULT_LOOK } from '#lib/theme.js';
import type { ThemeLook } from '#lib/themes.js';
import start from '#lib/server/start.json';

// gro's own themes (owner, 2026-11-24), saved on a new install in this order; the gro theme is the first look.
const PLAIN = { font: 'JetBrains Mono', depth: 'shadow', blur: 0, corners: 8, dots: true, pictureDim: 50, text: 100, border: 0, borderColour: '#87c2af', hover: 'zoom' } as const;
const DIM = { ...PLAIN, palette: 'Mustard Flamingo', space: 5, gap: 6, solid: 35, accent: 'auto', pairs: 'kind' } as const;
export const GRO_THEME: ThemeLook = { ...PLAIN, palette: 'gro', space: 4, gap: 10, solid: 100, accent: 'auto', pairs: 'kind' };
export const THEMES: { name: string; look: ThemeLook }[] = [
	{ name: 'gro theme', look: GRO_THEME },
	{ name: 'gro light', look: { palette: 'gro', custom: ['#e5e2ff', '#fff4f4', '#fbdd1b', '#ecb000', '#ed13a4', '#9411bf', '#0be491', '#16ba37'], font: 'System', depth: 'none', blur: 0, corners: 0, dots: true, pictureDim: 50, space: 5, gap: 8, solid: 100, accent: 'auto', pairs: 'kind', text: 100, border: 2, borderColour: '#9411bf', hover: 'zoom' } },
	{ name: 'Papaya', look: { ...DIM, custom: ['#0a2924', '#007533', '#f5b505', '#f55600', '#c8f4cd'] } },
	{ name: 'Deep', look: { ...DIM, custom: ['#0a0a29', '#182772', '#05b9f5', '#f500d4', '#bad0f5'] } },
	{ name: 'Mono', look: { ...DIM, palette: 'Matador', custom: ['#050505', '#333333', '#b1b1b1', '#7f7f7f', '#eaeaea'] } },
	{ name: 'Cream', look: { palette: 'gro', custom: ['#ece4d4', '#f9f4e8', '#f733a2', '#13c437', '#1d1b2e'], font: 'Space Grotesk', depth: 'none', blur: 0, corners: 30, dots: false, pictureDim: 50, space: 5, gap: 12, solid: 100, accent: 'auto', pairs: 'kind', text: 100, border: 3, borderColour: '#1d1b2e', hover: 'zoom' } }
];

/** What a new install starts with (owner, 2026-11-24): the owner's START dashboard (`start.json`, its pictures
 * written in, put in the picture store on load) in the gro theme. The browser tests keep their own small one. */
export function defaultDashboard(id: string): Dashboard {
	if (process.env.GRO_TEST === '1') return testDashboard(id);
	return { ...(start as unknown as Dashboard), id, name: 'Home', settings: { ...(start.settings as unknown as Dashboard['settings']), look: { ...DEFAULT_LOOK, ...GRO_THEME } } };
}

/** The browser tests' starting dashboard. */
function testDashboard(id: string): Dashboard {
	return {
		id,
		name: 'Home',
		schemaVersion: SCHEMA_VERSION,
		settings: { notePaper: 'palette', autoSnapshots: 'weekly', palettes: [], goo: 20, look: DEFAULT_LOOK },
		modules: [
			{ id: 'wide', type: 'module', look: DEFAULT_MODULE_LOOK, config: preset('header', { text: 'gro' }) },
			{ id: 'a', type: 'module', look: DEFAULT_MODULE_LOOK, config: preset('bookmark', { url: 'https://svelte.dev', title: 'Svelte' }) },
			{
				id: 'b',
				type: 'folder',
				look: DEFAULT_MODULE_LOOK,
				config: {
					title: 'Work',
					modules: [{ id: 'w1', type: 'module', look: DEFAULT_MODULE_LOOK, config: preset('bookmark', { url: 'https://github.com', title: 'GitHub' }) }],
					layouts: { lg: [{ moduleId: 'w1', x: 0, y: 0, w: 2, h: 2 }], md: [], sm: [], xl: [] }
				}
			},
			{ id: 'c', type: 'module', look: DEFAULT_MODULE_LOOK, config: preset('bookmark', { url: 'https://example.com' }) },
			{ id: 'half', type: 'module', look: DEFAULT_MODULE_LOOK, config: preset('bookmark', { url: 'https://kit.svelte.dev', icon: '★' }) },
			// A "+" for the first thing to do (owner, 2026-10-21): New module, without having to guess right-click.
			{ id: 'add', type: 'module', look: DEFAULT_MODULE_LOOK, config: preset('picture', { face: 'icon', iconName: 'plus', iconMono: true, iconPicture: PLUS_PICTURE, iconSize: 84, click: 'open', win: 'new' }) }
		],
		layouts: {
			lg: [
				{ moduleId: 'wide', x: 0, y: 0, w: 48, h: 2 },
				{ moduleId: 'a', x: 0, y: 2, w: 2, h: 2 },
				{ moduleId: 'b', x: 2, y: 2, w: 4, h: 4 },
				{ moduleId: 'c', x: 10, y: 3, w: 6, h: 2 },
				{ moduleId: 'half', x: 6, y: 2, w: 1, h: 2 },
				{ moduleId: 'add', x: 46, y: 2, w: 2, h: 2 }
			],
			md: [],
			sm: []
		},
		groups: []
	};
}

/** A new dashboard (owner's calls, 2026-10-12): the look it was made from, and a Dashboards tile in the corner so
 * there is always a way back. */
export function newDashboard(id: string, name: string, look: Dashboard['settings']['look']): Dashboard {
	return {
		id,
		name,
		schemaVersion: SCHEMA_VERSION,
		settings: { notePaper: 'palette', autoSnapshots: 'weekly', palettes: [], goo: 20, look },
		modules: [{ id: 'dashboards', type: 'module', look: DEFAULT_MODULE_LOOK, config: preset('dashboards') }],
		layouts: { lg: [{ moduleId: 'dashboards', x: 0, y: 0, w: 6, h: 6 }], md: [], sm: [], xl: [] },
		groups: []
	};
}
