// Own icons (owner, 2026-11-16): any drawing in draw (Sketch, Pixel or Shapes) saved as a bookmark icon, with Icon on.
// An icon keeps the drawing itself and the square framed round it, not a picture: gro's server draws it from that
// for the icon picker (Own), the same way draw does. Kept in the draw tile's values (`ownIcons`). Pure, tested.
import { freeSvg, type FreeDrawing } from '#lib/modules/free.js';
import { pixelSvg, type PixelArt } from '#lib/modules/pixel.js';
import { oneColour, shapesSvg, type Drawing } from '#lib/modules/sketch.js';

export type IconKind = 'free' | 'pixel' | 'grid';
/** `box`: the square framed, [x, y, side], in the drawing's own units. */
export type OwnIcon = { id: string; name: string; kind: IconKind; data: FreeDrawing | PixelArt | Drawing; box: [number, number, number] };

/** What a drawing's picture is made of, without its paper or photo, in its own units. */
export function inner(kind: IconKind, data: OwnIcon['data']): string {
	if (kind === 'free') return freeSvg({ ...(data as FreeDrawing), photo: undefined }, undefined, 'i', false);
	if (kind === 'pixel') return pixelSvg(data as PixelArt);
	return shapesSvg(data as Drawing);
}

/** The icon as an SVG file, `px` across: the drawing seen through its square. */
export function iconSvg(i: Pick<OwnIcon, 'kind' | 'data' | 'box'>, px = 256): string {
	const [x, y, s] = i.box;
	const crisp = i.kind === 'pixel' ? ' shape-rendering="crispEdges"' : '';
	const bg = background(i);
	// The background as on the canvas, inside the frame's rounded square (IconFrame.svelte's corners).
	const under = bg ? `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${Math.round(s * 18) / 100}" fill="${bg}"/>` : '';
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${s} ${s}" width="${px}" height="${px}"${crisp}>${under}${inner(i.kind, i.data)}</svg>`;
}

/** A Sketch icon's background (owner, 2026-11-17: it follows into the icon): its colour, or none when transparent.
 * Icons saved before keep none: only one saved since has `paper` written in. */
function background(i: Pick<OwnIcon, 'kind' | 'data'>): string | undefined {
	const p = i.kind === 'free' ? (i.data as FreeDrawing).paper : undefined;
	return p && p !== 'none' ? p : undefined;
}

/** Drawn in one colour only, so it can take the icon colour as Lucide's do. One with a background never is. */
export function mono(i: Pick<OwnIcon, 'kind' | 'data'>): boolean {
	if (background(i)) return false;
	if (i.kind === 'free') return new Set((i.data as FreeDrawing).strokes.filter((s) => s.brush !== 'eraser').map((s) => s.colour.toLowerCase())).size <= 1;
	if (i.kind === 'pixel') {
		const a = i.data as PixelArt;
		return new Set(a.data.replace(/\./g, '')).size <= 1;
	}
	return oneColour(i.data as Drawing);
}

/** The square round what is drawn (`content`: x, y, width, height), a little room on every side. */
export function frameAround([x, y, w, h]: [number, number, number, number], room = 0.08): [number, number, number] {
	const side = Math.max(w, h) * (1 + room * 2) || 1;
	const r = (n: number) => Math.round(n * 100) / 100;
	return [r(x + w / 2 - side / 2), r(y + h / 2 - side / 2), r(side)];
}

const KINDS: IconKind[] = ['free', 'pixel', 'grid'];
/** Stored icons, never throwing on bad data. */
export function readOwnIcons(raw: unknown): OwnIcon[] {
	try {
		const v = JSON.parse(String(raw || '[]'));
		return Array.isArray(v)
			? v.filter((i) => typeof i?.id === 'string' && /^[a-z0-9]{1,16}$/.test(i.id) && KINDS.includes(i.kind) && i.data && typeof i.data === 'object' && Array.isArray(i.box) && i.box.length === 3 && i.box.every(Number.isFinite) && i.box[2] > 0).map((i) => ({ id: i.id, name: String(i.name ?? ''), kind: i.kind, data: i.data, box: i.box }))
			: [];
	} catch {
		return [];
	}
}

export const newIconId = () => Math.random().toString(36).slice(2, 10);
