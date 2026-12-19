import { describe, expect, it } from 'vitest';
import { JELLY, jelly } from './goo';

describe('jelly wobble', () => {
	it('starts still, wobbles gently, and dies out', () => {
		expect(jelly(0)).toEqual([1, 1]);
		const peak = Math.max(...Array.from({ length: 70 }, (_, i) => Math.abs(jelly(i * 10)![0] - 1)));
		expect(peak).toBeGreaterThan(0.01);
		expect(peak).toBeLessThanOrEqual(JELLY.amp);
		expect(jelly(JELLY.ms)).toBeNull();
	});
});
