import { describe, expect, it } from 'vitest';
import { blank, fillD, nearDot, straighten, mirrors, readDrawings, shapesSvg, strokeD, toSvg, type Stroke } from './sketch';
import { fitCols, widen, xExtent, blankIcon, oneColour, pixel, readIcons } from './sketch';

const stroke = (segs: Stroke['segs']): Stroke => ({ kind: 'stroke', from: [2, 8], segs, colour: '#F5C518', width: 0.5, cap: 'round' });

describe('sketch', () => {
	it('draws lines, arcs both ways and curves from dot to dot', () => {
		expect(strokeD(stroke([{ kind: 'line', to: [2, 4] }, { kind: 'arc', to: [6, 0] }, { kind: 'arcr', to: [10, 4] }]))).toBe('M2 8L2 4A4 4 0 0 1 6 0A4 4 0 0 0 10 4');
		expect(strokeD(stroke([{ kind: 'arc', to: [6, 8] }]))).toBe('M2 8L6 8'); // same row: straight
		expect(strokeD(stroke([{ kind: 'curve', c: [4, 2], to: [6, 8] }]))).toBe('M2 8Q4 2 6 8');
	});

	it('draws a filled cell part as its triangle', () => {
		expect(fillD({ kind: 'fill', cell: [3, 1], part: 'tr', colour: '#000' })).toBe('M3 1L4 1L4 2Z');
	});

	it('mirrors across the middle, and writes SVG with fills under strokes', () => {
		const d = { ...blank(8, 8), mirror: 'xy' as const, shapes: [stroke([{ kind: 'line', to: [2, 4] }]), { kind: 'fill' as const, cell: [0, 0] as [number, number], part: 'full' as const, colour: '#111111' }] };
		expect(mirrors(d)).toEqual(['', 'translate(8 0) scale(-1 1)', 'translate(0 8) scale(1 -1)', 'translate(8 8) scale(-1 -1)']);
		const svg = shapesSvg(d);
		expect(svg.indexOf('fill="#111111"')).toBeLessThan(svg.indexOf('stroke="#F5C518"'));
		expect(svg.match(/<g transform/g)).toHaveLength(3);
		expect(toSvg(blank(16, 8), 512)).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 8" width="512" height="256"></svg>');
	});

	it('reads stored drawings safely', () => {
		expect(readDrawings('nope')).toEqual([blank()]);
		expect(readDrawings('[{"cols":8,"rows":8,"shapes":[]},{"x":1}]')).toEqual([{ cols: 8, rows: 8, mirror: 'none', shapes: [] }]);
	});
	it('free draw: the dot the pointer comes close to, and straight runs joined', () => {
		expect(nearDot([3.2, 4.1], 16, 16)).toEqual([3, 4]);
		expect(nearDot([3.5, 4.5], 16, 16)).toBeNull(); // between dots: none
		expect(nearDot([-1, 2], 16, 16)).toBeNull();
		const line = (to: [number, number]) => ({ kind: 'line' as const, to });
		const s = straighten(stroke([line([3, 8]), line([4, 8]), line([5, 8]), line([6, 7]), line([7, 6]), line([7, 9])]));
		expect(s.segs.map((x) => x.to)).toEqual([[5, 8], [7, 6], [7, 9]]); // along the row, up the diagonal, then down
		expect(straighten(stroke([line([4, 8]), line([2, 8])])).segs).toHaveLength(2); // back the same way stays two
	});
});

describe('Dotshape: Shapes', () => {
	const block = (o: Partial<import('./sketch').Block> = {}): import('./sketch').Block => ({ kind: 'block', form: 'rect', x: 2, y: 2, w: 3, h: 2, rot: 0, flip: false, colour: '#fff', ...o });

	it('places a block between two points, at least a cell, on the paper', async () => {
		const { boxBetween } = await import('./sketch');
		expect(boxBetween([2.4, 3.6], [5.2, 1.1], 16, 16)).toEqual({ x: 2, y: 1, w: 4, h: 3 });
		expect(boxBetween([3.5, 3.5], [3.5, 3.5], 16, 16)).toEqual({ x: 3, y: 3, w: 1, h: 1 });
		expect(boxBetween([14, 14], [20, 20], 16, 16)).toEqual({ x: 14, y: 14, w: 2, h: 2 });
	});

	it('moves, resizes from a corner, turns and reorders by whole cells', async () => {
		const { moveBlock, resizeBlock, turnBlock, reorder } = await import('./sketch');
		expect(moveBlock(block(), 1.4, -5, 16, 16)).toMatchObject({ x: 3, y: 0 });
		expect(resizeBlock(block(), 'br', [8, 6], 16, 16)).toMatchObject({ x: 2, y: 2, w: 6, h: 4 });
		expect(resizeBlock(block(), 'tl', [0, 0], 16, 16)).toMatchObject({ x: 0, y: 0, w: 5, h: 4 });
		expect(resizeBlock(block(), 'br', [2, 2], 16, 16)).toMatchObject({ w: 1, h: 1 }); // never less than a cell
		expect(turnBlock(block(), 16, 16)).toMatchObject({ w: 2, h: 3, rot: 1 });
		const d = { cols: 16, rows: 16, mirror: 'none' as const, shapes: [block({ colour: 'a' }), block({ colour: 'b' })] };
		expect(reorder(d, 0, 'front').shapes.map((s) => (s as { colour: string }).colour)).toEqual(['b', 'a']);
	});

	it('moves a dot of a drawn line, with every line through it', async () => {
		const { moveDot, onLine } = await import('./sketch');
		const d = { cols: 8, rows: 8, mirror: 'none' as const, shapes: [
			{ kind: 'stroke' as const, from: [0, 0] as [number, number], segs: [{ kind: 'line' as const, to: [2, 2] as [number, number] }], colour: '#fff', width: 0.5, cap: 'round' as const },
			{ kind: 'stroke' as const, from: [2, 2] as [number, number], segs: [{ kind: 'curve' as const, to: [4, 0] as [number, number], c: [2, 2] as [number, number] }], colour: '#fff', width: 0.5, cap: 'round' as const }
		] };
		expect(onLine(d, [2, 2])).toBe(true);
		expect(onLine(d, [5, 5])).toBe(false);
		const moved = moveDot(d, [2, 2], [3, 1]);
		expect(JSON.stringify(moved.shapes)).not.toContain('[2,2]');
		expect(JSON.stringify(moved.shapes).match(/\[3,1\]/g)).toHaveLength(3);
	});

	it('draws blocks as outlines in grid units (turned and flipped), under the lines; filled only once filled', async () => {
		const { shapesSvg, blockD } = await import('./sketch');
		expect(blockD(block())).toBe('M2 2L5 2L5 4L2 4Z');
		expect(blockD(block({ form: 'quarter', rot: 1 }))).toBe('M5 2A3 2 0 0 1 2 4L2 2Z');
		expect(blockD(block({ form: 'quarter', flip: true }))).toBe('M5 2A3 2 0 0 0 2 4L5 4Z');
		const line = { kind: 'stroke' as const, from: [0, 0] as [number, number], segs: [{ kind: 'line' as const, to: [1, 1] as [number, number] }], colour: '#000', width: 0.5, cap: 'round' as const };
		const svg = shapesSvg({ cols: 8, rows: 8, mirror: 'none', shapes: [line, block({ width: 0.5 })] });
		expect(svg.indexOf('fill="none" stroke="#fff"')).toBeGreaterThan(-1); // an outline, not filled
		expect(svg.indexOf('M2 2L5 2')).toBeLessThan(svg.indexOf('M0 0L1 1')); // under the line
		expect(shapesSvg({ cols: 8, rows: 8, mirror: 'none', shapes: [block({ width: 0.5, fill: '#f00' })] })).toContain('fill="#f00"');
		expect(shapesSvg({ cols: 8, rows: 8, mirror: 'none', shapes: [block()] })).toContain('fill="#fff"/>'); // from before: filled
	});

	it('fills the area closed off where it is clicked, its edge under the lines, and lists every line point', async () => {
		const { floodArea, linePoints } = await import('./sketch');
		// A 10 × 10 picture with a ring: walls on the border of a 6 × 6 square from (2, 2).
		const w = 10, walls = new Uint8Array(w * w);
		for (let i = 2; i <= 7; i++) for (const [x, y] of [[i, 2], [i, 7], [2, i], [7, i]] as [number, number][]) walls[y * w + x] = 1;
		expect(floodArea(walls, w, w, 2, 2, 10)).toBeNull(); // on a wall
		const inside = floodArea(walls, w, w, 4, 4, 10, 0)!;
		expect(inside).toBe('M0.3 0.3L0.7 0.3L0.7 0.7L0.3 0.7Z'); // the 4 × 4 inside, in cells of 10 px
		expect(floodArea(walls, w, w, 4, 4, 10, 1)).toBe('M0.2 0.2L0.8 0.2L0.8 0.8L0.2 0.8Z'); // spread a pixel under the walls
		const outside = floodArea(walls, w, w, 0, 0, 10, 0)!;
		expect(outside.match(/M/g)).toHaveLength(2); // the outside has a hole where the ring is
		expect(linePoints({ cols: 8, rows: 8, mirror: 'none', shapes: [{ kind: 'stroke', from: [0, 0], segs: [{ kind: 'line', to: [1, 1] }, { kind: 'line', to: [0, 0] }], colour: '#000', width: 0.5, cap: 'round' }] })).toEqual([[0, 0], [1, 1]]);
	});

});

describe('filling the window (2026-10-21)', () => {
	const d = { cols: 16, rows: 16, mirror: 'x' as const, shapes: [{ kind: 'block' as const, form: 'rect' as const, x: 6, y: 2, w: 4, h: 4, rot: 0 as const, flip: false, colour: '#f00' }, { kind: 'area' as const, d: 'M5 1L11 1L11 3Z', colour: '#0f0' }] };
	it('widens evenly on both sides, the shapes moving with it, so they stay in the middle', () => {
		expect(fitCols(d, 29)).toBe(28); // the same evenness as 16
		const w = widen(d, 28);
		expect(w.cols).toBe(28);
		expect(w.shapes[0]).toMatchObject({ x: 12 });
		expect((w.shapes[1] as { d: string }).d).toBe('M11 1L17 1L17 3Z');
		expect(xExtent(w)).toEqual([11, 17]);
	});
	it('never narrows so far that a shape falls off', () => {
		expect(fitCols(d, 4)).toBe(6); // the shapes reach from 5 to 11: 6 columns, evenly
		expect(fitCols({ ...d, shapes: [] }, 9)).toBe(8); // evenly: one fewer rather than spill past the window
	});
});


describe('ikon', () => {
	it('keeps icons 24 × 24 with an id and a name; at least one', () => {
		expect(readIcons('[]')).toMatchObject([{ cols: 24, rows: 24, name: '' }]);
		expect(readIcons(JSON.stringify([{ cols: 24, rows: 24, shapes: [], name: 'Cup', id: 'a1' }, { cols: 16, rows: 16, shapes: [] }]))).toMatchObject([{ id: 'a1', name: 'Cup' }]);
		expect(readIcons(JSON.stringify([{ cols: 24, rows: 24, shapes: [], id: '../x' }]))[0]!.id).toMatch(/^[a-z0-9]+$/);
	});
	it('Pixel fills a square, replaces its colour, or empties it', () => {
		const one = pixel(blankIcon(), [2, 3], '#000000');
		expect(one.shapes).toEqual([{ kind: 'fill', cell: [2, 3], part: 'full', colour: '#000000' }]);
		expect(pixel(one, [2, 3], '#FF0000').shapes).toHaveLength(1);
		expect(pixel(one, [2, 3]).shapes).toEqual([]);
	});
	it('one colour or several', () => {
		const one = pixel(pixel(blankIcon(), [0, 0], '#000000'), [1, 0], '#000000');
		expect(oneColour(one)).toBe(true);
		expect(oneColour(pixel(one, [2, 0], '#FF0000'))).toBe(false);
	});
});

import { groupBlocks, groupOf, moveBlocks, type Block, type Drawing } from './sketch';

describe('grouping blocks', () => {
	const block = (x: number, y: number): Block => ({ kind: 'block', form: 'rect', x, y, w: 2, h: 2, rot: 0, flip: false, colour: '#000000' });
	const d: Drawing = { cols: 10, rows: 10, mirror: 'none', shapes: [block(0, 0), stroke([]), block(5, 5), block(8, 8)] };

	it('groups, finds the group from any member, and ungroups', () => {
		const g = groupBlocks(d, [0, 2], 'g1');
		expect(groupOf(g, 2)).toEqual([0, 2]);
		expect(groupOf(g, 3)).toEqual([3]);
		expect(groupOf(groupBlocks(g, [0, 2], null), 0)).toEqual([0]);
	});

	it('moves picked blocks together, stopping as one at the edge', () => {
		const moved = moveBlocks(d, [0, 2], 4, 1);
		expect([(moved.shapes[0] as Block).x, (moved.shapes[2] as Block).x]).toEqual([3, 8]); // 5 + 4 would leave the grid
		expect((moved.shapes[0] as Block).y).toBe(1);
		expect(moved.shapes[3]).toEqual(d.shapes[3]);
	});
});
