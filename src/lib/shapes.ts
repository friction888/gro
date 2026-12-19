// Shape layer: a pure function of the layout. Placements and groups in, shapes out.
// Shapes are SVG paths in half-cell units; the grid scales them to pixels.
import type { Group, Placement } from '#lib/schema.js';

export type Shape = { id: string; d: string };
/** How tiles are cut: the gap to each neighbour and the corner radii (top-left, top-right, bottom-right,
 * bottom-left), all in half-cell units. */
export type TileStyle = { inset: number; radii: [number, number, number, number] };

/** A shape strategy. Plain rectangles now; group outlines and goo plug in here later. */
export type ShapeRenderer = (placements: Placement[], groups: Group[], style?: TileStyle | ((p: Placement) => TileStyle)) => Shape[];

/** Used when no style is given: a thin gap and square corners. */
export const PLAIN: TileStyle = { inset: 0.06, radii: [0, 0, 0, 0] };

const n = (v: number) => +v.toFixed(3);
const SEAM = 0.02;

// Group members join into one area: no gap and no rounding where they touch, so the group reads as one
// shape. A tile alone is a rounded rectangle; a group member is cut from the group's outline instead
// (`member`), which handles neighbours that touch only part of a side (2026-10-08).
export const rectangles: ShapeRenderer = (placements, groups, style = PLAIN) => {
	const styleOf = typeof style === 'function' ? style : () => style;
	const at = new Map(placements.map((p) => [p.moduleId, p]));
	return placements.map((p) => {
		const mates = (groups.find((g) => g.memberIds.includes(p.moduleId))?.memberIds ?? [])
			.filter((id) => id !== p.moduleId)
			.map((id) => at.get(id))
			.filter((m) => m !== undefined);
		const own = styleOf(p);
		if (mates.length) return { id: p.moduleId, d: member(p, mates, own) };
		const { inset } = own;
		const [l, t, r, b] = [p.x + inset, p.y + inset, p.x + p.w - inset, p.y + p.h - inset];
		return { id: p.moduleId, d: outline([[l, t], [r, t], [r, b], [l, b]], (i) => own.radii[i]!, Math.min(r - l, b - t) / 2) };
	});
};

type Pt = [number, number];

/**
 * A group member's shape: its own cells, reaching a hair (SEAM) past every side so members overlap and no seam
 * shows, cut to the group's outline pulled in by the gap (`inset`) all round. So a side is drawn joined only
 * where a neighbour really is, the gap shows along the rest of it, and where two joins meet at a corner the
 * gap stays open (the group's inner corner). Corners are rounded where the group's outline turns outward (a
 * corner of free sides), never where members meet.
 */
function member(p: Placement, mates: Placement[], own: TileStyle): string {
	const i = Math.max(own.inset, 1e-6);
	const cells = new Set<string>();
	for (const m of [p, ...mates]) for (let x = m.x; x < m.x + m.w; x++) for (let y = m.y; y < m.y + m.h; y++) cells.add(`${x},${y}`);
	// Inside the outline pulled in by the gap: the square of half-side `i` around the point lies in the group.
	const inGroup = (px: number, py: number) => {
		for (let x = Math.floor(px - i + 1e-9); x <= Math.ceil(px + i - 1e-9) - 1; x++)
			for (let y = Math.floor(py - i + 1e-9); y <= Math.ceil(py + i - 1e-9) - 1; y++) if (!cells.has(`${x},${y}`)) return false;
		return true;
	};
	const [x0, y0, x1, y1] = [p.x - SEAM, p.y - SEAM, p.x + p.w + SEAM, p.y + p.h + SEAM];
	// Every line the shape can have: the member's own sides (with the seam), and each cell line and the gap
	// beside it. The member is the cells of this finer grid that are both its own and in the group's outline.
	const lines = (lo: number, hi: number, from: number, to: number) => {
		const v = [lo, hi];
		for (let k = from; k <= to; k++) v.push(k, k - i, k + i);
		return [...new Set(v.map((n) => +n.toFixed(6)))].filter((n) => n >= lo && n <= hi).sort((a, b) => a - b);
	};
	const xs = lines(x0, x1, p.x, p.x + p.w), ys = lines(y0, y1, p.y, p.y + p.h);
	const inside = (a: number, b: number) => a >= 0 && b >= 0 && a < xs.length - 1 && b < ys.length - 1 && inGroup((xs[a]! + xs[a + 1]!) / 2, (ys[b]! + ys[b + 1]!) / 2);

	// The outline of those cells, clockwise (on screen), as corners: edges between an inside and an outside cell.
	const next = new Map<string, Pt>();
	for (let a = 0; a < xs.length - 1; a++)
		for (let b = 0; b < ys.length - 1; b++) {
			if (!inside(a, b)) continue;
			if (!inside(a, b - 1)) next.set(`${a},${b}`, [a + 1, b]);
			if (!inside(a + 1, b)) next.set(`${a + 1},${b}`, [a + 1, b + 1]);
			if (!inside(a, b + 1)) next.set(`${a + 1},${b + 1}`, [a, b + 1]);
			if (!inside(a - 1, b)) next.set(`${a},${b + 1}`, [a, b]);
		}
	if (!next.size) return '';
	// Start at the top-left corner, follow the edges round, and keep only the turns.
	const start = [...next.keys()].map((k) => k.split(',').map(Number) as Pt).sort((u, v) => u[1] - v[1] || u[0] - v[0])[0]!;
	const ring: Pt[] = [];
	let cur: Pt = start;
	do {
		ring.push(cur);
		cur = next.get(`${cur[0]},${cur[1]}`)!;
	} while (cur && (cur[0] !== start[0] || cur[1] !== start[1]) && ring.length < 4 * next.size);
	const turns = ring.filter((q, k) => {
		const a = ring[(k - 1 + ring.length) % ring.length]!, c = ring[(k + 1) % ring.length]!;
		return (q[0] - a[0]) * (c[1] - q[1]) - (q[1] - a[1]) * (c[0] - q[0]) !== 0;
	});
	const pts = turns.map(([a, b]) => [xs[a]!, ys[b]!] as Pt);
	// A side drawn on the seam is a joined side: a corner is rounded only between two free sides.
	const seam = (u: Pt, v: Pt) => (u[0] === v[0] ? u[0] === x0 || u[0] === x1 : u[1] === y0 || u[1] === y1);
	const xsMin = Math.min(...pts.map((q) => q[0])), xsMax = Math.max(...pts.map((q) => q[0]));
	const ysMin = Math.min(...pts.map((q) => q[1])), ysMax = Math.max(...pts.map((q) => q[1]));
	// The group's inner corners (owner, 2026-10-08: they curve too): where this member's outline turns inward
	// and the corner beyond is outside the group, a small curved piece fills it, at the tile's corner radius,
	// as far as the two edges beside it allow (half of each). It reaches a hair into the tiles, so no seam shows.
	let inner = '';
	const want = Math.max(...own.radii);
	pts.forEach((q, k) => {
		if (!want) return;
		const a = pts[(k - 1 + pts.length) % pts.length]!, c = pts[(k + 1) % pts.length]!;
		const d1: Pt = [Math.sign(q[0] - a[0]), Math.sign(q[1] - a[1])], d2: Pt = [Math.sign(c[0] - q[0]), Math.sign(c[1] - q[1])];
		if (d1[0] * d2[1] - d1[1] * d2[0] >= 0) return; // not turning inward
		const [sx, sy] = [d2[0] - d1[0], d2[1] - d1[1]]; // toward the open corner
		if (inGroup(q[0] + sx * 0.01, q[1] + sy * 0.01)) return; // another member fills it: not the group's corner
		// How far each edge of the group runs from the corner: back along the way in, on along the way out.
		const run = (dir: Pt, out: Pt) => {
			let t = 0;
			while (t < want * 2 && inGroup(q[0] + dir[0] * (t + 0.02) - out[0] * 0.01, q[1] + dir[1] * (t + 0.02) - out[1] * 0.01) && !inGroup(q[0] + dir[0] * (t + 0.02) + out[0] * 0.01, q[1] + dir[1] * (t + 0.02) + out[1] * 0.01)) t += 0.02;
			return t;
		};
		const r = n(Math.min(want, run([-d1[0], -d1[1]], d2) / 2, run(d2, [-d1[0], -d1[1]]) / 2));
		if (r < 0.05) return;
		// The corner, the two ends of the curve, all a seam back into the tiles.
		const [vx, vy] = [q[0] - sx * SEAM, q[1] - sy * SEAM];
		const sweep = -sx * sy > 0 ? 1 : 0;
		// Drawn the same way round as the tile (clockwise on screen): drawn the other way, where it overlaps the
		// tile they would cancel out and leave a hairline hole (seen at 14×, 2026-10-08).
		const p = [[vx, vy], [q[0] + sx * r, vy], [q[0] + sx * r, q[1]], [q[0], q[1] + sy * r], [vx, q[1] + sy * r]] as Pt[];
		const clockwise = p.reduce((s, u, k) => s + u[0] * p[(k + 1) % p.length]![1] - p[(k + 1) % p.length]![0] * u[1], 0) > 0;
		inner += clockwise
			? `M${n(vx)} ${n(vy)}H${n(q[0] + sx * r)}V${n(q[1])}A${r} ${r} 0 0 ${sweep} ${n(q[0])} ${n(q[1] + sy * r)}H${n(vx)}Z`
			: `M${n(vx)} ${n(vy)}V${n(q[1] + sy * r)}H${n(q[0])}A${r} ${r} 0 0 ${1 - sweep} ${n(q[0] + sx * r)} ${n(q[1])}V${n(vy)}Z`;
	});
	return inner + outline(pts, (k) => {
		const a = pts[(k - 1 + pts.length) % pts.length]!, q = pts[k]!, c = pts[(k + 1) % pts.length]!;
		const convex = (q[0] - a[0]) * (c[1] - q[1]) - (q[1] - a[1]) * (c[0] - q[0]) > 0;
		if (!convex || seam(a, q) || seam(q, c)) return 0;
		// Which corner of a tile this is, by the way the outline turns: top-left, top-right, bottom-right, bottom-left.
		const [dx, dy] = [Math.sign(q[0] - a[0]), Math.sign(q[1] - a[1])];
		const corner = dx > 0 ? 1 : dy > 0 ? 2 : dx < 0 ? 3 : 0;
		return own.radii[corner]!;
	}, Math.min(xsMax - xsMin, ysMax - ysMin) / 2);
}

/** A clockwise outline through `pts` as SVG path data, each corner rounded by `radius(k)` (never more than
 * `most`, nor more than half of either side beside it). */
function outline(pts: Pt[], radius: (k: number) => number, most: number): string {
	const len = (u: Pt, v: Pt) => Math.abs(u[0] - v[0]) + Math.abs(u[1] - v[1]);
	const r = pts.map((q, k) => {
		const a = pts[(k - 1 + pts.length) % pts.length]!, c = pts[(k + 1) % pts.length]!;
		return n(Math.max(0, Math.min(radius(k), most, len(a, q) / 2, len(q, c) / 2)));
	});
	const toward = (from: Pt, to: Pt, by: number): Pt => [from[0] + Math.sign(to[0] - from[0]) * by, from[1] + Math.sign(to[1] - from[1]) * by];
	const before = (k: number) => toward(pts[k]!, pts[(k - 1 + pts.length) % pts.length]!, r[k]!);
	const after = (k: number) => toward(pts[k]!, pts[(k + 1) % pts.length]!, r[k]!);
	let at = after(0);
	let d = `M${n(at[0])} ${n(at[1])}`;
	const line = (to: Pt) => {
		if (n(to[0]) !== n(at[0]) && n(to[1]) === n(at[1])) d += `H${n(to[0])}`;
		else if (n(to[1]) !== n(at[1])) d += `V${n(to[1])}`;
		at = to;
	};
	for (let k = 1; k <= pts.length; k++) {
		const q = k % pts.length;
		line(before(q));
		if (r[q]) {
			const b = after(q);
			d += `A${r[q]} ${r[q]} 0 0 1 ${n(b[0])} ${n(b[1])}`;
			at = b;
		}
	}
	return d.replace(/[HV][^HVAZ]*$/, '') + 'Z';
}
