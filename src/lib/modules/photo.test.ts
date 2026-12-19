import { describe, expect, it } from 'vitest';
import { bytes, centreCrop, framePixels, turned, WHOLE } from './photo';

describe('Photo', () => {
	it('crops to a shape in the middle', () => {
		expect(centreCrop(1, 400, 200)).toEqual({ x: 0.25, y: 0, w: 0.5, h: 1 });
		expect(centreCrop(16 / 9, 100, 100)).toEqual({ x: 0, y: (1 - 9 / 16) / 2, w: 1, h: 9 / 16 });
		expect(centreCrop(0, 400, 200)).toEqual(WHOLE);
	});
	it('turns', () => {
		expect(turned(400, 300, 1)).toEqual([300, 400]);
		expect(turned(400, 300, 2)).toEqual([400, 300]);
	});
	it('says sizes plainly', () => {
		expect([bytes(900), bytes(2048), bytes(3.4 * 1024 * 1024)]).toEqual(['900 B', '2 KB', '3.4 MB']);
	});
});

describe("Print's crop and turn (was Photo's)", () => {
	// A 3 × 2 picture, each pixel's red its number: 0 1 2 / 3 4 5.
	const px = { width: 3, height: 2, data: Array.from({ length: 6 }, (_, i) => [i, 0, 0, 255]).flat() };
	const reds = (p: { width: number; height: number; data: Uint8ClampedArray }) => [...p.data].filter((_, i) => i % 4 === 0);
	it('turns a quarter clockwise: the left column becomes the top row', () => {
		const t = framePixels(px, 0, 1);
		expect([t.width, t.height]).toEqual([2, 3]);
		expect(reds(t)).toEqual([3, 0, 4, 1, 5, 2]);
		expect(reds(framePixels(px, 0, 2))).toEqual([5, 4, 3, 2, 1, 0]);
	});
	it('crops to a shape in the middle, after turning', () => {
		const sq = framePixels(px, 1, 0);
		expect([sq.width, sq.height]).toEqual([2, 2]);
		expect(reds(framePixels(px, 0, 0))).toEqual([0, 1, 2, 3, 4, 5]); // Original: as it is
	});
});
