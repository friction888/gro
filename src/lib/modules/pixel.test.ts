import { describe, expect, it } from 'vitest';
import { area, blankPixel, colourAt, line, paint, pixelFile, pixelSvg, readPixels, resize } from './pixel';

describe('Pixel mode', () => {
	it('reads stored pictures, mending bad ones; at least one', () => {
		expect(readPixels('nope')).toEqual([blankPixel()]);
		const ok = { w: 16, h: 16, colours: ['#000000'], data: '0'.repeat(256) };
		expect(readPixels(JSON.stringify([ok, { w: 16, h: 16, colours: [], data: 'short' }]))).toEqual([ok]);
	});
	it('paints and clears pixels, one character each', () => {
		let a = paint(blankPixel(16), [[0, 0], [1, 0]], '#FF004D');
		a = paint(a, [[2, 0]], '#29ADFF');
		expect(a.data.slice(0, 4)).toBe('001.');
		expect([colourAt(a, 1, 0), colourAt(a, 2, 0), colourAt(a, 3, 0)]).toEqual(['#FF004D', '#29ADFF', null]);
		expect(colourAt(paint(a, [[1, 0]], null), 1, 0)).toBeNull();
		expect(paint(a, [[99, 99]], '#000000').data).toBe(a.data); // off the canvas: nothing
	});
	it('makes room when every place for a colour is taken, keeping those in use', () => {
		let a = blankPixel(16);
		for (let i = 0; i < 64; i++) a = paint(a, [[0, 0]], `#0000${i.toString(16).padStart(2, '0')}`);
		a = paint(a, [[1, 0]], '#FFFFFF');
		expect([colourAt(a, 0, 0), colourAt(a, 1, 0)]).toEqual(['#00003f', '#FFFFFF']);
		expect(a.colours).toHaveLength(2);
	});
	it('lines, fill and resizing', () => {
		expect(line([0, 0], [3, 1])).toEqual([[0, 0], [1, 0], [2, 1], [3, 1]]);
		const a = paint(blankPixel(16), line([0, 2], [15, 2]), '#000000'); // a wall across
		expect(area(a, 0, 0)).toHaveLength(32); // the two rows above it
		expect(area(a, 5, 2)).toHaveLength(16); // the wall itself
		const big = resize(a, 32);
		expect([big.w, colourAt(big, 15, 2), colourAt(big, 16, 2)]).toEqual([32, '#000000', null]);
		expect(resize(big, 16).data).toBe(a.data);
	});
	it('draws as one path a colour, rows joined, crisp', () => {
		const a = paint(blankPixel(16), [[0, 0], [1, 0], [3, 0]], '#000000');
		expect(pixelSvg(a)).toBe('<path d="M0 0h2v1h-2zM3 0h1v1h-1z" fill="#000000"/>');
		expect(pixelFile(a, 2)).toContain('width="32" height="32" shape-rendering="crispEdges"');
	});
});
