import { describe, expect, it } from 'vitest';
import { cardColumns } from './cards';

describe('cardColumns', () => {
	it('is one column per 3 cells (6 half-cells), at least one', () => {
		expect([1, 5, 6, 11, 12, 17, 18, 23, 24, 30, 48].map(cardColumns)).toEqual([1, 1, 1, 1, 2, 2, 3, 3, 4, 5, 8]);
	});
});
