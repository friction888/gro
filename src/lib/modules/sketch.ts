// Vector Sketch (owner's calls, 2026-10-06): drawing patterns along a grid, after Dotgrid (lines, arcs and curves
// from dot to dot) and Grid Draw (squares and triangles filling the cells), both in one drawing. A drawing is a
// list of shapes on a grid of `cols` × `rows` cells; points are grid dots (whole numbers). Mirroring repeats every
// shape across the middle. Shapes (owner, 2026-10-12: "like architects play with Lego"): blocks placed on the grid
// and resized by whole cells. Pure TypeScript: what is drawn, as SVG, is worked out here.

import { kaleidoscope, svgMatrix } from '#lib/modules/draw.js';
export type Point = [x: number, y: number];
export type SegKind = 'line' | 'arc' | 'arcr' | 'curve';
/** `c`: a curve's control point. */
export type Seg = { kind: SegKind; to: Point; c?: Point };
export type Stroke = { kind: 'stroke'; from: Point; segs: Seg[]; colour: string; width: number; cap: 'round' | 'square' };
/** A cell filled whole, or the triangle at one of its corners (half the cell, cut on the diagonal). */
export type Part = 'full' | 'tl' | 'tr' | 'bl' | 'br';
export type Fill = { kind: 'fill'; cell: Point; part: Part; colour: string };
/** A block (Shapes): a form in a box of whole cells, turned in quarter turns (`rot`) and maybe flipped, the box
 * staying where it is (the form stretches to it). Drawn as an outline in `colour`, `width` thick (owner: "don't fill
 * shapes until I choose to"); `fill`: its inside, once filled with Fill. Blocks from before outlines (no `width`) are
 * filled in their colour. */
export type Form = 'rect' | 'ellipse' | 'half' | 'quarter' | 'tri' | 'rtri';
export type Block = { kind: 'block'; form: Form; x: number; y: number; w: number; h: number; rot: 0 | 1 | 2 | 3; flip: boolean; colour: string; width?: number; fill?: string; group?: string };
/** An area filled with Fill (a paint bucket, owner 2026-10-12): the space closed off by lines and shapes where it was
 * clicked, as SVG path data in grid units (even-odd), worked out when filled. */
export type Area = { kind: 'area'; d: string; colour: string };
export type Shape = Stroke | Fill | Block | Area;
export const FORMS: [Form, string][] = [['rect', 'Square'], ['ellipse', 'Circle'], ['half', 'Half circle'], ['quarter', 'Quarter circle'], ['tri', 'Triangle'], ['rtri', 'Right triangle']];

/** Each form in a 1 × 1 box: a half circle's flat side down, a quarter circle's corner bottom left, a triangle's
 * point up, a right triangle's right angle bottom left. Lines (`L`) and quarter or half ellipses (`A`). */
type Step = ['M' | 'L', Point] | ['A', rx: number, ry: number, large: 0 | 1, sweep: 0 | 1, Point];
const UNIT: Record<Form, Step[]> = {
	rect: [['M', [0, 0]], ['L', [1, 0]], ['L', [1, 1]], ['L', [0, 1]]],
	ellipse: [['M', [0, 0.5]], ['A', 0.5, 0.5, 1, 1, [1, 0.5]], ['A', 0.5, 0.5, 1, 1, [0, 0.5]]],
	half: [['M', [0, 1]], ['A', 0.5, 1, 0, 1, [1, 1]]],
	quarter: [['M', [0, 0]], ['A', 1, 1, 0, 1, [1, 1]], ['L', [0, 1]]],
	tri: [['M', [0.5, 0]], ['L', [1, 1]], ['L', [0, 1]]],
	rtri: [['M', [0, 0]], ['L', [0, 1]], ['L', [1, 1]]]
};
/**
 * A block's outline as SVG path data in grid units: the 1 × 1 form flipped, turned clockwise in quarter turns about
 * its middle, then stretched to the box. Drawn in grid units (not with a transform) so its line is equally thick
 * all round. A turn swaps an ellipse's radii; a flip reverses which way its arcs go.
 */
export function blockD(b: Block): string {
	const place = ([x, y]: Point): Point => {
		let p: Point = [b.flip ? 1 - x : x, y];
		for (let k = 0; k < b.rot; k++) p = [1 - p[1], p[0]];
		return [b.x + p[0] * b.w, b.y + p[1] * b.h];
	};
	return (
		UNIT[b.form]
			.map((s) => {
				if (s[0] !== 'A') {
					const [x, y] = place(s[1]);
					return `${s[0]}${f(x)} ${f(y)}`;
				}
				const [, rx, ry, large, sweep, to] = s;
				const [ax, ay] = b.rot % 2 ? [ry, rx] : [rx, ry];
				const [x, y] = place(to);
				return `A${f(ax * b.w)} ${f(ay * b.h)} 0 ${large} ${b.flip ? 1 - sweep : sweep} ${f(x)} ${f(y)}`;
			})
			.join('') + 'Z'
	);
}
/** A block's look: its outline and fill (one from before outlines: filled, no outline). */
export const blockPaint = (b: Block) => (b.width === undefined ? { fill: b.colour, stroke: 'none', width: 0 } : { fill: b.fill ?? 'none', stroke: b.colour, width: b.width });

/** A box from two grid points (where a drag began and where it is), at least one cell, inside the paper. */
export function boxBetween(a: Point, b: Point, cols: number, rows: number) {
	const x = Math.max(0, Math.min(Math.floor(Math.min(a[0], b[0])), cols - 1));
	const y = Math.max(0, Math.min(Math.floor(Math.min(a[1], b[1])), rows - 1));
	const w = Math.max(1, Math.min(Math.ceil(Math.max(a[0], b[0])) - x, cols - x));
	const h = Math.max(1, Math.min(Math.ceil(Math.max(a[1], b[1])) - y, rows - y));
	return { x, y, w, h };
}
/** A block moved by whole cells, kept on the paper. */
export function moveBlock(b: Block, dx: number, dy: number, cols: number, rows: number): Block {
	return { ...b, x: Math.max(0, Math.min(b.x + Math.round(dx), cols - b.w)), y: Math.max(0, Math.min(b.y + Math.round(dy), rows - b.h)) };
}
/** Shapes' grouping (owner's list, 2026-11-23: as Sketch has): block `i` and every block in its group, by place in the list. */
export function groupOf(d: Drawing, i: number): number[] {
	const g = (d.shapes[i] as Block | undefined)?.group;
	return g ? d.shapes.flatMap((s, k) => (s.kind === 'block' && s.group === g ? [k] : [])) : [i];
}

/** The blocks at `picked` made one group (`id`), or taken out of theirs (`null`). */
export function groupBlocks(d: Drawing, picked: number[], id: string | null): Drawing {
	return { ...d, shapes: d.shapes.map((s, k) => (s.kind === 'block' && picked.includes(k) ? { ...s, group: id ?? undefined } : s)) };
}

/** The blocks at `picked` moved together by whole cells, kept on the grid as one (none slides against an edge alone). */
export function moveBlocks(d: Drawing, picked: number[], dx: number, dy: number): Drawing {
	const bs = picked.flatMap((k) => (d.shapes[k]?.kind === 'block' ? [d.shapes[k] as Block] : []));
	if (!bs.length) return d;
	const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y));
	const x1 = Math.max(...bs.map((b) => b.x + b.w)), y1 = Math.max(...bs.map((b) => b.y + b.h));
	const mx = Math.max(-x0, Math.min(Math.round(dx), d.cols - x1)), my = Math.max(-y0, Math.min(Math.round(dy), d.rows - y1));
	return { ...d, shapes: d.shapes.map((s, k) => (s.kind === 'block' && picked.includes(k) ? { ...s, x: s.x + mx, y: s.y + my } : s)) };
}

/** A block resized from one corner (`corner`: which, 'tl' 'tr' 'bl' 'br') to the dot `p`; the opposite corner stays. */
export function resizeBlock(b: Block, corner: 'tl' | 'tr' | 'bl' | 'br', p: Point, cols: number, rows: number): Block {
	const fixed: Point = [corner.includes('l') ? b.x + b.w : b.x, corner.includes('t') ? b.y + b.h : b.y];
	const q: Point = [Math.max(0, Math.min(cols, Math.round(p[0]))), Math.max(0, Math.min(rows, Math.round(p[1])))];
	return { ...b, ...boxBetween(fixed, [q[0] === fixed[0] ? fixed[0] + (corner.includes('l') ? -1 : 1) : q[0], q[1] === fixed[1] ? fixed[1] + (corner.includes('t') ? -1 : 1) : q[1]], cols, rows) };
}
/** A quarter turn clockwise; a box that is not square swaps its sides, about its middle, kept on the paper. */
export function turnBlock(b: Block, cols: number, rows: number): Block {
	const w = Math.min(b.h, cols), h = Math.min(b.w, rows);
	const x = Math.max(0, Math.min(Math.round(b.x + (b.w - w) / 2), cols - w)), y = Math.max(0, Math.min(Math.round(b.y + (b.h - h) / 2), rows - h));
	return { ...b, x, y, w, h, rot: ((b.rot + 1) % 4) as Block['rot'] };
}
/** Shape `i` brought to the front (drawn last) or sent to the back (drawn first). */
export function reorder(d: Drawing, i: number, to: 'front' | 'back'): Drawing {
	const s = d.shapes[i];
	if (!s) return d;
	const rest = d.shapes.filter((_, k) => k !== i);
	return { ...d, shapes: to === 'front' ? [...rest, s] : [s, ...rest] };
}
/** Every line point at dot `from` moved to dot `to` (Move: a dot dragged after drawing), curves' bends too. */
export function moveDot(d: Drawing, from: Point, to: Point): Drawing {
	const at = (p: Point | undefined): Point | undefined => (p && p[0] === from[0] && p[1] === from[1] ? [to[0], to[1]] : p);
	return { ...d, shapes: d.shapes.map((s) => (s.kind === 'stroke' ? { ...s, from: at(s.from)!, segs: s.segs.map((g) => ({ ...g, to: at(g.to)!, ...(g.c && { c: at(g.c) }) })) } : s)) };
}
/** Every point of the drawn lines, once each (Move shows them all, so any can be taken hold of). */
export function linePoints(d: Drawing): Point[] {
	const seen = new Set<string>();
	return d.shapes.flatMap((s) => (s.kind === 'stroke' ? [s.from, ...s.segs.flatMap((g) => (g.c ? [g.to, g.c] : [g.to]))] : [])).filter((p) => !seen.has(`${p}`) && !!seen.add(`${p}`));
}

/**
 * Fill (a paint bucket): the area closed off around pixel (`sx`, `sy`) in a picture of the lines and shapes'
 * outlines (`walls`: true where something is drawn, `w` × `h`), as SVG path data in grid units (`scale` pixels a
 * cell). Spread out by `grow` pixels so its edge lies under the lines around it; null when the press is on a line.
 */
export function floodArea(walls: Uint8Array, w: number, h: number, sx: number, sy: number, scale: number, grow = 2): string | null {
	if (sx < 0 || sy < 0 || sx >= w || sy >= h || walls[sy * w + sx]) return null;
	const inside = new Uint8Array(w * h);
	const stack = [sy * w + sx];
	inside[sy * w + sx] = 1;
	while (stack.length) {
		const i = stack.pop()!;
		const x = i % w, y = (i - x) / w;
		for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1])
			if (j >= 0 && !inside[j] && !walls[j]) (inside[j] = 1), stack.push(j);
	}
	// Spread out under the lines (a few pixels into them), so no gap shows between a fill and its edge.
	let mask = inside;
	for (let g = 0; g < grow; g++) {
		const next = mask.slice();
		for (let i = 0; i < w * h; i++) {
			if (mask[i]) continue;
			const x = i % w, y = (i - x) / w;
			// Its eight neighbours, so corners stay square.
			grown: for (let dy = -1; dy <= 1; dy++)
				for (let dx = -1; dx <= 1; dx++) {
					const nx = x + dx, ny = y + dy;
					if ((dx || dy) && nx >= 0 && ny >= 0 && nx < w && ny < h && mask[ny * w + nx]) {
						next[i] = 1;
						break grown;
					}
				}
		}
		mask = next;
	}
	// Its edge: every side of a filled pixel next to an empty one, clockwise around the filled, joined into loops.
	const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
	const out = new Map<string, Point[]>();
	const add = (a: Point, b: Point) => {
		const k = `${a[0]},${a[1]}`;
		(out.get(k) ?? out.set(k, []).get(k)!).push(b);
	};
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			if (!at(x, y)) continue;
			if (!at(x, y - 1)) add([x, y], [x + 1, y]);
			if (!at(x + 1, y)) add([x + 1, y], [x + 1, y + 1]);
			if (!at(x, y + 1)) add([x + 1, y + 1], [x, y + 1]);
			if (!at(x - 1, y)) add([x, y + 1], [x, y]);
		}
	const loops: Point[][] = [];
	for (const [k, ends] of out) {
		while (ends.length) {
			const start = k.split(',').map(Number) as Point;
			const loop: Point[] = [start];
			let p = ends.pop()!;
			while (`${p[0]},${p[1]}` !== k) {
				loop.push(p);
				const next = out.get(`${p[0]},${p[1]}`);
				if (!next?.length) break; // cannot happen (every corner has as many ways out as in), but never loop forever
				p = next.pop()!;
			}
			loops.push(simplify(loop, 0.75));
		}
	}
	return loops.map((l) => 'M' + l.map(([x, y]) => `${f(x / scale)} ${f(y / scale)}`).join('L') + 'Z').join('') || null;
}

/** A closed loop with points that hardly change its shape left out (Ramer–Douglas–Peucker, `eps` pixels). */
function simplify(loop: Point[], eps: number): Point[] {
	if (loop.length < 4) return loop;
	const rdp = (pts: Point[]): Point[] => {
		const [a, b] = [pts[0]!, pts.at(-1)!];
		let far = 0, at = 0;
		for (let i = 1; i < pts.length - 1; i++) {
			const [x, y] = pts[i]!;
			const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
			const dist = Math.abs((b[1] - a[1]) * x - (b[0] - a[0]) * y + b[0] * a[1] - b[1] * a[0]) / len;
			if (dist > far) (far = dist), (at = i);
		}
		return far > eps ? [...rdp(pts.slice(0, at + 1)).slice(0, -1), ...rdp(pts.slice(at))] : [a, b];
	};
	const half = Math.floor(loop.length / 2);
	return [...rdp([...loop.slice(0, half + 1)]).slice(0, -1), ...rdp([...loop.slice(half), loop[0]!]).slice(0, -1)];
}

/** Whether a line passes through dot `p` (a point of it, where Move can take hold). */
export const onLine = (d: Drawing, p: Point) =>
	d.shapes.some((s) => s.kind === 'stroke' && [s.from, ...s.segs.flatMap((g) => (g.c ? [g.to, g.c] : [g.to]))].some((q) => q[0] === p[0] && q[1] === p[1]));
export type Mirror = 'none' | 'x' | 'y' | 'xy';
/** `id`, `name` and `saved`: Icon mode's icons only (one saved as a gro icon is in gro's icon picker, under Own). */
/** `parts`: Snowflake (draw.ts), copies turned and mirrored round the middle, in place of `mirror`. */
export type Drawing = { cols: number; rows: number; mirror: Mirror; shapes: Shape[]; id?: string; name?: string; saved?: boolean; parts?: number };

export const blank = (cols = 16, rows = 16): Drawing => ({ cols, rows, mirror: 'none', shapes: [] });

// Filling the window (owner, 2026-10-21): the Grid sets how many dots tall a drawing is; how many across follows the
// window's shape, so the dots fill the whole rectangle on any screen. A drawing opened in a window of another shape
// gains or loses columns evenly on both sides (what is drawn moves with them, so it stays in the middle and Mirror
// keeps its axis), and never loses a column with something drawn in it.

/** How far across the drawing's shapes reach, in grid units, or null when there are none. */
export function xExtent(d: Drawing): [number, number] | null {
	const xs: number[] = [];
	for (const sh of d.shapes) {
		if (sh.kind === 'stroke') xs.push(sh.from[0], ...sh.segs.flatMap((g) => (g.c ? [g.to[0], g.c[0]] : [g.to[0]])));
		else if (sh.kind === 'fill') xs.push(sh.cell[0], sh.cell[0] + 1);
		else if (sh.kind === 'block') xs.push(sh.x, sh.x + sh.w);
		else for (const m of sh.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) xs.push(Number(m[1]));
	}
	return xs.length ? [Math.min(...xs), Math.max(...xs)] : null;
}

/** The columns a drawing should have for `want` across: the same evenness as it has now (so it widens equally on both
 * sides), and never so few that a shape falls off. */
export function fitCols(d: Drawing, want: number): number {
	const e = xExtent(d);
	const least = e ? Math.max(Math.ceil(d.cols - 2 * e[0]), Math.ceil(2 * e[1] - d.cols), 1) : 1;
	let cols = Math.max(Math.round(want), least, 2);
	if ((cols - d.cols) % 2) cols += cols - 1 >= least ? -1 : 1;
	return cols;
}

/** The drawing `cols` across, as many columns added (or taken) on each side, its shapes moved along with them. */
export function widen(d: Drawing, cols: number): Drawing {
	const s = (cols - d.cols) / 2;
	if (!s) return d;
	const x = (p: Point): Point => [p[0] + s, p[1]];
	const shapes = d.shapes.map((sh): Shape => {
		if (sh.kind === 'stroke') return { ...sh, from: x(sh.from), segs: sh.segs.map((g) => ({ ...g, to: x(g.to), ...(g.c && { c: x(g.c) }) })) };
		if (sh.kind === 'fill') return { ...sh, cell: x(sh.cell) };
		if (sh.kind === 'block') return { ...sh, x: sh.x + s };
		return { ...sh, d: sh.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a: string, b: string) => `${+(Number(a) + s).toFixed(3)} ${b}`) };
	});
	return { ...d, cols, shapes };
}
export const SIZES = [8, 12, 16, 24, 32];

const f = (n: number) => +n.toFixed(3);

/**
 * Free draw (owner, 2026-10-06): a hand-drawn path made of straight lines between dots. Where the pointer is now
 * (`g`, grid units), the dot it has come close to (within 0.35 of a cell), if any: that dot joins the line.
 */
export function nearDot(g: Point, cols: number, rows: number, reach = 0.35): Point | null {
	const p: Point = [Math.round(g[0]), Math.round(g[1])];
	if (p[0] < 0 || p[1] < 0 || p[0] > cols || p[1] > rows) return null;
	return Math.hypot(g[0] - p[0], g[1] - p[1]) <= reach ? p : null;
}

/** A line's straight runs joined: lines going on the same way (along a row, a column, a diagonal) become one. */
export function straighten(s: Stroke): Stroke {
	const segs: Seg[] = [];
	let at = s.from;
	for (const seg of s.segs) {
		const prev = segs.at(-1);
		const before = segs.length > 1 ? segs.at(-2)!.to : s.from;
		const same = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - b[1]) === (b[1] - a[1]) * (c[0] - b[0]) && Math.sign(b[0] - a[0]) === Math.sign(c[0] - b[0]) && Math.sign(b[1] - a[1]) === Math.sign(c[1] - b[1]);
		if (prev && prev.kind === 'line' && seg.kind === 'line' && same(before, at, seg.to)) prev.to = seg.to;
		else segs.push({ ...seg });
		at = seg.to;
	}
	return { ...s, segs };
}

/** One segment as SVG path data, from the point before it. An arc is a quarter ellipse spanning the two points
 * (a straight line when they share a row or column); `arcr` bends the other way. A curve bends toward `c`. */
function segD(from: Point, s: Seg): string {
	const [x, y] = s.to;
	if (s.kind === 'curve' && s.c) return `Q${f(s.c[0])} ${f(s.c[1])} ${f(x)} ${f(y)}`;
	const rx = Math.abs(x - from[0]), ry = Math.abs(y - from[1]);
	if ((s.kind === 'arc' || s.kind === 'arcr') && rx && ry) return `A${f(rx)} ${f(ry)} 0 0 ${s.kind === 'arc' ? 1 : 0} ${f(x)} ${f(y)}`;
	return `L${f(x)} ${f(y)}`;
}

export function strokeD(s: Stroke): string {
	let at = s.from, d = `M${f(at[0])} ${f(at[1])}`;
	for (const seg of s.segs) {
		d += segD(at, seg);
		at = seg.to;
	}
	return d;
}

export function fillD({ cell: [x, y], part }: Fill): string {
	const [a, b, c, d] = [`${x} ${y}`, `${x + 1} ${y}`, `${x + 1} ${y + 1}`, `${x} ${y + 1}`];
	const corners: Record<Part, string[]> = { full: [a, b, c, d], tl: [a, b, d], tr: [a, b, c], br: [b, c, d], bl: [a, c, d] };
	return `M${corners[part].join('L')}Z`;
}

/** The SVG transforms that repeat the drawing across its middle, the drawing itself first. */
export function mirrors(d: Drawing): string[] {
	if (d.parts) return kaleidoscope(d.parts, d.cols / 2, d.rows / 2).map(svgMatrix);
	const x = `translate(${d.cols} 0) scale(-1 1)`, y = `translate(0 ${d.rows}) scale(1 -1)`;
	return [''].concat(d.mirror === 'x' || d.mirror === 'xy' ? [x] : [], d.mirror === 'y' || d.mirror === 'xy' ? [y] : [], d.mirror === 'xy' ? [`translate(${d.cols} ${d.rows}) scale(-1 -1)`] : []);
}

/** Which layer a shape is drawn on: filled areas at the bottom, then shapes, then lines (each in its own order). */
export const layer = (s: Shape) => (s.kind === 'fill' || s.kind === 'area' ? 0 : s.kind === 'block' ? 1 : 2);
/** The shapes as SVG elements, layer by layer, in grid units. */
export function shapesSvg(d: Drawing): string {
	const one = (s: Shape) => {
		if (s.kind === 'fill') return `<path d="${fillD(s)}" fill="${s.colour}"/>`;
		if (s.kind === 'area') return `<path d="${s.d}" fill="${s.colour}" fill-rule="evenodd"/>`;
		if (s.kind === 'block') {
			const p = blockPaint(s);
			return `<path d="${blockD(s)}" fill="${p.fill}"${p.width ? ` stroke="${p.stroke}" stroke-width="${p.width}" stroke-linejoin="round"` : ''}/>`;
		}
		return `<path d="${strokeD(s)}" fill="none" stroke="${s.colour}" stroke-width="${s.width}" stroke-linecap="${s.cap}" stroke-linejoin="${s.cap === 'round' ? 'round' : 'miter'}"/>`;
	};
	const body = [0, 1, 2].flatMap((l) => d.shapes.filter((s) => layer(s) === l)).map(one).join('');
	return mirrors(d).map((t) => (t ? `<g transform="${t}">${body}</g>` : body)).join('');
}

/** A whole SVG file, `px` wide, for export. */
export function toSvg(d: Drawing, px = 1024): string {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d.cols} ${d.rows}" width="${px}" height="${Math.round((px * d.rows) / d.cols)}">${shapesSvg(d)}</svg>`;
}

/** ikon (owner, 2026-10-28): icons drawn like form's drawings on a fixed 24 × 24 grid, each with an id and a name. */
export const ICON = 24;
export const blankIcon = (): Drawing => ({ ...blank(ICON, ICON), id: Math.random().toString(36).slice(2, 10), name: '' });
/** Stored icons, every one 24 × 24 with an id; at least one. */
export function readIcons(raw: unknown): Drawing[] {
	const found = readDrawings(raw).filter((d) => d.cols === ICON && d.rows === ICON);
	return found.length ? found.map((d) => ({ ...d, id: typeof d.id === 'string' && /^[a-z0-9]{1,16}$/.test(d.id) ? d.id : blankIcon().id, name: String(d.name ?? '') })) : [blankIcon()];
}
/** A drawn icon in one colour only: it can take the icon colour (drawn through its shape, as Lucide's are). */
export const oneColour = (d: Drawing) => new Set(d.shapes.flatMap((s) => [s.colour, s.kind === 'block' ? s.fill : undefined]).filter(Boolean)).size <= 1;
/** A square on the grid filled whole, or emptied (Pixel): any square there goes; `colour` puts one in. */
export function pixel(d: Drawing, [x, y]: Point, colour?: string): Drawing {
	const at = (s: Shape) => s.kind === 'fill' && s.part === 'full' && s.cell[0] === x && s.cell[1] === y;
	const rest = d.shapes.filter((s) => !at(s));
	return { ...d, shapes: colour ? [...rest, { kind: 'fill', cell: [x, y], part: 'full', colour }] : rest };
}

/** Stored drawings (the module's values), never throwing on bad data; at least one. */
export function readDrawings(raw: unknown): Drawing[] {
	try {
		const v = JSON.parse(String(raw || '[]'));
		const ok = Array.isArray(v) ? v.filter((d) => Number.isInteger(d?.cols) && Number.isInteger(d?.rows) && Array.isArray(d?.shapes)) : [];
		return ok.length ? ok.map((d) => ({ mirror: 'none', ...d })) : [blank()];
	} catch {
		return [blank()];
	}
}
