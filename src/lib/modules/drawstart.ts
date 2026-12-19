// draw's start screen (owner, 2026-11-16, as Canva's and Procreate's): "What do you want to make?", shown when a draw
// has nothing in it yet and from New. Pure: whether anything is made, the drawings made so far (newest kept last
// in each mode, so they come first here), and what picking a mode does. Tested.
import type { Mode } from '#lib/modules/draw.js';
import { blankFree, readFree } from '#lib/modules/free.js';
import { blankPixel, readPixels } from '#lib/modules/pixel.js';
import { blank, readDrawings } from '#lib/modules/sketch.js';

type Values = Record<string, unknown>;
const drawn = {
	free: (v: Values) => readFree(v.free).map((d, i) => ({ i, empty: !d.strokes.length && !d.photo })),
	pixel: (v: Values) => readPixels(v.pixels).map((a, i) => ({ i, empty: !a.data.replace(/\./g, '') })),
	grid: (v: Values) => readDrawings(v.drawings).map((d, i) => ({ i, empty: !d.shapes.length }))
};

/** A new draw, nothing picked or made yet: the start screen opens first. */
export const nothingMade = (v: Values) => !v.mode && !['free', 'pixels', 'drawings', 'raster', 'poster'].some((k) => v[k]);

/** The drawings made so far, newest first: which mode and which one. */
export function madeLately(v: Values): { mode: 'free' | 'pixel' | 'grid'; at: number }[] {
	return (['free', 'pixel', 'grid'] as const).flatMap((mode) => (v[{ free: 'free', pixel: 'pixels', grid: 'drawings' }[mode]] ? drawn[mode](v).filter((d) => !d.empty).map((d) => ({ mode, at: d.i })).reverse() : []));
}

/** Picking a mode on the start screen: a blank drawing in it to start on (the last one, if still blank),
 * opened there. Print and Poster have one each: just opened. */
export function startNew(v: Values, mode: Mode): Values {
	if (mode === 'print' || mode === 'poster') return { mode };
	const [list, atKey, fresh] = mode === 'free' ? [readFree(v.free), 'freeAt', blankFree()] : mode === 'pixel' ? [readPixels(v.pixels), 'pixelAt', blankPixel()] : [readDrawings(v.drawings), 'at', blank()];
	const key = { free: 'free', pixel: 'pixels', grid: 'drawings' }[mode];
	const last = drawn[mode](v).at(-1);
	if (!v[key] || last?.empty) return { mode, [atKey]: String(list.length - 1) };
	return { mode, [key]: JSON.stringify([...list, fresh]), [atKey]: String(list.length) };
}
