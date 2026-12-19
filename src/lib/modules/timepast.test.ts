import { describe, expect, it } from 'vitest';
import { percent, timePast } from './timepast';

describe('timePast', () => {
	it('Wednesday noon is half the day and two and a half days of the week', () => {
		const t = timePast(new Date(2026, 9, 7, 12, 0));
		expect(t.day).toBeCloseTo(0.5);
		expect(t.week).toBeCloseTo(2.5 / 7);
		expect(t.month).toBeCloseTo(6.5 / 31);
	});
	it('a Sunday evening is nearly the whole week; New Year is none of the year', () => {
		expect(timePast(new Date(2026, 9, 11, 23, 59)).week).toBeGreaterThan(0.99);
		expect(timePast(new Date(2027, 0, 1, 0, 0)).year).toBe(0);
	});
	it('percent rounds down and stays within 0 to 100', () => {
		expect(percent(0.999)).toBe(99);
		expect(percent(1.2)).toBe(100);
		expect(percent(-0.1)).toBe(0);
	});
});
