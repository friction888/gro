import { describe, expect, it } from 'vitest';
import { addPoint, blankFree, closedAround, freeFile, freeSvg, hitStroke, inBox, moveStroke, outline, regroup, strokeBox, withGroup, readFree, shapePoints, type FreeStroke } from './free';

const stroke = (brush: FreeStroke['brush'], points: FreeStroke['points']): FreeStroke => ({ brush, colour: '#112233', size: 10, points });

describe('Free mode', () => {
	it('reads stored drawings, mending bad ones; at least one', () => {
		expect(readFree('nonsense')).toEqual([blankFree()]);
		expect(readFree(JSON.stringify([{ w: 1600, h: 900, photo: '/api/images/x', strokes: [{ points: [] }, stroke('pen', [[1, 1, 1]])] }, { w: 0 }]))).toEqual([{ w: 1600, h: 900, photo: '/api/images/x', strokes: [stroke('pen', [[1, 1, 1]])] }]);
	});
	it('keeps points in whole units, skipping ones too close to matter', () => {
		let pts = addPoint([], [10.4, 10.6, 0.333]);
		pts = addPoint(pts, [11, 11, 1]);
		pts = addPoint(pts, [20, 10, 1]);
		expect(pts).toEqual([[10, 11, 0.33], [20, 10, 1]]);
	});
	it('a stroke is one closed outline; one point a dot; the pen as thick as it is pressed', () => {
		expect(outline(stroke('pen', [[0, 0, 1]]))).toMatch(/^M-5 0a5 5 0 1 0 10 0/);
		const d = outline(stroke('pen', [[0, 0, 1], [100, 0, 1], [200, 0, 0]]));
		expect(d.startsWith('M0 5')).toBe(true); // full pressure: 10 thick
		expect(d.endsWith('Z')).toBe(true);
		expect(d).toContain('A1.5 1.5'); // hardly pressed at the end: 3 thick
	});
	it('an eraser masks what came before it, not after; never the photo', () => {
		const svg = freeSvg({ w: 100, h: 50, photo: '/api/images/p', strokes: [stroke('pen', [[1, 1, 1]]), stroke('eraser', [[1, 1, 1]]), stroke('marker', [[5, 5, 1]])] });
		expect(svg).toMatch(/^<defs><mask id="e1"/);
		expect(svg).toMatch(/<rect [^>]*fill="#FFF1E8"\/><image href="\/api\/images\/p"[^>]*\/><g mask="url\(#e1\)"><path[^>]*fill="#112233"\/><\/g><path[^>]*mix-blend-mode:multiply"\/><\/g>$/);
		expect(freeFile({ w: 100, h: 50, strokes: [] }, undefined, 200)).toContain('width="200" height="100"');
	});
	it('each brush its own: a grainy Pencil, a Marker broad one way and thin the other', () => {
		expect(freeSvg({ w: 100, h: 50, strokes: [stroke('pencil', [[1, 1, 1], [9, 1, 1]])] })).toContain('filter="url(#egrain)"');
		const across = outline(stroke('marker', [[0, 0, 1], [100, -100, 1]])); // up and right: across the chisel
		const along = outline(stroke('marker', [[0, 0, 1], [100, 100, 1]])); // down and right: along it
		const half = (d: string) => Number(d.match(/A([\d.]+)/)![1]);
		expect(half(across)).toBeGreaterThan(half(along) * 3);
	});
});

it('Snowflake in Free: the strokes copied round the middle, the paper and photo once', () => {
	const svg = freeSvg({ w: 100, h: 100, parts: 3, photo: '/p', strokes: [stroke('pen', [[60, 50, 1]])] });
	expect(svg.match(/<path /g)).toHaveLength(6); // three parts, each turned and mirrored
	expect(svg.match(/<image /g)).toHaveLength(1);
	expect(readFree(JSON.stringify([{ w: 10, h: 10, parts: 5, strokes: [] }]))[0]!.parts).toBeUndefined(); // only 2, 3, 4, 6 or 8
});

describe("Sketch's tools besides the brushes (2026-11-16)", () => {
	const line = (pts: [number, number][], brush: FreeStroke['brush'] = 'pen'): FreeStroke => ({ brush, colour: '#123456', size: 4, points: pts.map(([x, y]) => [x, y, 1]) });
	it('shapes as a brush draws them: a rectangle closed, an ellipse round, a line', () => {
		const r = shapePoints('rect', [0, 0], [96, 48]).map(([x, y]) => `${x},${y}`);
		for (const corner of ['0,0', '96,0', '96,48', '0,48']) expect(r).toContain(corner); // its corners, and points between (kept sharp)
		expect(r.length).toBe(97);
		expect(r.at(-1)).toBe('0,0'); // closed
		const e = shapePoints('ellipse', [0, 0], [100, 50]);
		expect(e[0]).toEqual([100, 25, 1]);
		expect(e.at(-1)).toEqual(e[0]); // closed
		expect(shapePoints('line', [1, 2], [3, 4])).toEqual([[1, 2, 1], [3, 4, 1]]);
	});
	it('finds the stroke under the pointer, the top one first, never an eraser', () => {
		const strokes = [line([[0, 0], [100, 0]]), line([[0, 50], [100, 50]]), line([[0, 0], [100, 100]], 'eraser')];
		expect(hitStroke(strokes, [50, 3])).toBe(0);
		expect(hitStroke(strokes, [50, 48])).toBe(1);
		expect(hitStroke(strokes, [50, 25])).toBe(-1);
		const words: FreeStroke = { brush: 'text', colour: '#000000', size: 40, points: [[10, 100, 1]], text: 'Hi' };
		expect(hitStroke([words], [20, 80])).toBe(0);
	});
	it('moves a stroke; fills only inside a closed line', () => {
		expect(moveStroke(line([[0, 0]]), 5, -2).points).toEqual([[5, -2, 1]]);
		const box = { ...line([]), points: shapePoints('rect', [0, 0], [100, 100]) };
		expect(closedAround([box], [50, 50])).toBe(0);
		expect(closedAround([box], [150, 50])).toBe(-1);
		expect(closedAround([line([[0, 0], [100, 0], [100, 100]])], [80, 20])).toBe(-1); // open: nothing to fill
	});
	it('draws fills and words, escaped', () => {
		const svg = freeSvg({ w: 100, h: 100, strokes: [{ brush: 'fill', colour: '#ff0000', size: 1, points: [[0, 0, 1], [10, 0, 1], [10, 10, 1]] }, { brush: 'text', colour: '#000000', size: 20, points: [[5, 50, 1]], text: '<b>Hi' }] });
		expect(svg).toContain('<path d="M0 0L10 0L10 10Z" fill="#ff0000"/>');
		expect(svg).toContain('&lt;b&gt;Hi</text>');
	});
});

describe('Move: picking several and grouping (2026-11-17)', () => {
	const at = (x: number, y: number, group?: string): FreeStroke => ({ brush: 'pen', colour: '#000', size: 4, points: [[x, y, 1], [x + 10, y, 1]], ...(group ? { group } : {}) });
	it('a stroke reaches as far as its thickness', () => {
		expect(strokeBox(at(100, 100))).toEqual([95, 95, 115, 105]);
	});
	it('a click picks the whole group; a box picks what it touches, with their groups; never an eraser', () => {
		const strokes = [at(0, 0, 'a'), at(500, 500), at(900, 900, 'a'), { ...at(10, 10), brush: 'eraser' as const }];
		expect(withGroup(strokes, 0)).toEqual([0, 2]);
		expect(withGroup(strokes, 1)).toEqual([1]);
		expect(inBox(strokes, [-20, -20], [30, 30])).toEqual([0, 2]);
		expect(inBox(strokes, [600, 600], [480, 480])).toEqual([1]);
	});
	it('Group gives the picked one group; Ungroup takes it away', () => {
		const strokes = [at(0, 0), at(50, 50, 'old'), at(90, 90)];
		const grouped = regroup(strokes, [0, 1], 'new');
		expect(grouped.map((s) => s.group)).toEqual(['new', 'new', undefined]);
		expect(regroup(grouped, [0, 1], null).every((s) => !('group' in s))).toBe(true);
	});
});

describe('reading a shared drawing', () => {
	it('leaves out a stroke whose colour is not a colour', () => {
		const pts = [[1, 1, 1]];
		const raw = JSON.stringify([{ w: 10, h: 10, strokes: [{ brush: 'pen', colour: '"/><script>x</script>', size: 2, points: pts }, { brush: 'pen', colour: 'var(--primary)', size: 2, points: pts }, { brush: 'pen', colour: '#abc', size: 2, points: pts }] }]);
		expect(readFree(raw)[0]!.strokes.map((s) => s.colour)).toEqual(['var(--primary)', '#abc']);
	});
});
