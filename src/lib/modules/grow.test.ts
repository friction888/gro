import { describe, expect, it } from 'vitest';
import { grownCells } from './grow';

describe('growing a 1 × 1 module out as a tile of its group', () => {
	const host = { x: 20, y: 10, w: 2, h: 2 };
	it('grows right and down on its own', () => {
		expect(grownCells(host, [], 10, 6, 48, 0, 40)).toEqual({ x: 20, y: 10, w: 10, h: 6 });
	});
	it("grows left only from its group's left side; under or right of the group it grows right (the owner's Calendar)", () => {
		expect(grownCells(host, [{ x: 22, y: 4, w: 8, h: 12 }], 10, 6, 48, 0, 40).x).toBe(12); // its right edge on the tile's
		expect(grownCells(host, [{ x: 16, y: 0, w: 8, h: 10 }], 10, 6, 48, 0, 40).x).toBe(20); // under the group: right
		expect(grownCells(host, [{ x: 12, y: 8, w: 8, h: 8 }], 10, 6, 48, 0, 40).x).toBe(20); // right of it: right
	});
	it('turns where the grid ends, and goes up where the screen ends', () => {
		expect(grownCells({ x: 44, y: 10, w: 2, h: 2 }, [], 10, 6, 48, 0, 40).x).toBe(36);
		expect(grownCells({ x: 0, y: 10, w: 2, h: 2 }, [{ x: 2, y: 10, w: 4, h: 4 }], 10, 6, 48, 0, 40).x).toBe(0); // no room on the left
		expect(grownCells({ x: 20, y: 36, w: 2, h: 2 }, [], 10, 6, 48, 0, 40).y).toBe(32); // its bottom on the tile's
		expect(grownCells({ x: 20, y: 3, w: 2, h: 2 }, [], 10, 6, 48, 2, 6).y).toBe(2); // not above the screen's top
	});
});
