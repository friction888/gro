import { describe, expect, it } from 'vitest';
import { readableOn, accentChecks, ACCENT_CONTRAST, ACCENT_WARN, contrast, DEFAULT_LOOK as GRO_LOOK, derive, iconColourOn, lookVars, namedRoles, panelOf, PALETTES as BUILT_IN, pairsOf, paletteOf, rolesOf, SHADE_STEP, tileLook, toOnePair, toPairs, type Palette } from './theme';
import { pairFor } from './modules/simple';

// The rules below were written on Nocturne with one accent; gro's own look (three pairs, Mixed) has its own tests.
const DEFAULT_LOOK = { ...GRO_LOOK, palette: 'Nocturne', accent: 'auto' as const };
const PALETTES: Record<string, Palette> = Object.fromEntries(Object.keys(BUILT_IN).map((name) => [name, paletteOf({ ...GRO_LOOK, palette: name })]));
import { rectangles } from './shapes';

describe('derive', () => {
	it('a risky action\'s words read even at None (gro light: yellow on lavender)', () => {
		const pal: Palette = ['#e5e2ff', '#fff4f4', '#fbdd1b', '#ecb000', '#1d1b2e'];
		expect(derive(pal, 'none')['danger-text']).toBe('#1d1b2e');
		expect(derive(['#0f1729', '#1a1e40', '#ffe431', '#ff33bb', '#eeeeee'], 'none')['danger-text']).toBe('#ffe431');
	});
	for (const [name, pal] of Object.entries(PALETTES)) {
		it(`${name}: every text colour is readable (4.5:1)`, () => {
			const d = derive(pal);
			expect(contrast(d['tile-text']!, d.tile!)).toBeGreaterThanOrEqual(4.5);
			expect(contrast(d['tile-muted']!, d.tile!)).toBeGreaterThanOrEqual(4.5);
			expect(contrast(d.text!, d.base!)).toBeGreaterThanOrEqual(4.5);
			expect(contrast(d['page-muted']!, d.base!)).toBeGreaterThanOrEqual(4.5);
			expect(contrast(d['on-primary']!, d.primary!)).toBeGreaterThanOrEqual(4.5);
			expect(contrast(d['on-secondary']!, d.secondary!)).toBeGreaterThanOrEqual(4.5);
			expect(contrast(d.text!, d.panel!)).toBeGreaterThanOrEqual(4.5);
		});
	}

	it('lime tiles get dark text (Lily Pad)', () => {
		const d = derive(PALETTES['Lily Pad']!);
		expect(d['tile-text']).toBe(d.base);
	});

	it('the Tile colour is never nudged; the words on it are made to read instead, unless Readability is None (Mustard Flamingo)', () => {
		const pal = PALETTES['Mustard Flamingo']!;
		const d = derive(pal);
		expect(d.tile).toBe(d.surface);
		expect(contrast(d['tile-text']!, d.tile!)).toBeGreaterThanOrEqual(4.5);
		expect(derive(pal, 'words')['tile-text']).toBe(d['tile-text']);
		const none = derive(pal, 'none');
		expect(none.tile).toBe(pal[1]);
		expect([pal[0], pal[4]]).toContain(none['tile-text']);
		expect(contrast(none['tile-text']!, none.tile!)).toBeLessThan(4.5);
		// Nothing mixed at None: faded text is the text colour itself (owner, 2026-11-05).
		expect(none['tile-muted']).toBe(none['tile-text']);
		expect(derive(pal, 'none')['page-muted']).toBe(pal[4]);
		expect(tileLook({ ...DEFAULT_LOOK, palette: 'Mustard Flamingo', readability: 'none' }, { background: 'surface' }).muted).toBe(none['tile-text']);
	});

	it('readableOn: the colour asked for, else another of the palette, else the nearest nudged; never the background', () => {
		expect(readableOn('#000000', 4.5, '#ffffff', '#ff0000')).toBe('#ffffff');
		expect(readableOn('#000000', 4.5, '#111111', '#ffff00')).toBe('#ffff00');
		const nudged = readableOn('#777777', 4.5, '#888888', '#666666');
		expect(contrast(nudged, '#777777')).toBeGreaterThanOrEqual(4.5);
	});

	it('tiles never get an automatic edge, even when they hardly stand out (owner\'s call)', () => {
		expect(derive(PALETTES.Matador!)['tile-edge']).toBe('transparent');
		expect(tileLook({ ...DEFAULT_LOOK, palette: 'Matador' }, { background: 'surface' }).stroke).toBe('transparent');
	});

	it('works for a made-up palette, even a light one', () => {
		const light: Palette = ['#f7f3ea', '#ffffff', '#3355ff', '#ffcc00', '#222222'];
		const d = derive(light);
		expect(contrast(d['tile-text']!, d.tile!)).toBeGreaterThanOrEqual(4.5);
		expect(contrast(d['on-secondary']!, d.secondary!)).toBeGreaterThanOrEqual(4.5);
	});
});

describe('lookVars', () => {
	it('an unknown palette falls back to Nocturne; own colours win', () => {
		expect(paletteOf({ ...DEFAULT_LOOK, palette: 'Gone' })).toEqual(PALETTES.gro);
		const own = ['#000000', '#111111', '#ff0000', '#00ff00', '#ffffff'];
		expect(paletteOf({ ...DEFAULT_LOOK, custom: own })).toEqual(own);
	});
	it('corners, depth, blur, dots and a picture become variables', () => {
		const v = lookVars({ ...DEFAULT_LOOK, corners: 18, depth: 'none', blur: 0, dots: false, picture: '42' });
		expect(v.radius).toBe('18px');
		expect(v['grid-mark']).toBe('transparent');
		expect(v['page-picture']).toContain('url("/api/background?v=42")');
		expect(lookVars(DEFAULT_LOOK)['page-picture']).toBe('none');
		expect(v['tile-shadow']).toBe('none');
		expect(v.blur).toBe('0px');
	});
});

describe('tileLook (a module on top of the dashboard)', () => {
	const look = { ...DEFAULT_LOOK };
	it('follows the dashboard by default', () => {
		const t = tileLook(look, { background: 'surface' });
		expect(t.fill).toBe(derive(PALETTES.Nocturne!).tile);
		expect(t.radii).toEqual([12, 12, 12, 12]);
		expect(t.strokeWidth).toBe(1);
		expect(t.readable).toBe(true);
	});
	it('takes the palette colours, with whichever of Base and Text reads better on them (made to read, unless None)', () => {
		const [base, , primary, secondary, text] = PALETTES.Nocturne!;
		for (const [bg, colour] of [['primary', primary], ['secondary', secondary]] as const) {
			const better = contrast(base, colour) >= contrast(text, colour) ? base : text;
			expect(tileLook({ ...look, readability: 'none' }, { background: bg }).text).toBe(better);
			const t = tileLook(look, { background: bg });
			expect(contrast(t.text, colour)).toBeGreaterThanOrEqual(4.5);
			expect(t.readable).toBe(contrast(better, colour) >= 4.5);
		}
		// Nocturne's periwinkle Secondary reaches only 4.3 with either: the menu warns instead of changing the colour.
		expect(tileLook(look, { background: 'secondary' }).readable).toBe(false);
	});
	it('no tile: the module draws on the page, with the page colours', () => {
		const t = tileLook(look, { background: 'none' });
		expect(t.fill).toBeNull();
		expect(contrast(t.text, PALETTES.Nocturne![0])).toBeGreaterThanOrEqual(4.5);
	});
	it('own colour: text is the palette’s darkest or brightest, and says when neither reads', () => {
		const light = tileLook(look, { background: '#fefefe' });
		expect(light.text).toBe(PALETTES.Nocturne![0]); // the dark Base on a light tile
		expect(light.readable).toBe(true);
		const awkward = tileLook(look, { background: '#7a7a72' });
		expect(awkward.readable).toBe(false); // mid grey: neither reads well; the menu warns
	});
	it("the dashboard's border, and a radius of the module's own over the dashboard's corners", () => {
		const t = tileLook({ ...look, corners: 18, border: 4, borderColour: '#ff0000' }, { background: 'surface', radius: 20 });
		expect([t.strokeWidth, t.stroke]).toEqual([4, '#ff0000']);
		expect(t.radii).toEqual([20, 20, 20, 20]);
	});
	it('a circle comes out as half the tile, whatever size the tile is', () => {
		const t = tileLook(look, { background: 'surface', radius: 'circle' });
		// The grid divides the radius by the pixels in a half-cell, as the shape layer wants it.
		for (const [unit, w, h] of [[26, 4, 4], [26, 12, 6], [60, 8, 8]] as const) {
			const radii = t.radii.map((r) => r / unit) as [number, number, number, number];
			const [s] = rectangles([{ moduleId: 'a', x: 0, y: 0, w, h }], [], { inset: 0, radii });
			expect(s!.d).toContain(`A${Math.min(w, h) / 2} ${Math.min(w, h) / 2}`); // half the shorter side
		}
	});
});

describe('accent on the page', () => {
	it('follows the Accent setting, and falls back to the text colour when it would not stand out', () => {
		const [base, , primary, secondary, text] = PALETTES.Nocturne!;
		expect(lookVars({ ...DEFAULT_LOOK, accent: 'primary' }).accent).toBe(primary);
		expect(lookVars({ ...DEFAULT_LOOK, accent: 'secondary' }).accent).toBe(secondary);
		expect(lookVars({ ...DEFAULT_LOOK }).focus).toBe(lookVars({ ...DEFAULT_LOOK }).accent);
		// The chosen colour wherever it can be seen at all; only a colour on itself is swapped (owner, 2026-11-05).
		const dim = lookVars({ ...DEFAULT_LOOK, custom: [base, base, base, base, text], accent: 'primary' });
		expect(dim.accent).toBe(text);
	});
	it('Mixed: Primary first and Secondary second on a tile; one colour otherwise (2026-11-18)', () => {
		const [, , primary, secondary] = PALETTES.Stormy!;
		const mixed = tileLook({ ...DEFAULT_LOOK, palette: 'Stormy', accent: 'mixed' }, { background: 'surface' });
		expect([mixed.accent, mixed.accent2]).toEqual([primary, secondary]);
		const auto = tileLook({ ...DEFAULT_LOOK, palette: 'Stormy' }, { background: 'surface' });
		expect(auto.accent2).toBe(auto.accent);
	});
});

describe('window shades on a light page', () => {
	it('stay gentle, so faded text reads on cards and wells (an own light palette)', () => {
		const c = derive(['#f2eee6', '#ffffff', '#c8471e', '#2b5fa8', '#1f1d1a']);
		expect(contrast(c.section!, c.panel!)).toBeGreaterThanOrEqual(SHADE_STEP); // cards still stand apart
		expect(contrast(c.well!, '#ffffff')).toBeLessThan(contrast(c.section!, '#ffffff') * 1.4); // a step, not a leap
		for (const on of [c.panel!, c.section!, c.well!]) expect(contrast(c['page-muted']!, on)).toBeGreaterThanOrEqual(3);
		for (const on of [c.panel!, c.section!, c.well!]) expect(contrast(c.text!, on)).toBeGreaterThanOrEqual(7);
	});
});

describe('section cards', () => {
	it('stand apart from the window in every palette: darker, or lighter when the window is too dark for darker to show', () => {
		for (const p of Object.values(PALETTES)) {
			const c = derive(p);
			expect(contrast(c.section!, c.panel!)).toBeGreaterThanOrEqual(SHADE_STEP);
		}
		const nocturne = derive(PALETTES.Nocturne!);
		expect(contrast(nocturne.section!, '#000000')).toBeLessThan(contrast(nocturne.panel!, '#000000')); // darker
		const matador = derive(PALETTES.Matador!);
		expect(contrast(matador.section!, '#000000')).toBeGreaterThan(contrast(matador.panel!, '#000000')); // lighter
	});
});

describe('bookmark icon colour on Auto', () => {
	it('is white while white reads on the tile, else almost black', () => {
		expect(iconColourOn('#111111')).toBe('#ffffff');
		expect(iconColourOn('#2a5f56')).toBe('#ffffff');
		expect(iconColourOn('#ffcc00')).toBe('#111111');
		expect(iconColourOn('#fefefe')).toBe('#111111');
	});
});

describe('accent checks for Settings (2026-11-05)', () => {
	it('each accent against the page and the tiles, to a tenth; a low one still used if it shows at all', () => {
		const look = { ...DEFAULT_LOOK, custom: ['#1d2b26', '#20302a', '#7a1f1f', '#9be37a', '#f2efe9'], accent: 'auto' as const };
		const checks = accentChecks(look);
		expect(checks.map((c) => `${c.name} ${c.on}`)).toEqual(['Primary page', 'Primary tiles', 'Secondary page', 'Secondary tiles']);
		const red = checks[0]!.ratio;
		expect(red).toBeLessThan(ACCENT_WARN);
		expect(red).toBeGreaterThan(ACCENT_CONTRAST);
		expect(lookVars({ ...look, readability: 'words' }).accent).toBe('#7a1f1f');
		expect(lookVars({ ...look, readability: 'none' }).accent).toBe('#7a1f1f');
		// gro helps: another of the palette's colours that reads stands in.
		expect(lookVars(look).accent).toBe('#9be37a');
	});
});

describe("gro's own palette: three pairs (2026-11-18)", () => {
	it('is the default; the text is worked out; each pair can be the Primary and Secondary', () => {
		expect(GRO_LOOK.palette).toBe('gro');
		expect(pairsOf(GRO_LOOK)).toEqual([['#ffe431', '#ffbe00'], ['#ff33bb', '#ae16e0'], ['#05fe9f', '#28cf49']]);
		expect(paletteOf(GRO_LOOK, 1)).toEqual(['#0f1729', '#1a1e40', '#ff33bb', '#ae16e0', '#eef0f4']);
		const t = tileLook(GRO_LOOK, { background: 'surface' }, 2);
		expect([t.accent, t.accent2]).toEqual(['#05fe9f', '#28cf49']);
	});
	it('turns into one pair and back, the first pair kept', () => {
		const eight = BUILT_IN.gro!;
		const five = toOnePair(eight);
		expect(five).toEqual(['#0f1729', '#1a1e40', '#ffe431', '#ffbe00', '#eef0f4']);
		expect(toPairs(five).slice(0, 4)).toEqual(eight.slice(0, 4));
		expect(toPairs(five)).toHaveLength(8);
	});
	it('a module takes a pair by its kind, in turns, or its own', () => {
		const m = (template: string, pair?: number) => ({ type: 'module', look: { pair }, config: { simple: { template } } });
		expect([pairFor(m('clock'), 0, 'kind', 3), pairFor(m('note'), 0, 'kind', 3), pairFor(m('system'), 0, 'kind', 3)]).toEqual([0, 1, 2]);
		expect(pairFor({ type: 'folder', look: {} }, 0, 'kind', 3)).toBe(1);
		expect([0, 1, 2, 3].map((i) => pairFor(m('clock'), i, 'turns', 3))).toEqual([0, 1, 2, 0]);
		expect(pairFor(m('clock', 3), 0, 'kind', 3)).toBe(2);
		expect(pairFor(m('system'), 0, 'kind', 1)).toBe(0); // one pair: always it
	});
});

describe('every palette colour can be picked (2026-11-18)', () => {
	it('one pair: five; three pairs: pairs 2 and 3 too; a pair the palette lacks falls back to the first', async () => {
		const { paintBase } = await import('./modules/paint');
		expect(Object.keys(rolesOf({ ...GRO_LOOK, palette: 'Nocturne' })).sort()).toEqual(['base', 'primary', 'secondary', 'surface', 'text', 'tile']);
		const gro = rolesOf(GRO_LOOK);
		expect([gro.primary2, gro.secondary3]).toEqual(['#ff33bb', '#28cf49']);
		expect(tileLook(GRO_LOOK, { background: 'secondary2' }).fill).toBe('#ae16e0');
		expect(paintBase('primary3', '', rolesOf({ ...GRO_LOOK, palette: 'Nocturne' }))).toBe(PALETTES.Nocturne![2]);
	});
});

describe('panelOf', () => {
	it('lifts a dark page toward its Tile colour when that is close (keeps the hue), else toward white', () => {
		expect(panelOf('#0f1729', '#1a1e40')).toBe('#171c39'); // gro: purple-navy like the tiles, not grey-blue
		expect(panelOf('#2b2a2a', '#826a59')).toBe('#363535'); // Brandy: the tile is far lighter, a plain step
		expect(contrast(panelOf('#f6f8f8'), '#f6f8f8')).toBeGreaterThan(1); // a light page steps darker
	});
});

describe('namedRoles', () => {
	it("names the pairs' colours by their look, Tile, Background and Text as they are", () => {
		const roles = rolesOf(GRO_LOOK);
		expect(namedRoles(roles).map(([, l]) => l)).toEqual(['Tile', 'Yellow', 'Amber', 'Pink', 'Purple', 'Turquoise', 'Green', 'Background', 'Text']);
		expect(namedRoles({ tile: '#111111', primary: '#ff0000', secondary: '#ee1111' }).map(([, l]) => l)).toEqual(['Tile', 'Red 1', 'Red 2']); // alike: numbered
	});
});
