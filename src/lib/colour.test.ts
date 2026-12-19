import { describe, expect, it } from 'vitest';
import { fromHsv, toHsv } from './colour';

describe('colour picker sums', () => {
	it('reads and writes hue, saturation and brightness', () => {
		expect(toHsv('#FF0000')).toEqual([0, 1, 1]);
		expect(toHsv('#000000')).toEqual([0, 0, 0]);
		expect(fromHsv([120, 1, 1])).toBe('#00FF00');
		expect(fromHsv([0, 0, 1])).toBe('#FFFFFF');
		for (const hex of ['#1D2B53', '#FAC9B8', '#7E2553', '#808080', '#00E436']) expect(fromHsv(toHsv(hex))).toBe(hex);
	});
});
