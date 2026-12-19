import { describe, expect, it } from 'vitest';
import { embedLottie, frameOf, lottieColours, loopOf, readLottie, recolour, type LottieData } from './lottiefile';

const file = {
	v: '5.7.0', fr: 30, ip: 0, op: 60, w: 200, h: 100,
	assets: [{ id: 'pre', layers: [{ ty: 4, refId: 'img', shapes: [{ ty: 'st', c: { a: 0, k: [0, 0, 1, 1] } }] }] }, { id: 'img', w: 10, h: 10, p: 'data:,' }],
	layers: [
		{ ty: 4, shapes: [{ ty: 'gr', it: [{ ty: 'fl', c: { a: 0, k: [1, 0, 0, 1] } }] }] },
		{ ty: 4, shapes: [{ ty: 'fl', c: { a: 1, k: [{ t: 0, s: [1, 0, 0, 1] }, { t: 30, s: [0, 1, 0, 1] }] } }] },
		{ ty: 1, sc: '#FFFFFF' },
		{ ty: 0, refId: 'pre' }
	]
};
const d: LottieData = { src: '/api/images/x', w: 200, h: 100, fr: 30, ip: 0, op: 60, found: [], colours: {}, speed: 1, start: 0 };

describe('Lottie files in motion', () => {
	it('reads a file, refuses anything else', () => {
		expect(readLottie(file)).toEqual({ w: 200, h: 100, fr: 30, ip: 0, op: 60 });
		expect(readLottie({ w: 1 })).toBeNull();
		expect(readLottie({ ...file, op: 0 })).toBeNull();
		expect(readLottie('x')).toBeNull();
	});

	it('finds every flat colour once, still or keyed, in compositions and solids too', () => {
		expect(lottieColours(file)).toEqual(['#0000ff', '#ff0000', '#00ff00', '#ffffff']);
	});

	it('swaps colours in a copy, keeping see-through and leaving the file as it was', () => {
		const out = recolour(file, { '#ff0000': '#336699', '#ffffff': '#000000' });
		expect(lottieColours(out)).toEqual(['#0000ff', '#336699', '#00ff00', '#000000']);
		expect((out.layers[0] as { shapes: { it: { c: { k: number[] } }[] }[] }).shapes[0]!.it[0]!.c.k[3]).toBe(1);
		expect(lottieColours(file)).toContain('#ff0000');
	});

	it('which frame shows: from its start, faster or slower, looping; none before it starts', () => {
		expect(frameOf(d, 0)).toBe(0);
		expect(frameOf(d, 1)).toBe(30);
		expect(frameOf(d, 2.5)).toBe(15);
		expect(frameOf({ ...d, speed: 2 }, 0.5)).toBe(30);
		expect(frameOf({ ...d, start: 1 }, 0.5)).toBe(-1);
		expect(frameOf({ ...d, start: 1 }, 1.5)).toBe(15);
		expect(loopOf({ ...d, speed: 0.5 })).toBe(4);
	});

	it('put inside motion\'s Lottie: its assets renamed, one layer a round, timed by stretch', () => {
		const e = embedLottie(file, { ...d, speed: 2, start: 0.5 }, 'L0_', 24, 72, { ks: {} });
		expect(e.assets.map((a) => a.id)).toEqual(['L0_pre', 'L0_img', 'L0_comp']);
		expect(JSON.stringify(e.assets)).not.toMatch(/"refId":"(pre|img)"/);
		// 60 frames at 30 a second, twice as fast: a second a round, 24 of motion's frames; from 12 until 72.
		expect(e.layers.map((l) => [l.ip, l.op, l.st, l.sr])).toEqual([[12, 36, 12, 0.4], [36, 60, 36, 0.4], [60, 72, 60, 0.4]]);
		expect(e.layers[0]!.refId).toBe('L0_comp');
	});
});
