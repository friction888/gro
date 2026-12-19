import { describe, expect, it } from 'vitest';
import { pdfPages, local, matrixOf, placed, shapesBelow, moved, newPicture, pixelsAcross, points, newShape, newText, pageH, pdfOf, posterSvg, readPoster, reorder, resized, shapeSvg, snap, textSvg, wrap, type Poster } from './poster';

const START: Poster = { size: 'a4', background: '#ffffff', items: [] };

describe('Poster', () => {
	it('knows each size\'s shape, 1000 units wide', () => {
		expect([pageH('a5'), pageH('a4'), pageH('a3'), pageH('square'), pageH('story'), pageH('wide')]).toEqual([1419, 1414, 1414, 1000, 1778, 563]);
		expect([pageH('a4', true), pageH('square', true)]).toEqual([707, 1000]); // A sizes lie down; the others stay
		expect(points('a3', true)).toEqual([1190.55, 841.89]);
		expect([pixelsAcross('a5'), pixelsAcross('a4'), pixelsAcross('a4', true), pixelsAcross('a3'), pixelsAcross('story')]).toEqual([1748, 2480, 3508, 3508, 2400]);
	});
	it('moves and resizes on the grid, keeping a piece on the page', () => {
		const t = newText(1414, '#000000', 'Inter');
		expect(snap(23)).toBe(20);
		expect(moved(t, 13, 0, 1414)).toMatchObject({ x: 110 });
		expect(moved(t, 5000, 0, 1414).x).toBe(990);
		expect(moved(t, 13, 0, 1414, false).x).toBe(113);
		expect(resized(t, -5000, 0)).toMatchObject({ w: 20 });
		const a = newShape('rect', 1414, '#ff0000'), b = newShape('circle', 1414, '#00ff00');
		expect(reorder([a, b], a.id, 'front').map((x) => x.id)).toEqual([b.id, a.id]);
	});
	it('wraps text between words, keeping its own line breaks', () => {
		expect(wrap('one two three four', 10, 60)).toEqual(['one two', 'three four']); // about ten letters a line
		expect(wrap('top\nbottom line', 10, 1000)).toEqual(['top', 'bottom line']);
		const svg = textSvg({ ...newText(1000, '#111111', 'Inter'), text: 'Hi & bye', align: 'left', x: 10 }, 'Inter, sans-serif');
		expect(svg).toContain('text-anchor="start"');
		expect(svg).toContain('>Hi &amp; bye</tspan>');
	});
	it('draws the page: background, shapes, pictures cut to their box', () => {
		const pic = newPicture('/api/images/abc', 1414, 2);
		const p: Poster = { ...START, items: [newShape('circle', 1414, '#ff0000'), pic] };
		const svg = posterSvg(p, {}, new Map());
		expect(svg.startsWith('<rect width="1000" height="1414" fill="#ffffff"/>')).toBe(true);
		expect(svg).toContain('<ellipse');
		expect(svg).toContain(`<svg x="${pic.x}" y="${pic.y}" width="600" height="300" overflow="hidden"><image href="/api/images/abc"`);
		expect(posterSvg(p, {}, new Map([[pic.id, '<g id="fx"/>']]))).toContain('<g id="fx"/>');
		expect(shapeSvg({ ...newShape('line', 1000, '#000000'), h: 20 })).toMatch(/^<rect /);
	});
	it('reads stored pages, mending the rest', () => {
		expect(readPoster('x', START)).toEqual(START);
		const t = newText(1414, '#000000', 'Inter');
		expect(readPoster(JSON.stringify({ size: 'story', background: '#123456', items: [t, { id: 'bad' }] }), START)).toEqual({ size: 'story', landscape: false, background: '#123456', items: [t] });
	});
	it('writes a one-page PDF around a JPEG', () => {
		const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
		const pdf = new TextDecoder('latin1').decode(pdfOf(jpeg, 2, 3, 595.28, 841.89));
		expect(pdf.startsWith('%PDF-1.4')).toBe(true);
		expect(pdf).toContain('/MediaBox [0 0 595.28 841.89]');
		expect(pdf).toContain('/Width 2 /Height 3');
		expect(pdf).toContain('/Count 1');
		expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
		const xref = Number(pdf.match(/startxref\n(\d+)/)![1]);
		expect(pdf.slice(xref, xref + 4)).toBe('xref');
		const firstObj = Number(pdf.match(/xref\n0 6\n0000000000 65535 f \n(\d{10})/)![1]);
		const two = new TextDecoder('latin1').decode(pdfPages([{ jpeg, px: 2, py: 3 }, { jpeg, px: 2, py: 3 }], 100, 100));
		expect(two).toContain('/Kids [3 0 R 6 0 R] /Count 2');
		expect(two).toContain('xref\n0 9\n');
		expect(pdf.slice(firstObj, firstObj + 7)).toBe('1 0 obj');
	});
});

describe('Poster: turning, flipping and text over shapes (2026-10-30)', () => {
	it('turns and flips round the middle', () => {
		const box = { id: 'a', x: 0, y: 0, w: 100, h: 50 };
		expect(matrixOf(box)).toEqual([1, 0, 0, 1, 0, 0]);
		const turned = { ...box, turn: 90 };
		expect(placed(turned, 100, 25).map(Math.round)).toEqual([50, 75]); // the right middle goes to the bottom
		expect(placed({ ...box, flipX: true }, 0, 0)).toEqual([100, 0]);
		expect(placed({ ...box, flipY: true }, 0, 0)).toEqual([0, 50]);
		expect(local(turned, 0, 10).map((v) => Math.round(v))).toEqual([10, 0]); // down the page is along its width
	});
	it('writes the turn into the drawing', () => {
		expect(shapeSvg({ ...newShape('rect', 1000, '#000000'), turn: 45 })).toMatch(/ transform="matrix\(0\.707107 0\.707107 -0\.707107 0\.707107 /);
		expect(shapeSvg(newShape('rect', 1000, '#000000'))).not.toContain('transform');
	});
	it('a text over shapes below it takes its other colour there', () => {
		const c = newShape('circle', 1414, '#ff0000');
		const t = { ...newText(1414, '#000000', 'Inter'), over: '#ffffff' };
		const above = newShape('rect', 1414, '#00ff00');
		const p: Poster = { ...START, items: [c, t, above] };
		expect(shapesBelow(p.items, t)).toEqual([c]);
		const svg = posterSvg(p, {}, new Map());
		expect(svg).toContain(`<clipPath id="over-${t.id}"><ellipse`);
		expect(svg).toContain(`<g clip-path="url(#over-${t.id})"><text`);
		expect(svg).toContain('fill="#ffffff"');
		expect(posterSvg({ ...p, items: [t, c] }, {}, new Map())).not.toContain('clipPath'); // nothing below it: one colour
	});
});
