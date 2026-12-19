// Layout engine: pure TypeScript, no Svelte. All values in half-cell units unless named *Px.
import type { Group, Layouts, Placement } from '#lib/schema.js';

type Rect = Pick<Placement, 'x' | 'y' | 'w' | 'h'>;

/** Half-cell units per row for each breakpoint (24, 12 and 6 columns). */
export const ROW_UNITS: Record<keyof Layouts, number> = { xl: 64, lg: 48, md: 24, sm: 12 };

/** True if two rectangles share any area. Touching edges do not overlap. */
export function overlaps(a: Rect, b: Rect): boolean {
	return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Smoothstep easing: 0 → 1 with a gentle start and stop. */
export const smooth = (t: number) => t * t * (3 - 2 * t);

/** How far a tile gliding `dx`, `dy` since `at` still has to go after `ms`, at time `now`; null once it is there. */
export function glideLeft(s: { at: number; dx: number; dy: number }, now: number, ms: number): [number, number] | null {
	const k = smooth(Math.min(1, (now - s.at) / ms));
	return k < 1 ? [s.dx * (1 - k), s.dy * (1 - k)] : null;
}

/** Placements in `layout` that `p` would overlap, ignoring `p`'s own module. */
export function collisions(layout: Placement[], p: Placement): Placement[] {
	return layout.filter((o) => o.moduleId !== p.moduleId && overlaps(o, p));
}

/** Pixel distance to the nearest whole half-cell unit. */
export function snap(px: number, unitPx: number): number {
	return Math.round(px / unitPx);
}

/**
 * Build a narrower layout (tablet, phone) from a wider one (desktop).
 * Modules keep their size (width capped to the row) and flow in desktop reading order:
 * top to bottom, then left to right. Each module goes in the first free spot at or after
 * the previous one, so the order never changes. A group moves as one block keeping its shape, so its
 * members stay together; only a group wider than the row is laid out module by module.
 */
export function generateLayout(source: Placement[], rowUnits: number, groups: Group[] = []): Placement[] {
	const byId = new Map(source.map((p) => [p.moduleId, p]));
	const items: Placement[][] = [];
	const grouped = new Set<string>();
	for (const g of groups) {
		const members = g.memberIds.flatMap((id) => byId.get(id) ?? []);
		if (members.length < 2 || bounds(members).w > rowUnits) continue;
		items.push(members);
		members.forEach((m) => grouped.add(m.moduleId));
	}
	for (const s of source) if (!grouped.has(s.moduleId)) items.push([s]);
	const boxes = new Map(items.map((i) => [i, bounds(i)]));
	items.sort((a, b) => boxes.get(a)!.y - boxes.get(b)!.y || boxes.get(a)!.x - boxes.get(b)!.x);
	const out: Placement[] = [];
	let cy = 0;
	let cx = 0;
	for (const item of items) {
		const box = boxes.get(item)!;
		const single = item.length === 1;
		const w = single ? Math.min(box.w, rowUnits) : box.w;
		const at = (x: number, y: number) => item.map((p) => ({ ...p, x: p.x - box.x + x, y: p.y - box.y + y, w: single ? w : p.w }));
		// ponytail: scans cell by cell, fine for hundreds of modules; use a skyline if it gets slow
		for (let y = cy; ; y++) {
			let placed = false;
			for (let x = y === cy ? cx : 0; x + w <= rowUnits; x++) {
				const ps = at(x, y);
				if (ps.every((p) => collisions(out, p).length === 0)) {
					out.push(...ps);
					cy = y;
					cx = x + w;
					placed = true;
					break;
				}
			}
			if (placed) break;
		}
	}
	return out;
}

/** A module this small on the desktop (two cells or less each way) goes three to a row on a phone (owner, 2026-11-23). */
export const PHONE_SMALL = 4;

/**
 * The phone's layout (owner, 2026-11-23): `units` (a group's members, or one module) one under another in this order,
 * each as wide as the row. A unit keeps its shape, grown to the row's width with its height in step; one wider than
 * the row keeps its height, and a group wider than the row is first laid out again row by row (generateLayout).
 * Edges are scaled, not sizes, so members that touched still touch. Small modules on their own (PHONE_SMALL) that
 * come one after another go three to a row instead, each a third of the row wide.
 */
export function phoneColumn(units: Placement[][], rowUnits: number): Placement[] {
	const out: Placement[] = [];
	// Small ones (owner, 2026-11-24): a quarter of the row each, a half-cell apart, the row centred.
	const small = rowUnits / 4, apart = 1;
	let row: Placement[] = []; // the small ones on the row being filled
	const top = () => Math.max(0, ...out.map((p) => p.y + p.h));
	for (const unit of units.filter((u) => u.length)) {
		const one = unit[0]!;
		if (unit.length === 1 && one.w <= PHONE_SMALL && one.h <= PHONE_SMALL) {
			if (row.length === 3) row = [];
			const y = row.length ? row[0]!.y : top();
			const p = { ...one, x: 0, y, w: small, h: Math.max(1, Math.round((one.h * small) / one.w)) };
			row.push(p);
			out.push(p);
			const x0 = (rowUnits - row.length * small - (row.length - 1) * apart) / 2;
			row.forEach((q, i) => (q.x = x0 + i * (small + apart)));
			continue;
		}
		row = [];
		const ps = unit.length > 1 && bounds(unit).w > rowUnits ? generateLayout(unit, rowUnits) : unit;
		const b = bounds(ps);
		// Widened: the shape kept. Narrowed: the height only partly follows (the square root), so a wide picture is not
		// left in a tall box (owner, 2026-11-24: big gaps round START's logo) nor a long text squashed flat.
		const kx = rowUnits / b.w, ky = kx >= 1 ? kx : Math.sqrt(kx);
		const y0 = top();
		for (const p of ps) {
			const x = Math.round((p.x - b.x) * kx), y = Math.round((p.y - b.y) * ky);
			const w = Math.max(1, Math.round((p.x - b.x + p.w) * kx) - x), h = Math.max(1, Math.round((p.y - b.y + p.h) * ky) - y);
			out.push({ ...p, x, y: y0 + y, w, h });
		}
	}
	return out;
}

/**
 * A stored tablet or phone layout made whole again (owner, 2026-10-27: on a phone, a module missing from it was not
 * shown at all, and old ones overlapped): placements of modules no longer on desktop go; one overlapping those before
 * it (top to bottom) moves down until it is free; empty rows on top go; modules on desktop but missing here are laid
 * out below the rest as a generated layout would. Unchanged when nothing is wrong.
 */
export function repairLayout(stored: Placement[], desktop: Placement[], rowUnits: number, groups: Group[] = []): Placement[] {
	const onDesktop = new Set(desktop.map((p) => p.moduleId));
	const kept: Placement[] = [];
	for (const s of [...stored].filter((p) => onDesktop.has(p.moduleId)).sort((a, b) => a.y - b.y || a.x - b.x)) {
		const p = clamp({ ...s }, rowUnits);
		while (collisions(kept, p).length) p.y++;
		kept.push(p);
	}
	const top = Math.min(...kept.map((p) => p.y));
	const out = top > 0 && Number.isFinite(top) ? kept.map((p) => ({ ...p, y: p.y - top })) : kept;
	const here = new Set(out.map((p) => p.moduleId));
	const missing = desktop.filter((p) => !here.has(p.moduleId));
	if (missing.length) {
		const below = Math.max(0, ...out.map((p) => p.y + p.h));
		out.push(...generateLayout(missing, rowUnits, groups).map((p) => ({ ...p, y: p.y + below })));
	}
	const same = out.length === stored.length && out.every((p) => stored.some((s) => s.moduleId === p.moduleId && s.x === p.x && s.y === p.y && s.w === p.w && s.h === p.h));
	return same ? stored : out;
}

/**
 * Where modules land when dragged together by a pixel offset: one module, or a whole group that
 * moves as one. Snapped to half-cells; the shift is limited so every member stays inside the row.
 * `ok` is false when any member would overlap a module outside the moved set.
 */
export function moveTarget(
	layout: Placement[],
	members: Placement[],
	dxPx: number,
	dyPx: number,
	unitPx: number,
	rowUnits: number
): { targets: Placement[]; ok: boolean } {
	const minX = Math.min(...members.map((m) => m.x)), maxX = Math.max(...members.map((m) => m.x + m.w));
	const minY = Math.min(...members.map((m) => m.y));
	const dx = Math.min(Math.max(snap(dxPx, unitPx), -minX), rowUnits - maxX);
	const dy = Math.max(snap(dyPx, unitPx), -minY);
	const targets = members.map((m) => ({ ...m, x: m.x + dx, y: m.y + dy }));
	const ids = new Set(members.map((m) => m.moduleId));
	const others = layout.filter((o) => !ids.has(o.moduleId));
	return { targets, ok: targets.every((t) => collisions(others, t).length === 0) };
}

/**
 * New size when a module's bottom-right corner is dragged by a pixel offset: snapped to half-cells,
 * at least `min` (default 1 half-cell), never past the row's right edge. `ok` is false when it would overlap another module.
 */
export function resizeTarget(
	layout: Placement[],
	p: Placement,
	dxPx: number,
	dyPx: number,
	unitPx: number,
	rowUnits: number,
	min = { w: 1, h: 1 }
): { target: Placement; ok: boolean } {
	const w = Math.min(Math.max(min.w, p.w + snap(dxPx, unitPx)), rowUnits - p.x);
	const h = Math.max(min.h, p.h + snap(dyPx, unitPx));
	const target = { ...p, w, h };
	return { target, ok: collisions(layout, target).length === 0 };
}

/** Keep a placement inside the row: width capped to the row, x and y never negative or past the edge. */
export function clamp<T extends Rect>(p: T, rowUnits: number): T {
	const w = Math.min(p.w, rowUnits);
	return { ...p, w, x: Math.min(Math.max(p.x, 0), rowUnits - w), y: Math.max(p.y, 0) };
}

/**
 * Somewhere to put a new module: `want` if it is free, else straight down until it is.
 * "New module" asks for the spot the menu was opened at, which is empty where it was clicked but
 * may not have room for a whole module. There is always somewhere below: rows never run out.
 */
export function freeSpot(taken: Placement[], want: Rect, rowUnits: number): Rect {
	const p = clamp(want, rowUnits);
	while (collisions(taken, { ...p, moduleId: '' }).length) p.y += 1;
	return p;
}

export type Edge = 'left' | 'right' | 'top' | 'bottom';

/**
 * What dropping the dragged rectangle `d` (half-cell units, not snapped) would do to the module it
 * overlaps most: 'center' (folder) when d's centre is over that module's middle half (all of a side
 * shorter than 2 half-cells), otherwise the
 * edge of that module facing d (merge). null when d overlaps nothing. A dragged module bigger than a
 * module is hard to aim by its centre, so the pointer over that smaller module's middle half means
 * 'center' on it, whatever else d overlaps.
 */
export function dropIntent(layout: Placement[], d: Rect, pointer?: { x: number; y: number }): { id: string; zone: Edge | 'center' } | null {
	// The middle half of each side, but never less than 2 half-cells (a whole cell) of it: on a thin target such as
	// a module one cell tall, the whole thickness is middle, or it could hardly be aimed at (owner, 2026-09-30).
	const edge = (len: number) => Math.min(0.25, Math.max(0, (len - 2) / 2) / len);
	const middle = (u: number, v: number, o: Rect) => Math.abs(u - 0.5) <= 0.5 - edge(o.w) && Math.abs(v - 0.5) <= 0.5 - edge(o.h);
	if (pointer)
		for (const o of layout)
			if ((d.w > o.w || d.h > o.h) && middle((pointer.x - o.x) / o.w, (pointer.y - o.y) / o.h, o)) return { id: o.moduleId, zone: 'center' };
	let best: Placement | undefined, bestArea = 0;
	for (const o of layout) {
		const area = Math.max(0, Math.min(d.x + d.w, o.x + o.w) - Math.max(d.x, o.x)) * Math.max(0, Math.min(d.y + d.h, o.y + o.h) - Math.max(d.y, o.y));
		if (area > bestArea) [best, bestArea] = [o, area];
	}
	if (!best) return null;
	// d's centre relative to the target, 0..1 across it (can fall outside when d only overlaps an edge)
	const u = (d.x + d.w / 2 - best.x) / best.w, v = (d.y + d.h / 2 - best.y) / best.h;
	if (middle(u, v, best)) return { id: best.moduleId, zone: 'center' };
	const zone: Edge = Math.abs(u - 0.5) >= Math.abs(v - 0.5) ? (u < 0.5 ? 'left' : 'right') : v < 0.5 ? 'top' : 'bottom';
	return { id: best.moduleId, zone };
}

/**
 * Where `p` goes when merged onto `edge` of `target`: touching that edge, and along it where the dragged
 * module is (`at`, its live top-left, snapped), kept within the target's side so the two share an edge.
 * `ok` is false when that spot is outside the row or taken.
 */
export function mergePlacement(
	layout: Placement[],
	p: Placement,
	target: Placement,
	edge: Edge,
	rowUnits: number,
	at: { x: number; y: number } = target
): { target: Placement; ok: boolean } {
	// Slide along the target's side, but keep sharing it: the smaller of the two stays within the larger.
	const along = (pos: number, t0: number, tLen: number, len: number) =>
		Math.min(Math.max(Math.round(pos), Math.min(t0, t0 + tLen - len)), Math.max(t0, t0 + tLen - len));
	const y = along(at.y, target.y, target.h, p.h), x = along(at.x, target.x, target.w, p.w);
	const pos = {
		left: { x: target.x - p.w, y },
		right: { x: target.x + target.w, y },
		top: { x, y: target.y - p.h },
		bottom: { x, y: target.y + target.h }
	}[edge];
	const next = { ...p, ...pos };
	const inside = next.x >= 0 && next.y >= 0 && next.x + next.w <= rowUnits;
	const others = layout.filter((o) => o.moduleId !== p.moduleId);
	return { target: next, ok: inside && collisions(others, next).length === 0 };
}

/**
 * Keyboard: `moved` (a module or a whole group) shifted by `dx`, `dy` half-cells, or the one module grown
 * by `dw`, `dh` (not below `min`). `ok` is false when it would leave the row or land on another module.
 */
export function nudge(
	layout: Placement[],
	moved: Placement[],
	d: { dx?: number; dy?: number; dw?: number; dh?: number },
	rowUnits: number,
	min = { w: 1, h: 1 }
): { targets: Placement[]; ok: boolean } {
	const ids = new Set(moved.map((p) => p.moduleId));
	const others = layout.filter((o) => !ids.has(o.moduleId));
	const targets = moved.map((p) => ({
		...p,
		x: p.x + (d.dx ?? 0),
		y: p.y + (d.dy ?? 0),
		w: Math.max(min.w, p.w + (d.dw ?? 0)),
		h: Math.max(min.h, p.h + (d.dh ?? 0))
	}));
	const changed = targets.some((t, i) => (['x', 'y', 'w', 'h'] as const).some((k) => t[k] !== moved[i]![k]));
	const ok = changed && targets.every((p) => p.x >= 0 && p.y >= 0 && p.x + p.w <= rowUnits && collisions(others, p).length === 0);
	return { targets, ok };
}

/** The smallest rectangle around `ps`. */
export function bounds(ps: Rect[]): Rect {
	const x = Math.min(...ps.map((p) => p.x)), y = Math.min(...ps.map((p) => p.y));
	return { x, y, w: Math.max(...ps.map((p) => p.x + p.w)) - x, h: Math.max(...ps.map((p) => p.y + p.h)) - y };
}

/**
 * Where the modules `moved` (one module, or a whole group keeping its shape) go when merged onto `edge` of
 * `target`: their outline is placed like a single module (see mergePlacement, `at` is its live top-left).
 * `ok` is false when any of them would be outside the row or on another module, or none would touch the target.
 */
export function mergeGroup(
	layout: Placement[],
	moved: Placement[],
	target: Placement,
	edge: Edge,
	rowUnits: number,
	at?: { x: number; y: number }
): { targets: Placement[]; ok: boolean } {
	const ids = new Set(moved.map((p) => p.moduleId));
	const others = layout.filter((o) => !ids.has(o.moduleId));
	const box = bounds(moved);
	const spot = mergePlacement(others, { ...box, moduleId: '' }, target, edge, rowUnits, at).target;
	const targets = moved.map((p) => ({ ...p, x: p.x + spot.x - box.x, y: p.y + spot.y - box.y }));
	const ok =
		targets.every((p) => p.x >= 0 && p.y >= 0 && p.x + p.w <= rowUnits && collisions(others, p).length === 0) &&
		targets.some((p) => touches(p, target));
	return { targets, ok };
}

/** True if two rectangles share part of an edge (a corner alone does not count). */
export function touches(a: Rect, b: Rect): boolean {
	const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
	const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
	return ((a.x + a.w === b.x || b.x + b.w === a.x) && overlapY > 0) || ((a.y + a.h === b.y || b.y + b.h === a.y) && overlapX > 0);
}

/** Put modules a and b in the same group, joining their existing groups if they have them. */
export function joinGroup(groups: Group[], a: string, b: string, newId: string): Group[] {
	const ga = groups.find((g) => g.memberIds.includes(a));
	const gb = groups.find((g) => g.memberIds.includes(b));
	if (ga && ga === gb) return groups;
	const rest = groups.filter((g) => g !== ga && g !== gb);
	const members = [...new Set([...(ga?.memberIds ?? [a]), ...(gb?.memberIds ?? [b])])];
	return [...rest, { ...(ga ?? gb ?? { id: newId }), memberIds: members }];
}

/**
 * Keep groups valid after modules move or leave: a member that no longer touches any other member
 * leaves its group, and groups with fewer than two members disappear.
 * ponytail: a group split into two touching halves stays one group; split it if that ever matters
 */
export function pruneGroups(groups: Group[], layout: Placement[]): Group[] {
	const at = new Map(layout.map((p) => [p.moduleId, p]));
	return groups
		.map((g) => {
			let ids = g.memberIds.filter((id) => at.has(id));
			for (let changed = true; changed; ) {
				const keep = ids.filter((id) => ids.some((o) => o !== id && touches(at.get(id)!, at.get(o)!)));
				changed = keep.length !== ids.length;
				ids = keep;
			}
			return { ...g, memberIds: ids };
		})
		.filter((g) => g.memberIds.length >= 2);
}

/** Take one module out of its group (press and hold). The rest must still pass pruneGroups. */
export function leaveGroup(groups: Group[], id: string): Group[] {
	return groups.map((g) => ({ ...g, memberIds: g.memberIds.filter((m) => m !== id) })).filter((g) => g.memberIds.length >= 2);
}

/** Screen widths (px) where the dashboard switches layout: phone below 640, tablet below 1024, desktop above; ultrawide
 * from 2400, only when turned on in Settings (owner, 2026-11-11: a 2560 px laptop is not an ultrawide screen). */
export const BREAKPOINTS = { md: 640, lg: 1024, xl: 2400 };

/** Which layout a screen of `widthPx` shows. */
export function breakpointFor(widthPx: number, ultrawide = false): keyof Layouts {
	return ultrawide && widthPx >= BREAKPOINTS.xl ? 'xl' : widthPx >= BREAKPOINTS.lg ? 'lg' : widthPx >= BREAKPOINTS.md ? 'md' : 'sm';
}

/** The member a group's title tab sits on: the top-most, then left-most, member in `layout`. */
export function titleAnchor(g: Group, layout: Placement[]): Placement | undefined {
	return layout.filter((p) => g.memberIds.includes(p.moduleId)).sort((a, b) => a.y - b.y || a.x - b.x)[0];
}

/** The first free spot for a w x h module, reading left to right, then row by row. */
export function firstFree(layout: Placement[], w: number, h: number, rowUnits: number): { x: number; y: number } {
	const width = Math.min(w, rowUnits);
	for (let y = 0; ; y++)
		for (let x = 0; x + width <= rowUnits; x++)
			if (!collisions(layout, { moduleId: '', x, y, w: width, h }).length) return { x, y };
}

/**
 * Flow (owner's call, 2026-10-01): a folder whose tiles arrange themselves. In reading order, tiles fill rows
 * left to right and wrap; a break tile (a Text, used as a section heading) starts a new row, takes the whole
 * row, and gets FLOW_SPACE above it (none at the very top). Sizes are kept, widths capped to the row.
 * `moved`: a tile being dragged, put into the order where its centre (`x`, `y`, half-cells) is: after every
 * tile in a row above, and after tiles on its row whose middle is left of it.
 */
export const FLOW_SPACE = 1;
export function flow(placements: Placement[], rowUnits: number, isBreak: (id: string) => boolean, moved?: { id: string; x: number; y: number }): Placement[] {
	const order = [...placements].sort((a, b) => a.y - b.y || a.x - b.x);
	if (moved) {
		const i = order.findIndex((p) => p.moduleId === moved.id);
		if (i >= 0) {
			const [m] = order.splice(i, 1);
			const before = order.filter((o) => moved.y >= o.y + o.h || (moved.y >= o.y && o.x + o.w / 2 <= moved.x)).length;
			order.splice(before, 0, m!);
		}
	}
	const out: Placement[] = [];
	let x = 0, y = 0, rowH = 0;
	for (const p of order) {
		if (isBreak(p.moduleId)) {
			if (x > 0) y += rowH;
			if (out.length) y += FLOW_SPACE;
			out.push({ ...p, x: 0, y, w: rowUnits });
			y += p.h;
			x = rowH = 0;
			continue;
		}
		const w = Math.min(p.w, rowUnits);
		if (x + w > rowUnits) (y += rowH), (x = rowH = 0);
		out.push({ ...p, x, y, w });
		x += w;
		rowH = Math.max(rowH, p.h);
	}
	return out;
}

/** How long (ms) a dragged module must rest before a drop arms (owner's call, 2026-10-04): against another
 * module's edge before it snaps into a group, or over a folder's middle before it goes in. */
export const GROUP_DWELL = 600;
export const FOLDER_DWELL = 300;
