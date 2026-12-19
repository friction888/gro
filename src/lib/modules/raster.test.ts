import { describe, expect, it } from 'vitest';
import { adjust, cellsPath, darkness, dither, dotRadius, duotone, halftone, layers, readRaster, separate, toCells, toSvg, type Raster } from './raster';

const BASE: Raster = { effect: 'halftone', count: 80, angle: 45, shape: 'dot', method: 'floyd', contrast: 0, brightness: 0, inks: ['#111111', '#ff48b0', '#0078bf'], layers: 2, paper: '#ffffff', misprint: 0 };

/** A picture `w` × `h` of one colour. */
const flat = (w: number, h: number, [r, g, b]: number[]) => ({ width: w, height: h, data: Array.from({ length: w * h }, () => [r!, g!, b!, 255]).flat() });

describe('reading', () => {
	it('keeps good values, mends the rest', () => {
		const s = readRaster(JSON.stringify({ effect: 'riso', count: 9999, inks: ['#00ff00', 'red'], shape: 'blob' }), BASE);
		expect(s.effect).toBe('riso');
		expect(s.count).toBe(400);
		expect(s.inks).toEqual(['#00ff00', '#ff48b0', '#0078bf']);
		expect(s.shape).toBe('dot');
		expect(readRaster('not json', BASE)).toEqual(BASE);
	});
});

describe('cells', () => {
	it('averages the photo into cells, see-through as white', () => {
		const px = { width: 2, height: 1, data: [0, 0, 0, 255, 0, 0, 0, 0] };
		const c = toCells(px, 1);
		expect([c.cols, c.rows, c.r[0]]).toEqual([1, 1, 0.5]);
	});
	it('darkness: black all ink, white none; contrast and brightness move it', () => {
		expect([...darkness(toCells(flat(2, 2, [0, 0, 0]), 2))]).toEqual([1, 1, 1, 1]);
		expect(darkness(toCells(flat(1, 1, [255, 255, 255]), 1))[0]).toBe(0);
		expect(adjust(0.5, 50, 0)).toBeCloseTo(0.5);
		expect(adjust(0.6, 50, 0)).toBeGreaterThan(0.6);
		expect(adjust(0.5, 0, 100)).toBe(1);
	});
});

describe('halftone', () => {
	it('dots grow with the ink and close up when full', () => {
		expect(dotRadius(0)).toBe(0);
		expect(dotRadius(Math.PI / 4)).toBeCloseTo(0.5);
		expect(dotRadius(1)).toBeCloseTo(Math.SQRT1_2);
	});
	it('one mark per cell of ink, none on paper', () => {
		const ink = new Float32Array(16).fill(1);
		expect(halftone(ink, 4, 4, 'dot', 0).match(/M/g)).toHaveLength(36); // the grid reaches a cell past the edge
		expect(halftone(new Float32Array(16), 4, 4, 'square', 30)).toBe('');
	});
	it('lines and squares are turned boxes', () => {
		const d = halftone(new Float32Array([1]), 1, 1, 'square', 0);
		expect(d).toContain('M0 0L1 0L1 1L0 1Z');
	});
});

describe('dither', () => {
	it('keeps the share of ink, by every method', () => {
		const v = new Float32Array(64 * 64).fill(0.25);
		for (const m of ['floyd', 'atkinson', 'bayer'] as const) {
			const share = dither(v, 64, 64, m).reduce((s, x) => s + x, 0) / v.length;
			expect(share).toBeGreaterThan(m === 'atkinson' ? 0.15 : 0.22); // Atkinson drops a quarter of the error: lighter
			expect(share).toBeLessThan(0.28);
		}
	});
	it('runs along a row become one rectangle', () => {
		expect(cellsPath(new Uint8Array([1, 1, 0, 1]), 4, 1)).toBe('M0 0h2v1h-2zM3 0h1v1h-1z');
	});
});

describe('riso', () => {
	it('a colour of one ink takes that ink alone', () => {
		const pink = flat(1, 1, [255, 72, 176]);
		const [black, p] = separate(toCells(pink, 1), ['#111111', '#ff48b0'], '#ffffff');
		expect(p![0]).toBeGreaterThan(0.9);
		expect(black![0]).toBeLessThan(0.05);
	});
	it('white paper takes no ink; layers are turned and multiply in SVG', () => {
		const c = toCells(flat(4, 4, [255, 255, 255]), 4);
		expect(separate(c, ['#111111', '#ff48b0'], '#ffffff').every((v) => v.every((x) => x < 0.01))).toBe(true);
		const s = { ...BASE, effect: 'riso' as const };
		expect(layers(toCells(flat(4, 4, [120, 40, 90]), 4), s)).toHaveLength(2);
		expect(toSvg(c, s, 400)).toContain('mix-blend-mode:multiply');
	});
});

it('duotone runs from the paper to the ink', () => {
	const c = toCells({ width: 2, height: 1, data: [255, 255, 255, 255, 0, 0, 0, 255] }, 2);
	expect([...duotone(c, { ...BASE, inks: ['#000080', '', ''], paper: '#ffff00' })]).toEqual([255, 255, 0, 255, 0, 0, 128, 255]);
});
