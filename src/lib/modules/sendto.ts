// Send to… (owner, 2026-10-30): what one creative tool made, added to another on the same dashboard; you stay in the
// tool you are in. A parcel is what is sent: a drawing (Free, Pixel, Grid), a picture
// (print's results, a motion frame, or anything as a PNG) or colours (palette). Each tool takes some of these as they
// are and the rest as a picture; colours only where colours go. Pure: what each takes, and the values it is left with.
import { readFree, WIDTH, type FreeDrawing } from '#lib/modules/free.js';
import { content, fitSize, full, keyAt, readMotion, type Kind as LayerKind, type Layer, type Motion, type Stop, type StopFrame } from '#lib/modules/motion.js';
import { MAX } from '#lib/modules/palettes.js';
import { readPixels, type PixelArt } from '#lib/modules/pixel.js';
import { newPicture, pageH, readPoster } from '#lib/modules/poster.js';
import { readDrawings, type Drawing } from '#lib/modules/sketch.js';
import { frameH, newFrame, readStories } from '#lib/modules/story.js';
import { readColours } from '#lib/modules/draw.js';

export type Parcel = { name: string } & (
	| { kind: 'free'; data: FreeDrawing }
	| { kind: 'pixel'; data: PixelArt }
	| { kind: 'grid'; data: Drawing }
	| { kind: 'picture' }
	| { kind: 'colours'; colours: string[] }
);
export type Picture = { src: string; w: number; h: number };

/** The tools that take things, by stored kind, and their names (`motion-frame`: the next frame of motion's top
 * stop-motion layer, owner 2026-11-01). board is one for every tile, kept by gro's server. (letter, weave and brand
 * were dropped by the owner, 2026-11-16.) */
export const TARGETS: [template: string, name: string][] = [['motion', 'motion'], ['motion-frame', 'motion, as a frame'], ['story', 'story'], ['sketch', 'draw'], ['sketch-print', 'draw, as a print'], ['sketch-poster', 'draw, on a poster'], ['board', 'board'], ['palettes', 'palette']];

/** How `target` takes a parcel: as it is, as a picture, or not at all. */
export function takes(target: string, kind: Parcel['kind']): 'as is' | 'picture' | null {
	if (kind === 'colours') return ['sketch', 'palettes', 'sketch-print'].includes(target) ? 'as is' : null;
	if (target === 'sketch-print') return null; // a print takes colours (its inks); pictures go on a poster
	if (target === 'motion') return kind === 'picture' ? 'picture' : 'as is';
	if (target === 'motion-frame') return kind === 'free' ? 'as is' : 'picture';
	if (target === 'story') return kind === 'free' ? 'as is' : 'picture';
	if (target === 'sketch') return kind === 'free' || kind === 'pixel' || kind === 'grid' ? 'as is' : 'picture';
	if (target === 'sketch-poster' || target === 'board') return 'picture';
	return null;
}

const json = (v: unknown) => JSON.stringify(v);
const guess = () => (t: string) => [...t].length * 120;
const id = () => Math.random().toString(36).slice(2, 10);

/** The values `target` (a module's, as they stand) is left with once the parcel is in: only the ones that change.
 * `picture` is the parcel as a picture, in gro's picture store, for a tool that takes it so. */
export function receive(target: string, values: Record<string, unknown>, p: Parcel, picture?: Picture): Record<string, string> {
	const asPicture = takes(target, p.kind) === 'picture';
	if (asPicture && !picture) return {};
	if (target === 'motion') {
		const start: Motion = { w: 1080, h: 1080, length: 3, fps: 24, ground: '', layers: [] };
		const m = readMotion(values.motion, start);
		const [kind, data]: [LayerKind, Record<string, unknown>] = p.kind === 'picture' ? ['photo', { ...picture! }] : [p.kind as LayerKind, (p as { data: Record<string, unknown> }).data];
		const layer: Layer = { id: id(), kind, name: p.name, data, keys: [] };
		const placed = keyAt(m, layer, 0, { size: fitSize(m, content(layer, full(m, layer, 0), 'fit', guess)) });
		const out: Record<string, unknown> = { ...m, layers: [...m.layers, placed] };
		if (!values.motion) delete out.ground; // a new one takes the dashboard's ground when it opens
		return { motion: json(out) };
	}
	if (target === 'motion-frame') {
		const m = readMotion(values.motion, { w: 1080, h: 1080, length: 3, fps: 24, ground: '', layers: [] });
		const at = m.layers.findLastIndex((l) => l.kind === 'stop');
		if (at < 0) return {};
		const s = m.layers[at]!.data as unknown as Stop;
		const first = s.frames[0] ?? { w: WIDTH, h: Math.round((WIDTH * m.h) / m.w) };
		const frame: StopFrame = p.kind === 'free' ? p.data : { w: first.w, h: first.h, photo: picture!.src, strokes: [] };
		const layers = m.layers.map((l, i) => (i === at ? { ...l, data: { ...s, frames: [...s.frames, frame] } } : l));
		return { motion: json({ ...m, layers }) };
	}
	if (target === 'story') {
		const stories = readStories(values.stories, values.story);
		const at = Math.min(stories.length - 1, Math.max(0, Number(values.storyAt) || 0));
		const s = stories[at]!;
		const frame = newFrame(s.aspect);
		frame.drawing = p.kind === 'free' ? p.data : { w: WIDTH, h: frameH(s.aspect), photo: picture!.src, strokes: [] };
		// A story's first frame, still empty, is taken by what comes.
		const empty = s.frames.length === 1 && !s.frames[0]!.drawing.strokes.length && !s.frames[0]!.drawing.photo && !s.frames[0]!.notes;
		stories[at] = { ...s, frames: empty ? [frame] : [...s.frames, frame] };
		return { stories: json(stories), storyAt: String(at) };
	}
	if (target === 'sketch') {
		if (p.kind === 'colours') {
			const now = readColours(values.colours);
			return { colours: json([...new Set([...p.colours.map((c) => c.toUpperCase()), ...now])].slice(0, 16)) };
		}
		// Into its own mode's drawings (the blank one draw starts with taken over), opened there next time.
		const into = <T>(list: T[], blank: (d: T) => boolean, add: T) => (list.length === 1 && blank(list[0]!) ? [add] : [...list, add]);
		if (p.kind === 'pixel') {
			const list = into(values.pixels ? readPixels(values.pixels) : [], (a) => !a.data.replace(/\./g, ''), p.data);
			return { pixels: json(list), pixelAt: String(list.length - 1), mode: 'pixel' };
		}
		if (p.kind === 'grid') {
			const list = into(values.drawings ? readDrawings(values.drawings) : [], (d) => !d.shapes.length, p.data);
			return { drawings: json(list), at: String(list.length - 1), mode: 'grid' };
		}
		const add: FreeDrawing = p.kind === 'free' ? p.data : { w: WIDTH, h: Math.round((WIDTH * picture!.h) / picture!.w), photo: picture!.src, strokes: [] };
		const list = into(values.free ? readFree(values.free) : [], (d) => !d.strokes.length && !d.photo, add);
		return { free: json(list), freeAt: String(list.length - 1), mode: 'free' };
	}
	if (target === 'sketch-print' && p.kind === 'colours') {
		// Print's inks, first to last, its paper kept; opened on Print next time. A fresh one keeps the rest from its start.
		let r: Record<string, unknown> = {};
		try {
			const v = JSON.parse(String(values.raster ?? ''));
			if (v && typeof v === 'object') r = v;
		} catch {}
		return { raster: json({ ...r, inks: p.colours.slice(0, 3) }), mode: 'print' };
	}
	if (target === 'sketch-poster') {
		const poster = readPoster(values.poster, { size: 'a4', background: '', items: [] });
		const out: Record<string, unknown> = { ...poster, items: [...poster.items, newPicture(picture!.src, pageH(poster.size, poster.landscape), picture!.w / picture!.h)] };
		if (!poster.background) delete out.background; // a new page takes the dashboard's paper when it opens
		return { poster: json(out), mode: 'poster' };
	}
	if (p.kind === 'colours' && target === 'palettes') return { colours: json(p.colours.slice(0, MAX)), locked: '[]' };
	return {};
}
