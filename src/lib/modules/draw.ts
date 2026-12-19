// draw's shared parts (owner, 2026-10-29; one draw with print, 2026-11-16): its modes, in two groups in the mode
// menu by its name, each with a line saying what it is, and the 16 colours every drawing mode offers, PICO-8's
// (owner: "I grew up with this", Deluxe Paint's 16 on the Amiga). Fixed colours, an exception to the palette rule
// like print's riso inks. Icon was a mode until 2026-11-16 (now a switch in every drawing mode), Photo a tab of print.

export type Mode = 'free' | 'pixel' | 'grid' | 'print' | 'poster';
export const MODES: [mode: Mode, label: string, about: string, group: 'Draw' | 'Print'][] = [
	['free', 'Sketch', 'By hand, any brush, pen pressure', 'Draw'],
	['pixel', 'Pixel', 'Square pixels, 16 colours', 'Draw'],
	['grid', 'Shapes', 'Dot to dot, clean lines', 'Draw'],
	['print', 'Print', 'A photo as halftone, dither, riso', 'Print'],
	['poster', 'Poster', 'A page of text and pictures', 'Print']
];
/** The mode a draw opens in: the one last used; Icon's drawings are Shapes now; a print from before the merge
 * opens on its tab (Photo's on Print); a draw from before modes where its work is. */
export function modeOf(v: Record<string, unknown>): Mode {
	if (MODES.some(([m]) => m === v.mode)) return v.mode as Mode;
	if (v.mode === 'icon') return 'grid';
	return v.icons || v.drawings ? 'grid' : 'free';
}

/** The start screen's icons' colours: gro's own palette's six accents (owner, 2026-11-18; a glossy app logo's rainbow
 * before), round the colour wheel: turquoise, green, yellow, mustard, pink, purple. */
export const RAINBOW = ['#05fe9f', '#28cf49', '#ffe431', '#ffbe00', '#ff33bb', '#ae16e0'];
export const PICO8 = ['#000000', '#1D2B53', '#7E2553', '#008751', '#AB5236', '#5F574F', '#C2C3C7', '#FFF1E8', '#FF004D', '#FFA300', '#FFEC27', '#00E436', '#29ADFF', '#83769C', '#FF77A8', '#FFCCAA'];

/** A draw's 16 colours as kept (owner, 2026-10-29: a double click changes one), else PICO-8's. */
export function readColours(raw: unknown): string[] {
	try {
		const v = JSON.parse(String(raw ?? ''));
		if (Array.isArray(v) && v.length === 16 && v.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))) return v.map((c: string) => c.toUpperCase());
	} catch {}
	return [...PICO8];
}

/** Snowflake (owner, 2026-10-29): how many parts round the middle, each a copy turned and mirrored, as in a
 * kaleidoscope; 0 is off. */
export const PARTS = [0, 2, 3, 4, 6, 8];
export type Matrix = [a: number, b: number, c: number, d: number, e: number, f: number];
/** The copies' places as matrices round (cx, cy), the drawing itself first: each part turned, and turned mirrored. */
export function kaleidoscope(parts: number, cx: number, cy: number): Matrix[] {
	if (!parts) return [[1, 0, 0, 1, 0, 0]];
	const out: Matrix[] = [];
	const r = (x: number) => Math.round(x * 1e6) / 1e6;
	for (let k = 0; k < parts; k++) {
		const t = (2 * Math.PI * k) / parts;
		const [cos, sin] = [Math.cos(t), Math.sin(t)];
		// Turned round the middle: p' = R(p - c) + c; mirrored first across the upright line through the middle.
		for (const flip of [1, -1]) {
			const [a, b, c, d] = [cos * flip, sin * flip, -sin, cos];
			out.push([a, b, c, d, cx - a * cx - c * cy, cy - b * cx - d * cy].map(r) as Matrix);
		}
	}
	return out;
}
/** A matrix as SVG's transform, '' for none. */
export const svgMatrix = (m: Matrix) => (m.join() === '1,0,0,1,0,0' ? '' : `matrix(${m.join(' ')})`);
