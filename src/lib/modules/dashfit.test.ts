import { describe, expect, it } from 'vitest';
import { fitButtons } from './dashfit';

describe('Dashboards tile fitting', () => {
	it('shares a row across the tile, the text sized to the longest name', () => {
		const f = fitButtons(600, 60, ['Home', 'Fun'], { layout: 'row', size: 'm', icons: false });
		expect(f).toMatchObject({ cols: 2, rows: 1 });
		expect(f.font).toBe(25); // 60 px high: 42 % of it
		expect(fitButtons(300, 60, ['Home', 'Something long'], { layout: 'row', size: 'm', icons: false }).font).toBeLessThan(15);
	});

	it('shares a column down the tile', () => {
		expect(fitButtons(200, 300, ['A', 'B', 'C'], { layout: 'column', size: 'm', icons: true })).toMatchObject({ cols: 1, rows: 3 });
	});

	it('finds the biggest squares that fit, wrapping', () => {
		expect(fitButtons(300, 300, ['A', 'B', 'C', 'D'], { layout: 'squares', size: 'm', icons: true })).toMatchObject({ cols: 2, rows: 2, cell: 147 });
		expect(fitButtons(600, 150, ['A', 'B', 'C'], { layout: 'squares', size: 'm', icons: true })).toMatchObject({ cols: 3, rows: 1, cell: 150 });
	});

	it('makes the text smaller or larger with Size, within bounds', () => {
		const at = (size: string) => fitButtons(600, 60, ['Home', 'Fun'], { layout: 'row', size, icons: false }).font;
		expect(at('s')).toBeLessThan(at('m'));
		expect(at('l')).toBeGreaterThan(at('m'));
		expect(fitButtons(0, 0, ['A'], { layout: 'row', size: 'm', icons: false }).font).toBe(13);
	});
});
