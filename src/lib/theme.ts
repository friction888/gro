// The look (docs/DECISIONS.md, Design): one style for every palette. A palette is 5 colours; every other
// colour is derived by fixed rules so text stays readable (4.5:1), which is what lets users make their own.
// Shape, depth and blur are settings too. Pure TypeScript: `lookVars` gives the CSS variables to set.

import { colourName } from '#lib/colour.js';
export type Palette = [base: string, surface: string, primary: string, secondary: string, text: string];
/** The palette's five colours as Settings names them (owner, 2026-11-05: Background and Tile, as gro calls them
 * elsewhere; stored and in the code still base and surface). */
export const PALETTE_PARTS = ['Background', 'Tile', 'Primary', 'Secondary', 'Text'] as const;

/** Built-in palettes: five colours (one pair), or eight (three pairs: gro's own). */
export const PALETTES: Record<string, string[]> = {
	// gro's own (owner, 2026-11-18): the owner's dark blue-greys, then two yellows, pink and purple, turquoise and green.
	gro: ['#0f1729', '#1a1e40', '#ffe431', '#ffbe00', '#ff33bb', '#ae16e0', '#05fe9f', '#28cf49'],
	Nocturne: ['#2b2a2a', '#2a5f56', '#eb763f', '#7f89c2', '#ebe4da'],
	'Lily Pad': ['#173d2d', '#91fe60', '#ff7852', '#cff1d1', '#f6f8f8'],
	Marigold: ['#0e3a32', '#184947', '#e99725', '#da6528', '#9fb6a5'],
	'Séance': ['#0d0714', '#170e24', '#a855f7', '#2dd4bf', '#f3e8ff'],
	'Mustard Flamingo': ['#173d2d', '#7f762d', '#ff86a5', '#f5c772', '#fff2e2'],
	Matador: ['#050505', '#111111', '#ff3b30', '#ffcc00', '#ffffff'],
	Brandy: ['#2b2a2a', '#826a59', '#d85127', '#eaaf5c', '#b4ceb9'],
	Boudoir: ['#161b5f', '#2669bb', '#7a96e7', '#b27ad5', '#caa7f6'],
	// Trial candidates for gro's out-of-the-box palette (owner, 2026-11-18), on the owner's dark blue-grey.
	Sherwood: ['#1e232b', '#2f4f43', '#d8492e', '#e3ab2f', '#efe6d4'],
	Mascis: ['#1f2330', '#4a2a5c', '#18f0c0', '#ff5cbf', '#f3eef6'],
	// Stormy (was Blue-grey; owner, 2026-11-25): ships with gro.
	Stormy: ['#1c2029', '#283040', '#ffbe00', '#ff1dd6', '#eef0f4']
};

// Fonts bundled with gro (Fontsource, OFL; loaded in src/routes/+layout.svelte), so every machine shows the
// same letters and nothing is fetched from the internet. A browser downloads only the ones in use.
const font = (family: string, fallback: 'sans-serif' | 'monospace') =>
	`'${family}', ${fallback === 'monospace' ? 'ui-monospace, monospace' : 'system-ui, sans-serif'}`;
export const FONTS: Record<string, string> = {
	'JetBrains Mono': font('JetBrains Mono Variable', 'monospace'),
	Inter: font('Inter Variable', 'sans-serif'),
	Geist: font('Geist Variable', 'sans-serif'),
	'DM Sans': font('DM Sans Variable', 'sans-serif'),
	Manrope: font('Manrope Variable', 'sans-serif'),
	'Space Grotesk': font('Space Grotesk Variable', 'sans-serif'),
	'Geist Mono': font('Geist Mono Variable', 'monospace'),
	'IBM Plex Mono': font('IBM Plex Mono', 'monospace'),
	'Fira Code': font('Fira Code Variable', 'monospace'),
	'Space Mono': font('Space Mono', 'monospace'),
	System: 'system-ui, sans-serif',
	Serif: "Georgia, 'Times New Roman', serif",
	Monospace: 'ui-monospace, monospace'
};

export const DEPTHS = ['none', 'shadow', 'glow'] as const;
export type Depth = (typeof DEPTHS)[number];
export const ACCENTS = ['auto', 'mixed', 'primary', 'secondary'] as const;
export const HOVERS = ['outline', 'zoom'] as const;
export const PAIRINGS = ['kind', 'turns'] as const;
/** Readability (owner, 2026-11-05): `help` keeps words (4.5:1) and graphics (rings, dots, highlights: 3:1) readable,
 * `words` only words, `none` neither (Settings warns). Either way the tile and the background are never changed:
 * the small thing on them is (the colour chosen, else another of the palette's that reads, else the nearest nudged
 * lighter or darker). */
export const READABILITY = ['help', 'words', 'none'] as const;
export type Readability = (typeof READABILITY)[number];
export type Look = {
	palette: string;
	custom?: string[];
	font: string;
	depth: Depth;
	blur: number;
	/** Every tile's corners, px. */
	corners: number;
	/** Dots marking the cells. */
	dots: boolean;
	/** A module rested on another's edge joins it in a group. */
	groupSnap: boolean;
	/** Your name, for {name} in a Text. */
	yourName: string;
	/** A picture behind the dashboard: when it was set (see /api/background), or unset for none. */
	picture?: string;
	/** How much the Base colour covers that picture, %. */
	pictureDim: number;
	/** Space between a module's edge and its content, px. */
	space: number;
	/** Space between neighbouring tiles, px (on the dashboard and in folders). */
	gap: number;
	/** How solid tiles are, 0–100 %. */
	solid: number;
	/** Which palette colour the small coloured parts inside modules use. */
	accent: (typeof ACCENTS)[number];
	/** On a three-pair palette, which pair each module takes (owner, 2026-11-18): by its kind, or in turns. */
	pairs: (typeof PAIRINGS)[number];
	/** Text size everywhere, 80–150 %. */
	text: number;
	/** Every tile's border, px, and its colour ('auto': worked out from each tile). */
	border: number;
	borderColour: string;
	/** What a tile does under the pointer. */
	hover: (typeof HOVERS)[number];
	/** Pointing at a bookmark shows whether its site answers. */
	statusDots: boolean;
	/** How much gro keeps things readable (owner, 2026-11-05): words and graphics, words only, or nothing. */
	readability: Readability;
	/** More columns on a screen 2400 px wide or more (owner, 2026-11-11: off unless asked). */
	ultrawide: boolean;
};

/** Corner radii in pixels (top-left, top-right, bottom-right, bottom-left) for each tile shape. */
/** The Square choice for one module (Modules → Tile shape): the old square tile's corners. */
export const SQUARE = 3;
/** Content keeps clear of corners up to this size (Frame). */
export const ROUND_MAX = 24;

// ---- colour maths ----
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
export const mix = (a: string, b: string, t: number) => hex(rgb(a).map((v, i) => v * (1 - t) + rgb(b)[i]! * t));
const lum = (h: string) => {
	const [r, g, b] = rgb(h).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
/** WCAG contrast ratio: 4.5 is needed for text, 3 for marks and outlines. */
export const contrast = (a: string, b: string) => {
	const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
	return (x! + 0.05) / (y! + 0.05);
};
const best = (bg: string, ...cands: string[]) => cands.reduce((a, b) => (contrast(b, bg) > contrast(a, bg) ? b : a));
/** The first candidate readable on bg, else the most readable of them and black and white. */
const readable = (bg: string, ...cands: string[]) => cands.find((c) => contrast(c, bg) >= 4.5) ?? best(bg, ...cands, '#000000', '#ffffff');
/** `fg` faded toward `bg` only as far as it stays readable (for secondary text). */
const fade = (fg: string, bg: string) => {
	let t = 0;
	while (t < 0.5 && contrast(mix(fg, bg, t + 0.05), bg) >= 4.6) t += 0.05;
	return mix(fg, bg, t);
};

/** A colour that reads on `bg` at `min`: `want` if it does, else the first of `others` (the palette's colours) that
 * does, else the most readable of them nudged lighter or darker, 5 % at a time, until it does. `bg` stays as it is. */
export function readableOn(bg: string, min: number, want: string, ...others: string[]): string {
	const all = [want, ...others];
	const ok = all.find((c) => contrast(c, bg) >= min);
	if (ok) return ok;
	const start = best(bg, ...all);
	const away = contrast('#000000', bg) > contrast('#ffffff', bg) ? '#000000' : '#ffffff';
	for (let t = 0.05; t < 1; t += 0.05) if (contrast(mix(start, away, t), bg) >= min) return mix(start, away, t);
	return away;
}

/**
 * Shades instead of lines (owner's calls, 2026-09-28): the page, then windows a step lighter (darker on a light
 * page), then section cards slightly darker than the window, and wells (fields, pickers) darker again.
 * Colour circles keep their own light and shadow (`--bead`), so none vanishes into a shade.
 */
/** Windows and menus: the page colour a step lighter (darker on a light page). On a dark page the step goes toward
 * the Tile colour when that is only a little lighter, so windows keep the tiles' hue rather than greying
 * (UI review, Also #12: gro's windows were grey-blue beside purple-navy tiles). */
export function panelOf(base: string, tile = base): string {
	if (lum(base) >= 0.2) return mix(base, '#000000', 0.05);
	if (lum(tile) > lum(base) && contrast(tile, base) < 1.3) return mix(base, tile, 0.7);
	return mix(base, '#ffffff', 0.05);
}

function layers(base: string, tile = base): Record<string, string> {
	const panel = panelOf(base, tile);
	// A light page (an own palette): gentle steps, so faded text still reads on cards and wells (design pass,
	// 2026-10-24; the dark steps made a light window's wells mid-grey, under its own faded text).
	if (lum(panel) > 0.4) {
		let light = mix(panel, '#000000', 0.06);
		for (let t = 0.08; contrast(light, panel) < SHADE_STEP && t <= 0.2; t += 0.02) light = mix(panel, '#000000', t);
		return { section: light, well: mix(panel, '#000000', 0.14) };
	}
	// Cards are a shade darker than the window, unless the window is already so dark that darker would not
	// show (Matador): then they step lighter until they stand apart (owner's call).
	let section = mix(panel, '#000000', 0.25);
	for (let t = 0.02; contrast(section, panel) < SHADE_STEP && t <= 0.3; t += 0.02) section = mix(panel, '#ffffff', t);
	return { section, well: mix(panel, '#000000', 0.5) };
}

/** How far apart a card and its window must be (contrast ratio) to read as two shades. */
export const SHADE_STEP = 1.15;

/** Every colour the style uses, from the palette's five. */
export function derive([base, surface, primary, secondary, text]: Palette, level: Readability = 'help'): Record<string, string> {
	// Tiles are the Tile colour as chosen (owner, 2026-11-05: never nudged); the words on them are made to read.
	const tile = surface;
	const words = level !== 'none';
	const marks = level === 'help';
	const tileText = words ? readableOn(tile, 4.5, best(tile, text, base), text, base, primary, secondary) : best(tile, text, base);
	const pageText = words ? readableOn(base, 4.5, text, primary, secondary) : text;
	const onColour = (c: string) => (words ? readableOn(c, 4.5, best(c, base, text), base, text) : best(c, base, text));
	return {
		base, surface, primary, secondary, text: pageText,
		tile,
		'tile-text': tileText,
		// No automatic edge on tiles (owner's call, 2026-09-28): only the border set in Settings draws one.
		'tile-edge': 'transparent',
		// Faded text (names, captions, times): mixed toward the tile while it reads; at None your colour as it is.
		'tile-muted': words ? fade(tileText, tile) : tileText,
		'tile-accent': marks ? readableOn(tile, 3, primary, secondary, tileText) : ([primary, secondary].find((c) => contrast(c, tile) >= ACCENT_CONTRAST) ?? tileText),
		'page-muted': words ? fade(pageText, base) : pageText,
		'page-accent': words ? readableOn(base, 4.5, primary, secondary, pageText) : primary,
		'on-primary': onColour(primary),
		'on-secondary': onColour(secondary),
		focus: marks ? readableOn(base, 3, secondary, primary, pageText) : ([secondary, primary].find((c) => contrast(c, base) >= ACCENT_CONTRAST) ?? pageText),
		// Delete and other risky actions' words read even at None (owner, 2026-11-25: yellow Delete on gro light).
		'danger-text': words ? readableOn(base, 4.5, primary, pageText) : contrast(primary, base) >= 3 ? primary : pageText,
		// Menus and the folder window: the page colour lifted a little, so page text works on them.
		panel: panelOf(base, surface),
		...layers(base, surface),
		edge: mix(base, text, 0.12),
		'edge-strong': mix(base, text, 0.28),
		'grid-mark': mix(base, text, 0.2)
	};
}

export const DEFAULT_LOOK: Look = { palette: 'gro', font: 'JetBrains Mono', depth: 'shadow', blur: 8, corners: 12, dots: true, groupSnap: true, yourName: '', pictureDim: 30, space: 5, gap: 5, solid: 100, accent: 'mixed', pairs: 'kind', text: 100, border: 0, borderColour: 'auto', hover: 'outline', statusDots: false, readability: 'help', ultrawide: false };

/** The colours a look uses as chosen, 5 or 8: its own, or a named palette (gro's if the name is unknown). */
export const coloursOf = (look: Look): string[] =>
	look.custom?.length === 5 || look.custom?.length === 8 ? look.custom : (PALETTES[look.palette] ?? PALETTES.gro!);
/** The accent pairs: one (Primary, Secondary) or three. */
export const pairsOf = (look: Look): [string, string][] => {
	const c = coloursOf(look);
	return c.length === 8 ? [[c[2]!, c[3]!], [c[4]!, c[5]!], [c[6]!, c[7]!]] : [[c[2]!, c[3]!]];
};
/** Text on an eight-colour palette's Background: near-white or near-black, whichever reads. */
const workedText = (base: string) => (contrast('#eef0f4', base) >= contrast('#14161c', base) ? '#eef0f4' : '#14161c');
/** The palette as five colours (Background, Tile, the pair `pair` as Primary and Secondary, Text). */
export const paletteOf = (look: Look, pair = 0): Palette => {
	const c = coloursOf(look);
	if (c.length !== 8) return c as Palette;
	const [p, s] = pairsOf(look)[pair] ?? pairsOf(look)[0]!;
	return [c[0]!, c[1]!, p, s, workedText(c[0]!)];
};
/** Every palette colour a colour can be picked as (owner, 2026-11-18: all of them, one pair or three), in the order
 * shown: stored by role, so a pick follows the palette. Pairs 2 and 3 only on a three-pair palette. */
export const ROLE_NAMES: [role: string, label: string][] = [['tile', 'Tile'], ['primary', 'Primary'], ['secondary', 'Secondary'], ['primary2', 'Primary 2'], ['secondary2', 'Secondary 2'], ['primary3', 'Primary 3'], ['secondary3', 'Secondary 3'], ['base', 'Background'], ['text', 'Text']];
/** `ROLE_NAMES` the palette has, the pairs' colours named by what they look like ("Pink", "Purple"; owner,
 * 2026-11-23: "Primary 2" spoke to the system, not to people). Two alike get a number. */
export function namedRoles(roles: Record<string, string>): [role: string, label: string][] {
	const PAIRS = ['primary', 'secondary', 'primary2', 'secondary2', 'primary3', 'secondary3'];
	const shown = ROLE_NAMES.filter(([r]) => r in roles);
	const named = shown.map(([r, l]): [string, string] => [r, PAIRS.includes(r) && roles[r] ? colourName(roles[r]) : l]);
	return named.map(([r, l], i) => {
		const same = named.filter(([, o]) => o === l);
		return [r, same.length > 1 ? `${l} ${named.slice(0, i + 1).filter(([, o]) => o === l).length}` : l];
	});
}
/** The palette's colours by role (`ROLE_NAMES`; `surface` too, as older values say Tile). */
export function rolesOf(look: Look): Record<string, string> {
	const [base, surface, primary, secondary, text] = paletteOf(look);
	const pairs = pairsOf(look);
	const more: Record<string, string> = pairs.length === 3 ? { primary2: pairs[1]![0], secondary2: pairs[1]![1], primary3: pairs[2]![0], secondary3: pairs[2]![1] } : {};
	return { tile: surface, surface, primary, secondary, ...more, base, text };
}
/** Five colours made eight (Own palette's Three pairs): the pair kept first, two more to start from. */
export const toPairs = (c: string[]): string[] => (c.length === 8 ? c : [c[0]!, c[1]!, c[2]!, c[3]!, ...PALETTES.gro!.slice(4)]);
/** Eight made five (One pair): the first pair kept, the text worked out. */
export const toOnePair = (c: string[]): string[] => (c.length === 5 ? c : [c[0]!, c[1]!, c[2]!, c[3]!, workedText(c[0]!)]);

/** The accent is the colour the owner chose wherever it can be seen at all (owner, 2026-11-05: no 3:1 or 2:1 rule);
 * below this it is all but invisible (a colour on itself, a Primary tile), and the next colour stands in. How well it
 * reads is shown in Settings → Colours instead (`accentChecks`). */
export const ACCENT_CONTRAST = 1.3;
/** Below this an accent is hard to see (WCAG's minimum for graphics): Settings warns. */
export const ACCENT_WARN = 3;

/** How Primary and Secondary stand out on the page and on the tiles, for Settings' warning. */
/** Three pairs: each accent named by its pair and colour ("Pair 2's #ae16e0"). */
export function accentChecks(look: Look): { name: string; on: 'page' | 'tiles'; ratio: number }[] {
	const [base, tile] = paletteOf(look);
	const pairs = pairsOf(look);
	const named = pairs.length === 1 ? ([['Primary', pairs[0]![0]], ['Secondary', pairs[0]![1]]] as const) : pairs.flatMap(([a, b], i) => [[`Pair ${i + 1}'s ${a}`, a], [`Pair ${i + 1}'s ${b}`, b]] as const);
	return named.flatMap(([name, colour]) => (['page', 'tiles'] as const).map((on) => ({ name, on, ratio: Math.round(contrast(colour, on === 'page' ? base : tile) * 10) / 10 })));
}

/** How well text reads on the Tile colour as chosen (the better of Text and Background), for Settings' warning. */
export const tileTextCheck = (look: Look) => {
	const [base, tile, , , text] = paletteOf(look);
	return Math.round(contrast(best(tile, text, base), tile) * 10) / 10;
};

/** The Accent colour on a background `on`: the one the look asks for (auto: Primary, else Secondary). Readability
 * gro helps: it, else the other, else `fallback` (the text there), else the nearest nudged, at 3:1; otherwise it
 * wherever it shows at all (ACCENT_CONTRAST), else `fallback`. */
function accentOn(look: Look, on: string, fallback: string, second = false, pair = 0): string {
	const [, , primary, secondary] = paletteOf(look, pair);
	// Mixed (owner, 2026-11-18): Primary first, Secondary for the second things in a module (accentOn(…, true)).
	const wanted = look.accent === 'secondary' || (second && look.accent === 'mixed') ? [secondary, primary] : [primary, secondary];
	if ((look.readability ?? 'help') === 'help') return readableOn(on, 3, wanted[0]!, wanted[1]!, fallback);
	return (look.accent === 'primary' || look.accent === 'secondary' ? wanted.slice(0, 1) : wanted).find((x) => contrast(x, on) >= ACCENT_CONTRAST) ?? fallback;
}

/** CSS variables (without the leading --) for a look. */
/** `dashboard`: whose background picture (each dashboard has its own; Home's when not given). */
export function lookVars(look: Look, dashboard = 'home'): Record<string, string> {
	const c = derive(paletteOf(look), look.readability ?? 'help');
	// Accent on the page and in windows (owner's call, 2026-09-28): what you are touching on the dashboard
	// (hover ring, drop outline, previews, keyboard focus) and what is chosen or on in a window.
	const accent = accentOn(look, c.base!, c.text!);
	const r = look.corners;
	const glow = `color-mix(in srgb, ${c.primary} 60%, transparent)`;
	// Cards in windows look like the dashboard's tiles (owner, 2026-11-05): a tile's colour, see-through, border and
	// text, and the fields on them worked out from that colour, as the window's are from the page's.
	const card = tileLook(look, { background: 'surface' });
	const cardFill = card.fill ?? c.tile!;
	const cardLayers = layers(cardFill);
	return {
		...c,
		card: card.solid < 1 ? `color-mix(in srgb, ${cardFill} ${Math.round(card.solid * 100)}%, transparent)` : cardFill,
		'card-solid': cardFill,
		'card-text': card.text,
		'card-muted': card.muted,
		'card-accent': card.accent,
		'card-on-accent': readable(card.accent, cardFill, card.text),
		'card-border': look.border > 0 ? `${look.border}px solid ${card.stroke}` : 'none',
		'card-section': cardLayers.section!,
		'card-well': cardLayers.well!,
		accent,
		// Every palette colour, for gro's colour picker's Palette row (ColourPicker.svelte).
		'palette-all': [...coloursOf(look), c.text!].join(' '),
		'on-accent': readable(accent, c.base!, c.text!),
		focus: accent,
		font: FONTS[look.font] ?? FONTS['JetBrains Mono']!,
		radius: `${r}px`,
		'radius-sm': `${Math.ceil(r / 2)}px`,
		'radius-lg': `${r + 4}px`,
		// Grid dots off: the dots take no colour.
		...(look.dots ? {} : { 'grid-mark': 'transparent' }),
		// A picture behind the dashboard, under a veil of the Base colour (Dim) so text stays readable.
		'page-picture': look.picture
			? `linear-gradient(color-mix(in srgb, ${c.base} ${look.pictureDim}%, transparent), color-mix(in srgb, ${c.base} ${look.pictureDim}%, transparent)), url("/api/background?v=${encodeURIComponent(look.picture)}${dashboard === 'home' ? '' : `&d=${encodeURIComponent(dashboard)}`}")`
			: 'none',
		// Depth: on the tiles (the shape layer) and on floating things (menus, folder, dragged tiles).
		'tile-shadow': { none: 'none', shadow: 'drop-shadow(0 6px 8px rgb(0 0 0 / .35))', glow: `drop-shadow(0 0 8px ${glow})` }[look.depth],
		// A module's header band: the tile brightened a little; at None the tile as it is (owner, 2026-11-05).
		band: look.readability === 'none' ? 'transparent' : 'color-mix(in srgb, #fff 9%, transparent)',
		'card-shadow': { none: 'none', shadow: '0 6px 8px rgb(0 0 0 / .35)', glow: `0 0 8px ${glow}` }[look.depth],
		float: {
			none: 'none',
			shadow: '0 24px 60px -20px rgb(0 0 0 / .8)',
			glow: `0 0 60px -12px ${glow}`
		}[look.depth],
		space: `${look.space}px`,
		'text-scale': String(look.text / 100),
		// Settings' Text size alone, for the grid, which grows it with its tiles (Grid.svelte).
		'text-user': String(look.text / 100),
		'status-dots': look.statusDots ? 'on' : 'off',
		// A bookmark's status dot: the one pair of colours that is not the palette's, since green and red say
		// "answers" and "does not" whatever the palette (the dot also says it in words, as a tooltip).
		'status-up': '#34c759',
		'status-down': '#ff3b30',
		'status-wait': '#ffb020', // waiting, pending: amber
		blur: `${look.blur}px`,
		'panel-alpha': look.blur ? '88%' : '100%'
	};
}

/** What one module's tile looks like, once its own settings and the dashboard's are put together. */
export type TileLook = {
	/** The tile's colour, or null for no tile at all (the module draws on the page itself). */
	fill: string | null;
	stroke: string;
	strokeWidth: number;
	radii: [number, number, number, number];
	/** Space to the neighbouring tiles, px (the dashboard's Gap). */
	gap: number;
	/** How solid the tile is, 0 to 1 (its own Solid, else the dashboard's). */
	solid: number;
	/** A grain drawn over the tile's colour by the shape layer: thick paper or a chalk board. */
	texture?: 'paper' | 'chalk';
	/** A group's border (Edit group): drawn under the tile and twice as wide, so only its outside shows and
	 * the group gets one line around it, none between members. */
	halo?: { colour: string; width: number };
	/** Text on this tile: the palette's Base or Text, whichever reads better (owner's call). */
	text: string;
	muted: string;
	accent: string;
	/** The second accent: Secondary under Mixed, else the same as `accent`. */
	accent2: string;
	/** False when neither Base nor Text really reads on the chosen colour: the menu warns about it. */
	readable: boolean;
	/** The palette's colours, for a module colour picked as Tile, Primary… (paint.ts). */
	roles: Record<string, string>;
	/** The border colour in use (also what the colour picker shows before a border is set). */
	edge: string;
	/** True when the tile is a dark colour: the dark version of a site's icon suits it. */
	dark: boolean;
	/** The colour behind the module's content: the tile, or the page when there is no tile. */
	on: string;
};

/** Text on one of the palette's colours (a filled button in the tile's accent): the palette's Base or Text,
 * whichever reads, as for the tiles. */
export const textOn = (colour: string, look: Look) => {
	const p = paletteOf(look);
	return readable(colour, p[0], p[4]);
};

/** A bookmark icon's colour on Auto (owner's call): white while it reads there (3:1, as for any graphic),
 * else almost black. */
export const iconColourOn = (on: string) => (contrast('#ffffff', on) >= 3 ? '#ffffff' : '#111111');

/** A module's own settings, as stored. Everything here may follow the dashboard. */
export type ModuleSettings = { background: string; radius?: number | 'circle'; solid?: number; texture?: 'paper' | 'chalk' };

/** Bigger than any tile: the shape layer never rounds more than half a tile, so this comes out as a
 * circle on a square tile and a pill on a longer one. */
export const CIRCLE_RADIUS = 999;

/** One module's tile: its own settings on top of the dashboard's look. */
/** `pair`: which of a three-pair palette's pairs the module's accents come from (`pairFor` in simple.ts). */
export function tileLook(look: Look, m: ModuleSettings, pair = 0): TileLook {
	// A Primary or Secondary tile is the dashboard's (the first pair); the module's pair colours its accents.
	const [base, , primary, secondary, text] = paletteOf(look);
	const level = look.readability ?? 'help';
	const c = derive(paletteOf(look), level);
	const roles = rolesOf(look);
	// A role's colour (Pair 2 or 3 on a one-pair palette: its Primary or Secondary), or an own colour.
	const fill = m.background === 'none' ? null : m.background.startsWith('#') ? m.background : (roles[m.background] ?? roles[m.background.replace(/[23]$/, '')] ?? c.tile!);
	// Text on the tile: the palette's darkest or brightest, whichever reads (or on the page when there is no tile).
	const on = fill ?? base;
	const raw = best(on, text, base);
	const onText = level === 'none' ? raw : readableOn(on, 4.5, raw, text, base, primary, secondary);
	const accent = accentOn(look, on, onText, false, pair);
	const edge = look.borderColour === 'auto' ? mix(on, onText, 0.18) : look.borderColour;
	const r = m.radius === 'circle' ? CIRCLE_RADIUS : m.radius;
	return {
		fill,
		// No border asked for: no line at all.
		stroke: look.border > 0 ? edge : 'transparent',
		strokeWidth: look.border > 0 ? look.border : 1,
		radii: r === undefined ? [look.corners, look.corners, look.corners, look.corners] : [r, r, r, r],
		gap: look.gap,
		solid: (m.solid ?? look.solid) / 100,
		...(m.texture && fill ? { texture: m.texture } : {}),
		text: onText,
		muted: level === 'none' ? onText : fade(onText, on),
		accent,
		accent2: look.accent === 'mixed' ? accentOn(look, on, onText, true, pair) : accent,
		readable: contrast(raw, on) >= 4.5,
		edge,
		dark: contrast('#ffffff', on) > contrast('#000000', on),
		on,
		roles
	};
}

/** Apply a look to the page (browser only). */
export function applyLook(look: Look, dashboard = 'home') {
	const root = document.documentElement;
	for (const [k, v] of Object.entries(lookVars(look, dashboard))) root.style.setProperty('--' + k, v);
	root.style.colorScheme = contrast('#000000', paletteOf(look)[0]) > contrast('#ffffff', paletteOf(look)[0]) ? 'light' : 'dark';
}
