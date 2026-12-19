import { describe, expect, it } from 'vitest';
import { flow, FLOW_SPACE, breakpointFor, clamp, firstFree, freeSpot, glideLeft, smooth, titleAnchor, collisions, dropIntent, generateLayout, phoneColumn, repairLayout, joinGroup, leaveGroup, mergeGroup, bounds, nudge, mergePlacement, moveTarget, overlaps, pruneGroups, resizeTarget, ROW_UNITS, snap, touches } from './layout';

const p = (moduleId: string, x: number, y: number, w = 2, h = 2) => ({ moduleId, x, y, w, h });

describe('overlaps', () => {
	it('detects shared area', () => {
		expect(overlaps(p('a', 0, 0), p('b', 1, 1))).toBe(true);
		expect(overlaps(p('a', 0, 0, 4, 4), p('b', 1, 1, 1, 1))).toBe(true); // contained
	});

	it('treats touching edges and corners as free', () => {
		expect(overlaps(p('a', 0, 0), p('b', 2, 0))).toBe(false);
		expect(overlaps(p('a', 0, 0), p('b', 0, 2))).toBe(false);
		expect(overlaps(p('a', 0, 0), p('b', 2, 2))).toBe(false);
	});
});

describe('collisions', () => {
	const layout = [p('a', 0, 0), p('b', 4, 0), p('c', 0, 4)];

	it('lists every module the placement would overlap', () => {
		expect(collisions(layout, p('x', 1, 1, 4, 4)).map((o) => o.moduleId)).toEqual(['a', 'b', 'c']);
	});

	it('ignores the module itself and allows gaps', () => {
		expect(collisions(layout, p('a', 1, 0))).toEqual([]);
		expect(collisions(layout, p('x', 10, 10))).toEqual([]);
	});
});

describe('snap', () => {
	it('rounds pixels to the nearest half-cell', () => {
		expect(snap(0, 40)).toBe(0);
		expect(snap(19, 40)).toBe(0);
		expect(snap(20, 40)).toBe(1);
		expect(snap(95, 40)).toBe(2);
	});
});

describe('clamp', () => {
	it('keeps placements inside the row', () => {
		expect(clamp(p('a', -3, -1), ROW_UNITS.lg)).toEqual(p('a', 0, 0));
		expect(clamp(p('a', 47, 0), ROW_UNITS.lg)).toEqual(p('a', 46, 0));
		expect(clamp(p('a', 5, 0, 30, 2), ROW_UNITS.sm)).toEqual(p('a', 0, 0, 12, 2));
	});

	it('leaves valid placements alone', () => {
		expect(clamp(p('a', 10, 20), ROW_UNITS.lg)).toEqual(p('a', 10, 20));
	});
});

describe('freeSpot', () => {
	const want = { x: 4, y: 4, w: 4, h: 4 };
	it('uses the spot asked for when it is free', () => {
		expect(freeSpot([p('a', 20, 20, 4, 4)], want, ROW_UNITS.lg)).toEqual(want);
	});

	it('goes straight down until the module fits', () => {
		// A module at y 2–8 covers the spot asked for; the first clear row below it is 8.
		expect(freeSpot([p('a', 4, 2, 4, 6)], want, ROW_UNITS.lg)).toEqual({ x: 4, y: 8, w: 4, h: 4 });
	});

	it('passes several modules in the way, and keeps the one asked for untouched', () => {
		const taken = [p('a', 4, 2, 4, 6), p('b', 2, 8, 8, 2)];
		const asked = { ...want };
		expect(freeSpot(taken, asked, ROW_UNITS.lg)).toEqual({ x: 4, y: 10, w: 4, h: 4 });
		expect(asked).toEqual(want);
	});

	it('comes back inside the row first', () => {
		expect(freeSpot([], { x: 11, y: 0, w: 4, h: 4 }, ROW_UNITS.sm)).toEqual({ x: 8, y: 0, w: 4, h: 4 });
	});
});

describe('generateLayout', () => {
	// Desktop: full-width module, then three modules in a row with gaps, then one below.
	const desktop = [
		p('d', 0, 6),
		p('wide', 0, 0, 48, 2),
		p('a', 0, 2, 10, 4),
		p('b', 20, 2, 10, 4),
		p('c', 40, 2, 2, 2)
	];

	for (const bp of ['md', 'sm'] as const) {
		const row = ROW_UNITS[bp];
		const out = generateLayout(desktop, row);

		it(`${bp}: keeps every module, inside the row, with no overlaps`, () => {
			expect(out).toHaveLength(desktop.length);
			for (const o of out) {
				expect(o.x + o.w).toBeLessThanOrEqual(row);
				expect(collisions(out, o)).toEqual([]);
			}
		});

		it(`${bp}: keeps desktop reading order`, () => {
			const order = [...out].sort((a, b) => a.y - b.y || a.x - b.x).map((o) => o.moduleId);
			expect(order).toEqual(['wide', 'a', 'b', 'c', 'd']);
		});
	}

	it('caps width to the row and keeps height', () => {
		const [header] = generateLayout(desktop, ROW_UNITS.sm);
		expect(header).toEqual(p('wide', 0, 0, 12, 2));
	});

	it('flows modules side by side when they fit', () => {
		expect(generateLayout(desktop, ROW_UNITS.md)).toEqual([
			p('wide', 0, 0, 24, 2),
			p('a', 0, 2, 10, 4),
			p('b', 10, 2, 10, 4),
			p('c', 20, 2, 2, 2),
			p('d', 22, 2)
		]);
	});

	it('does not reorder a small module into an earlier gap', () => {
		// 'big' leaves a gap on row 0 at x=10..11; 'small' comes after 'wide' in reading order.
		const out = generateLayout([p('big', 0, 0, 10, 2), p('wide', 0, 2, 12, 2), p('small', 0, 4)], 12);
		expect(out.find((o) => o.moduleId === 'small')).toEqual(p('small', 0, 4));
	});
});

describe('moveTarget', () => {
	const layout = [p('a', 0, 0), p('b', 4, 0)];
	const unit = 40;

	it('snaps a pixel drag to half-cells', () => {
		expect(moveTarget(layout, [layout[0]!], 95, 41, unit, 48)).toEqual({ targets: [p('a', 2, 1)], ok: true });
	});

	it('refuses a spot that overlaps another module', () => {
		expect(moveTarget(layout, [layout[0]!], 3 * unit, 0, unit, 48).ok).toBe(false);
	});

	it('allows touching and keeps the module inside the row', () => {
		expect(moveTarget(layout, [layout[0]!], 2 * unit, 0, unit, 48)).toEqual({ targets: [p('a', 2, 0)], ok: true });
		expect(moveTarget(layout, [layout[1]!], 9999, -9999, unit, 48).targets).toEqual([p('b', 46, 0)]);
	});

	it('moves a group as one, without colliding with itself', () => {
		const group = [p('a', 0, 0), p('b', 2, 0)];
		expect(moveTarget([...group, p('c', 10, 0)], group, 4 * unit, 2 * unit, unit, 48)).toEqual({
			targets: [p('a', 4, 2), p('b', 6, 2)],
			ok: true
		});
		// The whole group stops at the row edge, keeping its shape.
		expect(moveTarget(group, group, 9999, 0, unit, 48).targets).toEqual([p('a', 44, 0), p('b', 46, 0)]);
		expect(moveTarget([...group, p('c', 10, 0)], group, 8 * unit, 0, unit, 48).ok).toBe(false); // b onto c
	});
});

describe('resizeTarget', () => {
	const layout = [p('a', 0, 0), p('b', 4, 0)];
	const unit = 40;

	it('snaps a corner drag to half-cells', () => {
		expect(resizeTarget(layout, layout[0]!, 41, 95, unit, 48)).toEqual({ target: p('a', 0, 0, 3, 4), ok: true });
	});

	it('never shrinks below 1 half-cell, or below the module\'s own minimum', () => {
		expect(resizeTarget(layout, layout[0]!, -9999, -9999, unit, 48).target).toEqual(p('a', 0, 0, 1, 1));
		expect(resizeTarget(layout, layout[0]!, -9999, -9999, unit, 48, { w: 2, h: 1 }).target).toEqual(p('a', 0, 0, 2, 1));
	});

	it('stops at the row edge and refuses overlaps', () => {
		expect(resizeTarget(layout, layout[1]!, 9999, 0, unit, 48).target.w).toBe(44);
		expect(resizeTarget(layout, layout[0]!, 3 * unit, 0, unit, 48).ok).toBe(false); // into 'b'
		expect(resizeTarget(layout, layout[0]!, 2 * unit, 0, unit, 48).ok).toBe(true); // touching 'b'
	});
});

describe('dropIntent', () => {
	const layout = [p('t', 10, 10, 4, 4), p('x', 20, 10)];
	it('folder when the dragged centre is over the middle of a module', () => {
		expect(dropIntent(layout, { x: 11, y: 11, w: 2, h: 2 })).toEqual({ id: 't', zone: 'center' });
	});
	it('a target one cell thin is middle across its whole thickness (a thin bar)', () => {
		const thin = [p('bar', 10, 10, 14, 2)];
		// A 4x4 module, pointer just inside the bar's top edge: into it, not merged on top.
		expect(dropIntent(thin, { x: 15, y: 8.4, w: 4, h: 4 }, { x: 17, y: 10.2 })).toEqual({ id: 'bar', zone: 'center' });
		// Pointer above the bar: merged on top, as before.
		expect(dropIntent(thin, { x: 15, y: 7, w: 4, h: 4 }, { x: 17, y: 9 })).toEqual({ id: 'bar', zone: 'top' });
	});
	it('merge on the side where it only partly overlaps', () => {
		expect(dropIntent(layout, { x: 13, y: 11, w: 2, h: 2 })).toEqual({ id: 't', zone: 'right' });
		expect(dropIntent(layout, { x: 8.5, y: 11, w: 2, h: 2 })).toEqual({ id: 't', zone: 'left' });
		expect(dropIntent(layout, { x: 11, y: 8.6, w: 2, h: 2 })).toEqual({ id: 't', zone: 'top' });
		expect(dropIntent(layout, { x: 11, y: 13.2, w: 2, h: 2 })).toEqual({ id: 't', zone: 'bottom' });
	});
	it('a module bigger than the target: the pointer over its middle means folder', () => {
		const big = { x: 7, y: 9, w: 8, h: 4 }; // centre (11, 11) is in t's middle, but try a pointer case
		expect(dropIntent(layout, { ...big, x: 5 }, { x: 12, y: 12 })).toEqual({ id: 't', zone: 'center' });
		expect(dropIntent(layout, { ...big, x: 5 })?.zone).not.toBe('center'); // without the pointer: an edge

		// Even when the dragged module overlaps another module more.
		expect(dropIntent(layout, { x: 11, y: 10, w: 12, h: 2 }, { x: 12, y: 12 })).toEqual({ id: 't', zone: 'center' });
	});

	it('nothing when it only sits next to a module', () => {
		expect(dropIntent(layout, { x: 14, y: 10, w: 2, h: 2 })).toBeNull();
	});
	it('picks the module it overlaps most', () => {
		expect(dropIntent(layout, { x: 13.8, y: 10, w: 7, h: 2 })?.id).toBe('x'); // 0.4 over t, 1.6 over x
	});
});

describe('mergePlacement', () => {
	const target = p('t', 10, 10, 4, 4);
	const a = p('a', 0, 0);
	it('puts the module against the chosen edge', () => {
		expect(mergePlacement([target, a], a, target, 'left', 48)).toEqual({ target: p('a', 8, 10), ok: true });
		expect(mergePlacement([target, a], a, target, 'right', 48).target).toEqual(p('a', 14, 10));
		expect(mergePlacement([target, a], a, target, 'top', 48).target).toEqual(p('a', 10, 8));
		expect(mergePlacement([target, a], a, target, 'bottom', 48).target).toEqual(p('a', 10, 14));
	});
	it('lands where it was dragged along the edge, still sharing it', () => {
		// A 2 x 2 dragged to the lower right of a 4 x 4: lines up with the bottom, not the top.
		expect(mergePlacement([target, a], a, target, 'right', 48, { x: 14.3, y: 12.2 }).target).toEqual(p('a', 14, 12));
		// Past the end of the side: stays on it.
		expect(mergePlacement([target, a], a, target, 'right', 48, { x: 14.3, y: 20 }).target).toEqual(p('a', 14, 12));
		expect(mergePlacement([target, a], a, target, 'top', 48, { x: 11.6, y: 7.5 }).target).toEqual(p('a', 12, 8));
		expect(mergePlacement([target, a], a, target, 'bottom', 48, { x: 5, y: 14 }).target).toEqual(p('a', 10, 14));
	});

	it('refuses a taken or out-of-grid spot', () => {
		expect(mergePlacement([target, a, p('x', 14, 10)], a, target, 'right', 48).ok).toBe(false);
		expect(mergePlacement([p('t', 0, 0, 4, 4), a], a, p('t', 0, 0, 4, 4), 'left', 48).ok).toBe(false);
	});
});

describe('groups', () => {
	it('touching means sharing part of an edge', () => {
		expect(touches(p('a', 0, 0), p('b', 2, 1))).toBe(true);
		expect(touches(p('a', 0, 0), p('b', 2, 2))).toBe(false); // corner only
		expect(touches(p('a', 0, 0), p('b', 3, 0))).toBe(false); // gap
	});

	it('joins modules into one group, merging existing groups', () => {
		let g = joinGroup([], 'a', 'b', 'g1');
		expect(g).toEqual([{ id: 'g1', memberIds: ['a', 'b'] }]);
		g = joinGroup(g, 'c', 'b', 'g2');
		expect(g).toEqual([{ id: 'g1', memberIds: ['c', 'a', 'b'] }]);
		g = joinGroup([...g, { id: 'g3', memberIds: ['x', 'y'] }], 'a', 'x', 'g4');
		expect(g[0]!.memberIds.sort()).toEqual(['a', 'b', 'c', 'x', 'y']);
	});

	it('a module can leave its group; a group of one disappears', () => {
		expect(leaveGroup([{ id: 'g', memberIds: ['a', 'b', 'c'] }], 'b')).toEqual([{ id: 'g', memberIds: ['a', 'c'] }]);
		expect(leaveGroup([{ id: 'g', memberIds: ['a', 'b'] }], 'b')).toEqual([]);
	});

	it('drops members that no longer touch, and groups that get too small', () => {
		const groups = [{ id: 'g', memberIds: ['a', 'b', 'c'] }];
		expect(pruneGroups(groups, [p('a', 0, 0), p('b', 2, 0), p('c', 10, 10)])).toEqual([{ id: 'g', memberIds: ['a', 'b'] }]);
		expect(pruneGroups(groups, [p('a', 0, 0), p('b', 5, 0), p('c', 10, 10)])).toEqual([]);
	});
});

describe('breakpointFor', () => {
	it('phone below 640 px, tablet below 1024 px, desktop from 1024 px', () => {
		expect(breakpointFor(375)).toBe('sm');
		expect(breakpointFor(639)).toBe('sm');
		expect(breakpointFor(640)).toBe('md');
		expect(breakpointFor(1023)).toBe('md');
		expect(breakpointFor(1024)).toBe('lg');
		expect(breakpointFor(1920)).toBe('lg');
	});
});

describe('titleAnchor', () => {
	it('is the top-most, then left-most, member', () => {
		const layout = [p('a', 4, 2), p('b', 2, 2), p('c', 0, 4), p('x', 0, 0)];
		expect(titleAnchor({ id: 'g', memberIds: ['a', 'b', 'c'] }, layout)?.moduleId).toBe('b');
	});
});

describe('firstFree', () => {
	it('fills left to right, then the next row', () => {
		expect(firstFree([], 2, 2, 24)).toEqual({ x: 0, y: 0 });
		expect(firstFree([p('a', 0, 0), p('b', 2, 0)], 2, 2, 24)).toEqual({ x: 4, y: 0 });
		expect(firstFree([p('a', 0, 0, 24, 2)], 2, 2, 24)).toEqual({ x: 0, y: 2 });
	});
});

describe('mergeGroup', () => {
	const t = { moduleId: 't', x: 10, y: 10, w: 4, h: 4 };
	it('one module goes where mergePlacement puts it', () => {
		const m = { moduleId: 'm', x: 0, y: 0, w: 2, h: 2 };
		expect(mergeGroup([t, m], [m], t, 'right', 48, { x: 14, y: 11 })).toEqual({ targets: [{ ...m, x: 14, y: 11 }], ok: true });
	});
	it('a group keeps its shape and lands against the edge', () => {
		const a = { moduleId: 'a', x: 0, y: 0, w: 2, h: 2 }, b = { moduleId: 'b', x: 2, y: 0, w: 2, h: 2 };
		const r = mergeGroup([t, a, b], [a, b], t, 'bottom', 48, { x: 10, y: 14 });
		expect(r.ok).toBe(true);
		expect(r.targets).toEqual([{ ...a, x: 10, y: 14 }, { ...b, x: 12, y: 14 }]);
	});
	it('is refused when a member would land on another module', () => {
		const a = { moduleId: 'a', x: 0, y: 0, w: 2, h: 2 }, b = { moduleId: 'b', x: 2, y: 0, w: 2, h: 2 };
		const other = { moduleId: 'o', x: 12, y: 14, w: 2, h: 2 };
		expect(mergeGroup([t, a, b, other], [a, b], t, 'bottom', 48, { x: 10, y: 14 }).ok).toBe(false);
	});
	it('is refused when no member would touch the target (an L-shaped group can miss it)', () => {
		// L shape: a on top, c below it, d right of c; the top-right corner of the outline is empty.
		const a = { moduleId: 'a', x: 0, y: 0, w: 2, h: 2 }, c = { moduleId: 'c', x: 0, y: 2, w: 2, h: 2 }, d = { moduleId: 'd', x: 2, y: 2, w: 2, h: 2 };
		const small = { moduleId: 's', x: 10, y: 10, w: 2, h: 2 };
		expect(mergeGroup([small, a, c, d], [a, c, d], small, 'left', 48, { x: 6, y: 8 }).ok).toBe(true); // d touches it
		expect(mergeGroup([small, a, c, d], [a, c, d], small, 'left', 48, { x: 6, y: 10 }).ok).toBe(false); // only the empty corner does
	});
	it('bounds is the outline around rectangles', () => {
		expect(bounds([{ x: 1, y: 2, w: 2, h: 2 }, { x: 4, y: 0, w: 1, h: 1 }])).toEqual({ x: 1, y: 0, w: 4, h: 4 });
	});
});

describe('generateLayout with groups', () => {
	const p = (moduleId: string, x: number, y: number, w = 4, h = 2) => ({ moduleId, x, y, w, h });
	// Desktop: a, then a group of b above c on the right, and x under a.
	const lg = [p('a', 0, 0), p('b', 20, 0), p('x', 0, 2), p('c', 20, 2)];
	it('without groups, reading order can pull group members apart', () => {
		const out = generateLayout(lg, 12);
		const b = out.find((o) => o.moduleId === 'b')!, c = out.find((o) => o.moduleId === 'c')!;
		expect(touches(b, c)).toBe(false);
	});
	it('a group moves as one block, keeping its shape', () => {
		const out = generateLayout(lg, 12, [{ id: 'g', memberIds: ['b', 'c'] }]);
		const b = out.find((o) => o.moduleId === 'b')!, c = out.find((o) => o.moduleId === 'c')!;
		expect(c).toEqual({ ...b, moduleId: 'c', y: b.y + 2 }); // still stacked
		expect(collisions(out, out[0]!).length).toBe(0);
		expect(out).toHaveLength(4);
	});
	it('a group wider than the row is laid out module by module', () => {
		const wide = [p('a', 0, 0, 8), p('b', 8, 0, 8)];
		expect(generateLayout(wide, 12, [{ id: 'g', memberIds: ['a', 'b'] }]).map((o) => [o.x, o.y])).toEqual([[0, 0], [0, 2]]);
	});
});

describe('nudge (keyboard)', () => {
	const p = (moduleId: string, x: number, y: number, w = 2, h = 2) => ({ moduleId, x, y, w, h });
	it('moves a module or a whole group by half-cells', () => {
		expect(nudge([p('a', 0, 0), p('b', 10, 0)], [p('a', 0, 0)], { dx: 1 }, 48)).toEqual({ targets: [p('a', 1, 0)], ok: true });
		expect(nudge([p('a', 0, 0), p('b', 2, 0)], [p('a', 0, 0), p('b', 2, 0)], { dy: 1 }, 48).targets).toEqual([p('a', 0, 1), p('b', 2, 1)]);
	});
	it('refuses leaving the row or landing on another module', () => {
		expect(nudge([p('a', 0, 0)], [p('a', 0, 0)], { dx: -1 }, 48).ok).toBe(false);
		expect(nudge([p('a', 46, 0)], [p('a', 46, 0)], { dx: 1 }, 48).ok).toBe(false);
		expect(nudge([p('a', 0, 0), p('b', 2, 0)], [p('a', 0, 0)], { dx: 1 }, 48).ok).toBe(false);
	});
	it('resizes, not below the minimum size', () => {
		expect(nudge([p('a', 0, 0)], [p('a', 0, 0)], { dw: 1 }, 48).targets).toEqual([p('a', 0, 0, 3, 2)]);
		expect(nudge([p('a', 0, 0, 1, 1)], [p('a', 0, 0, 1, 1)], { dw: -1 }, 48).ok).toBe(false); // already the smallest
	});
});

describe('flow', () => {
	const isText = (id: string) => id.startsWith('t');
	const at = (ps: ReturnType<typeof p>[], id: string) => ps.find((p) => p.moduleId === id)!;
	// Two sections: 'ta' with 3 tiles, 'tb' with 1, in a row of 8 half-cells (two 4-wide tiles per row).
	const layout = [p('ta', 0, 0, 8, 2), p('a1', 0, 2, 4, 4), p('a2', 4, 2, 4, 4), p('a3', 0, 6, 4, 4), p('tb', 0, 11, 8, 2), p('b1', 0, 13, 4, 4)];
	it('packs tiles in rows; a Text starts a new full row with a little space above', () => {
		expect(flow(layout, 8, isText)).toEqual(layout); // already packed: unchanged
		const gappy = layout.map((o) => (o.moduleId === 'a3' ? { ...o, y: 8 } : o.moduleId === 'b1' ? { ...o, x: 4, y: 20 } : o));
		expect(flow(gappy, 8, isText)).toEqual(layout);
	});
	it('a dragged tile goes where its centre is, and the rest make room', () => {
		// a3 dropped between a1 and a2 (centre on the first row, just right of a1's middle).
		const out = flow(layout, 8, isText, { id: 'a3', x: 3, y: 4 });
		expect([at(out, 'a1'), at(out, 'a3'), at(out, 'a2')].map((o) => [o.x, o.y])).toEqual([[0, 2], [4, 2], [0, 6]]);
		// b1 dropped into the first section, after a3: section two moves down by itself.
		const more = flow(layout, 8, isText, { id: 'b1', x: 7, y: 8 });
		expect(at(more, 'b1')).toMatchObject({ x: 4, y: 6 });
		expect(at(more, 'tb').y).toBe(11);
		// Dropped just above a heading: the end of the section before it.
		const last = flow(layout, 8, isText, { id: 'a1', x: 1, y: 10.5 });
		expect([at(last, 'a2'), at(last, 'a3'), at(last, 'a1')].map((o) => [o.x, o.y])).toEqual([[0, 2], [4, 2], [0, 6]]);
	});
	it('a short row stays short: the next heading starts below it', () => {
		const out = flow([p('ta', 0, 0, 8, 2), p('a1', 0, 2, 4, 4), p('tb', 0, 20, 8, 2)], 8, isText);
		expect(at(out, 'tb').y).toBe(2 + 4 + FLOW_SPACE);
	});
});

describe('repairLayout (a stored tablet or phone layout)', () => {
	const desktop = [p('a', 0, 0), p('b', 2, 0), p('c', 4, 0), p('d', 0, 2, 20, 2)];
	it('leaves a whole one alone', () => {
		const stored = [p('a', 0, 0), p('b', 2, 0), p('c', 4, 0), p('d', 0, 2, 12, 2)];
		expect(repairLayout(stored, desktop, 12)).toBe(stored);
	});
	it('moves overlapping ones down, drops empty rows on top and gone modules, adds missing ones below', () => {
		const stored = [p('a', 0, 40), p('b', 0, 40), p('gone', 4, 40)];
		expect(repairLayout(stored, desktop, 12)).toEqual([p('a', 0, 0), p('b', 0, 2), p('c', 0, 4), p('d', 0, 6, 12, 2)]);
	});
	it('keeps every module inside the row', () => {
		expect(repairLayout([p('d', 4, 0, 20, 2), p('a', 0, 2), p('b', 2, 2), p('c', 4, 2)], desktop, 12)[0]).toEqual(p('d', 0, 0, 12, 2));
	});
});

describe('ultrawide', () => {
	it('is from 2400 px, 32 columns', () => {
		expect([breakpointFor(2399, true), breakpointFor(2400, true), breakpointFor(3440, true)]).toEqual(['lg', 'xl', 'xl']);
		// Off (the default): a wide screen keeps the desktop layout, filling the width.
		expect([breakpointFor(2560), breakpointFor(3440)]).toEqual(['lg', 'lg']);
		expect(ROW_UNITS.xl).toBe(64);
	});
});

describe('smooth and glideLeft', () => {
	it('eases from 0 to 1 through the middle', () => {
		expect([smooth(0), smooth(0.5), smooth(1)]).toEqual([0, 0.5, 1]);
	});
	it('shrinks the distance left and ends with null', () => {
		const s = { at: 100, dx: 4, dy: -2 };
		expect(glideLeft(s, 100, 180)).toEqual([4, -2]);
		expect(glideLeft(s, 190, 180)).toEqual([2, -1]);
		expect(glideLeft(s, 280, 180)).toBeNull();
		expect(glideLeft(s, 999, 180)).toBeNull();
	});
});

describe('phoneColumn', () => {
	it('stacks units in order, each as wide as the row, height in step', () => {
		const out = phoneColumn([[p('clock', 30, 0, 8, 8)], [p('a', 0, 0, 4, 4), p('b', 4, 0, 4, 4)]], 12); // a group of small ones stays a group
		expect(out).toEqual([p('clock', 0, 0, 12, 12), p('a', 0, 12, 6, 6), p('b', 6, 12, 6, 6)]);
	});

	it('puts small modules three to a row, a quarter of the row each, a half-cell apart, the row centred', () => {
		const out = phoneColumn([[p('a', 0, 0, 4, 4)], [p('b', 9, 9, 2, 2)], [p('c', 0, 0, 4, 2)], [p('d', 0, 0, 4, 4)], [p('big', 0, 0, 12, 4)]], 12);
		expect(out).toEqual([p('a', 0.5, 0, 3, 3), p('b', 4.5, 0, 3, 3), p('c', 8.5, 0, 3, 2), p('d', 4.5, 3, 3, 3), p('big', 0, 6, 12, 4)]);
		const two = phoneColumn([[p('plus', 0, 0, 2, 2)], [p('help', 0, 0, 2, 2)]], 12);
		expect(two.map((o) => o.x)).toEqual([2.5, 6.5]); // two in the middle, not at the left
	});

	it('lets a module wider than the row keep part of its height (the square root of the narrowing)', () => {
		expect(phoneColumn([[p('feed', 0, 0, 24, 20)]], 12)).toEqual([p('feed', 0, 0, 12, 14)]);
		expect(phoneColumn([[p('note', 0, 0, 6, 4)]], 12)).toEqual([p('note', 0, 0, 12, 8)]); // widened: its shape kept
	});

	it('lays a group wider than the row out again, members still touching', () => {
		const icons = [0, 4, 8, 12, 16].map((x, i) => p(`i${i}`, x, 0, 4, 4));
		const out = phoneColumn([icons], 12);
		expect(out.every((o) => o.x + o.w <= 12)).toBe(true);
		expect(bounds(out)).toEqual({ x: 0, y: 0, w: 12, h: 8 });
		expect(out.some((a, i) => out.some((b, j) => i < j && overlaps(a, b)))).toBe(false);
	});
});
