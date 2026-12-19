// draw's Free mode (owner, 2026-10-29): drawing by hand with no grid, as in Paint, on paper or over a photo.
// Brushes, each its own (owner: "I don't see the difference"): Pen (smooth, as thick as the pen is pressed, with a
// tablet or stylus), Pencil (thin and grainy, as graphite on paper), Marker (a flat chisel tip, broad one way and
// thin the other, its ink darkening what is under it as a real marker does) and Eraser (takes out what was drawn
// before it, never the photo or the paper). A stroke is kept as its
// points, so it can be drawn as SVG at any size. Pure: what is drawn, as SVG, is worked out here.

import { kaleidoscope, PARTS, svgMatrix } from '#lib/modules/draw.js';
/** `fill`: an area filled (its outline in `points`, owner 2026-11-16); `text`: words at its one point, `size` tall. */
export type Brush = 'pen' | 'marker' | 'pencil' | 'eraser' | 'fill' | 'text';
/** A point: where, and how hard the pen pressed (0–1; 1 for a mouse or a finger). */
export type FreePoint = [x: number, y: number, p: number];
/** `group`: strokes with the same one move together (owner, 2026-11-17: Move's Group). */
export type FreeStroke = { brush: Brush; colour: string; size: number; points: FreePoint[]; text?: string; group?: string };
/** A drawing `w` units wide and `h` tall; `photo`: a picture under it (an address in gro's picture store). */
/** `parts`: Snowflake (draw.ts), the strokes copied turned and mirrored round the middle. `paper`: its colour
 * (owner, 2026-11-17), PAPER when not set, 'none' for transparent (the background, in the window). */
export type FreeDrawing = { w: number; h: number; photo?: string; strokes: FreeStroke[]; parts?: number; paper?: string };

/** Drawings are this many units wide; a photo sets how tall. */
export const WIDTH = 1600;
export const blankFree = (h = 1000): FreeDrawing => ({ w: WIDTH, h, strokes: [] });

/** A stroke's colour as written into the SVG: a hex colour, or Paint's theme colours (`currentColor`, `var(--primary)`),
 * never anything else, so a shared file cannot carry markup in it (security review #3). */
const COLOUR = /^(#[0-9a-f]{3,8}|currentColor|var\(--[a-z-]+\))$/i;

/** Stored drawings, never throwing on bad data; at least one. A stroke with anything but a colour as its colour is left out. */
export function readFree(raw: unknown): FreeDrawing[] {
	try {
		const v = JSON.parse(String(raw || '[]'));
		const ok = Array.isArray(v) ? v.filter((d) => d?.w > 0 && d?.h > 0 && Array.isArray(d?.strokes)) : [];
		return ok.length ? ok.map((d) => ({ w: d.w, h: d.h, ...(typeof d.photo === 'string' ? { photo: d.photo } : {}), ...(PARTS.includes(d.parts) && d.parts ? { parts: d.parts } : {}), ...(/^#[0-9a-f]{6}$/i.test(d.paper) || d.paper === 'none' ? { paper: d.paper } : {}), strokes: d.strokes.filter((s: FreeStroke) => Array.isArray(s?.points) && s.points.length && COLOUR.test(s.colour)).map((s: FreeStroke) => (s.size === undefined ? s : { ...s, size: Number(s.size) || 1 })) })) : [blankFree()];
	} catch {
		return [blankFree()];
	}
}

/** A point added to a stroke being drawn, unless it is too close to the last one to matter. Whole units. */
export function addPoint(points: FreePoint[], [x, y, p]: FreePoint): FreePoint[] {
	const q: FreePoint = [Math.round(x), Math.round(y), Math.round(p * 100) / 100];
	const last = points.at(-1);
	return last && Math.hypot(q[0] - last[0], q[1] - last[1]) < 2 ? points : [...points, q];
}

/** How thick a stroke is at a point: Pen and Pencil follow the pressure; Marker's chisel tip is broad across a
 * stroke going one way and thin going the other (`dir`: the stroke's way there, radians). */
function width(s: FreeStroke, p: number, dir: number): number {
	if (s.brush === 'pen') return s.size * (0.3 + 0.7 * p);
	if (s.brush === 'marker') return s.size * 2.5 * (0.25 + 0.75 * Math.abs(Math.sin(dir - Math.PI / 4)));
	if (s.brush === 'pencil') return Math.max(1, s.size * (0.4 + 0.3 * p));
	return s.size * 3; // the eraser, broad
}
const n1 = (x: number) => Math.round(x * 10) / 10;

/** A stroke as one filled outline (its sides as smooth curves, round at both ends), so a see-through brush never
 * darkens where it crosses itself. A single point is a dot. */
export function outline(s: FreeStroke): string {
	const pts = s.points;
	const r = pts.map(([x, y, p], i) => {
		const [ax, ay] = pts[Math.max(0, i - 1)]!;
		const [bx, by] = pts[Math.min(pts.length - 1, i + 1)]!;
		return width(s, p, Math.atan2(by - ay, bx - ax) || Math.atan2(y - ay, x - ax)) / 2;
	});
	if (pts.length === 1) {
		const [[x, y]] = pts as [FreePoint];
		return `M${n1(x - r[0]!)} ${n1(y)}a${n1(r[0]!)} ${n1(r[0]!)} 0 1 0 ${n1(2 * r[0]!)} 0a${n1(r[0]!)} ${n1(r[0]!)} 0 1 0 ${n1(-2 * r[0]!)} 0z`;
	}
	const side = (sign: number) =>
		pts.map(([x, y], i) => {
			const [ax, ay] = pts[Math.max(0, i - 1)]!;
			const [bx, by] = pts[Math.min(pts.length - 1, i + 1)]!;
			const len = Math.hypot(bx - ax, by - ay) || 1;
			return [x - (sign * (by - ay) * r[i]!) / len, y + (sign * (bx - ax) * r[i]!) / len] as [number, number];
		});
	// Through the middles between points, each point a bend: smooth, as a hand draws.
	const smooth = (q: [number, number][]) => q.slice(1).map((p, i) => (i === q.length - 2 ? `L${n1(p[0])} ${n1(p[1])}` : `Q${n1(p[0])} ${n1(p[1])} ${n1((p[0] + q[i + 2]![0]) / 2)} ${n1((p[1] + q[i + 2]![1]) / 2)}`)).join('');
	const [left, right] = [side(1), side(-1).reverse()];
	const [re, rs] = [r.at(-1)!, r[0]!];
	return `M${n1(left[0]![0])} ${n1(left[0]![1])}${smooth(left)}A${n1(re)} ${n1(re)} 0 0 0 ${n1(right[0]![0])} ${n1(right[0]![1])}${smooth(right)}A${n1(rs)} ${n1(rs)} 0 0 0 ${n1(left[0]![0])} ${n1(left[0]![1])}Z`;
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---- Sketch's tools besides the brushes (owner, 2026-11-16: Move, Shapes, Text, Fill, Pick, as in design programs) ----
export type ShapeKind = 'rect' | 'ellipse' | 'line';
/** A shape dragged from `a` to `b`, as a brush stroke's points: a rectangle's corners, an ellipse round, a line. */
export function shapePoints(kind: ShapeKind, [ax, ay]: [number, number], [bx, by]: [number, number]): FreePoint[] {
	if (kind === 'line') return [[Math.round(ax), Math.round(ay), 1], [Math.round(bx), Math.round(by), 1]];
	if (kind === 'rect') {
		// Many points along each side: a brush smooths between points, so four corners alone would come out round.
		const corners: [number, number][] = [[ax, ay], [bx, ay], [bx, by], [ax, by], [ax, ay]];
		const out: FreePoint[] = [];
		for (let k = 0; k < 4; k++)
			for (let t = 0; t < 24; t++) {
				const [[x0, y0], [x1, y1]] = [corners[k]!, corners[k + 1]!];
				out.push([Math.round(x0 + ((x1 - x0) * t) / 24), Math.round(y0 + ((y1 - y0) * t) / 24), 1]);
			}
		return [...out, [Math.round(ax), Math.round(ay), 1]];
	}
	const [cx, cy, rx, ry] = [(ax + bx) / 2, (ay + by) / 2, Math.abs(bx - ax) / 2, Math.abs(by - ay) / 2];
	return Array.from({ length: 49 }, (_, i) => [Math.round(cx + rx * Math.cos((i / 48) * Math.PI * 2)), Math.round(cy + ry * Math.sin((i / 48) * Math.PI * 2)), 1] as FreePoint);
}
const dist = (p: [number, number], a: FreePoint, b: FreePoint) => {
	const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
	const t = dx || dy ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))) : 0;
	return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
};
const inside = ([x, y]: [number, number], pts: FreePoint[]) => {
	let yes = false;
	for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
		const [xi, yi] = pts[i]!, [xj, yj] = pts[j]!;
		if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) yes = !yes;
	}
	return yes;
};
/** The topmost stroke under `p` (what Move picks up and Pick takes the colour of): near its line, inside a fill,
 * or on a text's words. Erasers are never picked. -1 for none. */
export function hitStroke(strokes: FreeStroke[], p: [number, number], room = 12): number {
	for (let i = strokes.length - 1; i >= 0; i--) {
		const s = strokes[i]!;
		if (s.brush === 'eraser') continue;
		if (s.brush === 'fill' && inside(p, s.points)) return i;
		if (s.brush === 'text') {
			const [x, y] = s.points[0]!;
			if (p[0] >= x && p[0] <= x + (s.text ?? '').length * s.size * 0.6 && p[1] <= y && p[1] >= y - s.size) return i;
			continue;
		}
		const reach = room + s.size;
		if (s.points.length === 1 ? Math.hypot(p[0] - s.points[0]![0], p[1] - s.points[0]![1]) <= reach : s.points.some((a, k) => k > 0 && dist(p, s.points[k - 1]!, a) <= reach)) return i;
	}
	return -1;
}
/** A stroke moved by `dx`, `dy`. */
export const moveStroke = (s: FreeStroke, dx: number, dy: number): FreeStroke => ({ ...s, points: s.points.map(([x, y, p]) => [Math.round(x + dx), Math.round(y + dy), p]) });
/** Where a stroke reaches, [left, top, right, bottom], its thickness counted (text as `hitStroke` reads it). */
export function strokeBox(s: FreeStroke): [number, number, number, number] {
	if (s.brush === 'text') {
		const [x, y] = s.points[0]!;
		return [x, y - s.size, x + (s.text ?? '').length * s.size * 0.6, y];
	}
	const r = s.brush === 'fill' ? 0 : s.size * 1.25; // Marker's broad side is the widest: 2.5 × Size across
	const xs = s.points.map((p) => p[0]), ys = s.points.map((p) => p[1]);
	return [Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) + r, Math.max(...ys) + r];
}
/** The box round several strokes (`which`: their indices), null for none. */
export function boxOf(strokes: FreeStroke[], which: number[]): [number, number, number, number] | null {
	const boxes = which.map((k) => strokeBox(strokes[k]!));
	return boxes.length ? [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))] : null;
}
/** Stroke `i` and every stroke grouped with it: what one click picks up. */
export const withGroup = (strokes: FreeStroke[], i: number): number[] => {
	const g = strokes[i]?.group;
	return g ? strokes.flatMap((s, k) => (s.group === g ? [k] : [])) : [i];
};
/** What a box dragged from `a` to `b` picks: every stroke it touches (never an eraser), with its group. */
export function inBox(strokes: FreeStroke[], [ax, ay]: [number, number], [bx, by]: [number, number]): number[] {
	const [x0, x1, y0, y1] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)];
	const hit = strokes.flatMap((s, k) => {
		if (s.brush === 'eraser') return [];
		const [l, t, r, b] = strokeBox(s);
		return l <= x1 && r >= x0 && t <= y1 && b >= y0 ? withGroup(strokes, k) : [];
	});
	return [...new Set(hit)].sort((a, b) => a - b);
}
/** The strokes picked (`which`) made one group, or (`id` null) taken out of theirs. */
export const regroup = (strokes: FreeStroke[], which: number[], id: string | null): FreeStroke[] =>
	strokes.map((s, k) => {
		if (!which.includes(k)) return s;
		const { group: _, ...rest } = s;
		return id ? { ...rest, group: id } : rest;
	});

/** The closed line round `p` that Fill fills: the topmost stroke whose ends meet (a shape, or a hand-drawn loop) and
 * that `p` is inside; its index, -1 for none. */
export function closedAround(strokes: FreeStroke[], p: [number, number]): number {
	for (let i = strokes.length - 1; i >= 0; i--) {
		const s = strokes[i]!;
		if (s.brush === 'eraser' || s.brush === 'text' || s.brush === 'fill' || s.points.length < 3) continue;
		const [a, z] = [s.points[0]!, s.points.at(-1)!];
		if (Math.hypot(a[0] - z[0], a[1] - z[1]) <= Math.max(24, s.size * 3) && inside(p, s.points)) return i;
	}
	return -1;
}

/** Free's paper to start, what is drawn on (and what a Marker darkens): PICO-8's white. Each drawing can have its own (`paper`). */
export const PAPER = '#FFF1E8';
/** Pencil's grain: noise turned into holes in the stroke, as graphite catches only the paper's top. */
const grain = (id: string) =>
	`<filter id="${id}grain"><feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="2" seed="7"/><feColorMatrix type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.2 0 0 0 1.75"/><feComposite in="SourceGraphic" operator="in"/></filter>`;

/**
 * What is drawn, as the inside of an SVG in the drawing's units: the strokes in order, each eraser stroke a mask
 * over everything drawn before it (so what comes after it stays). `photo`: the picture's address (an export
 * passes it as data). `id`: keeps the masks of two drawings on one page apart. `paper`: false leaves it see-through
 * (motion's layers).
 */
export function freeSvg(d: FreeDrawing, photo = d.photo, id = 'e', paper = true): string {
	let inside = '';
	let defs = d.strokes.some((s) => s.brush === 'pencil') ? grain(id) : '';
	d.strokes.forEach((s, i) => {
		if (s.brush === 'eraser') {
			defs += `<mask id="${id}${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="${d.w}" height="${d.h}"><rect width="${d.w}" height="${d.h}" fill="#fff"/><path d="${outline(s)}" fill="#000"/></mask>`;
			inside = `<g mask="url(#${id}${i})">${inside}</g>`;
		} else if (s.brush === 'fill') inside += `<path d="M${s.points.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}Z" fill="${s.colour}"/>`;
		else if (s.brush === 'text') inside += `<text x="${n1(s.points[0]![0])}" y="${n1(s.points[0]![1])}" font-size="${s.size}" font-family="Inter, system-ui, sans-serif" font-weight="600" fill="${s.colour}">${esc(s.text ?? '')}</text>`;
		else if (s.brush === 'marker') inside += `<path d="${outline(s)}" fill="${s.colour}" fill-opacity="0.85" style="mix-blend-mode:multiply"/>`;
		else if (s.brush === 'pencil') inside += `<path d="${outline(s)}" fill="${s.colour}" filter="url(#${id}grain)"/>`;
		else inside += `<path d="${outline(s)}" fill="${s.colour}"/>`;
	});
	const under = photo ? `<image href="${photo.replace(/"/g, '&quot;')}" width="${d.w}" height="${d.h}" preserveAspectRatio="xMidYMid slice"/>` : '';
	const copies = kaleidoscope(d.parts ?? 0, d.w / 2, d.h / 2).map(svgMatrix).map((t) => (t ? `<g transform="${t}">${inside}</g>` : inside)).join('');
	return `${defs ? `<defs>${defs}</defs>` : ''}<g style="isolation:isolate">${paper && d.paper !== 'none' ? `<rect width="${d.w}" height="${d.h}" fill="${d.paper ?? PAPER}"/>` : ''}${under}${copies}</g>`;
}

/** The drawing as an SVG file, `px` wide. */
export const freeFile = (d: FreeDrawing, photo?: string, px = 2400) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d.w} ${d.h}" width="${px}" height="${Math.round((px * d.h) / d.w)}">${freeSvg(d, photo)}</svg>`;
