import { describe, expect, it } from 'vitest';
import { frameAround, iconSvg, mono, readOwnIcons } from './ownicons';

describe('own icons from any drawing', () => {
	it('frames what is drawn as a square, a little room round it', () => {
		expect(frameAround([10, 20, 100, 50], 0)).toEqual([10, -5, 100]);
		expect(frameAround([0, 0, 100, 100])).toEqual([-8, -8, 116]);
	});
	it('draws the icon through its square, pixel art kept crisp', () => {
		const pixel = { w: 16, h: 16, colours: ['#ff0000'], data: '0'.repeat(4) + '.'.repeat(252) };
		const svg = iconSvg({ kind: 'pixel', data: pixel, box: [0, 0, 4] }, 64);
		expect(svg).toContain('viewBox="0 0 4 4"');
		expect(svg).toContain('shape-rendering="crispEdges"');
		expect(svg).toContain('#ff0000');
		const free = { w: 1600, h: 1000, photo: '/api/images/x', strokes: [{ brush: 'pen' as const, colour: '#123456', size: 4, points: [[10, 10, 1], [50, 50, 1]] as [number, number, number][] }] };
		const s = iconSvg({ kind: 'free', data: free, box: [0, 0, 60] });
		expect(s).not.toContain('/api/images/x'); // no photo under an icon
		expect(s).not.toContain('<rect width="1600"'); // and no paper
	});
	it('one colour: it can take the icon colour', () => {
		const stroke = (colour: string) => ({ brush: 'pen' as const, colour, size: 4, points: [[0, 0, 1]] as [number, number, number][] });
		expect(mono({ kind: 'free', data: { w: 10, h: 10, strokes: [stroke('#000000'), stroke('#000000')] } })).toBe(true);
		expect(mono({ kind: 'free', data: { w: 10, h: 10, strokes: [stroke('#000000'), stroke('#ffffff')] } })).toBe(false);
		expect(mono({ kind: 'pixel', data: { w: 16, h: 16, colours: ['#f00', '#0f0'], data: '01' + '.'.repeat(254) } })).toBe(false);
	});
	it("a Sketch's background follows into its icon, rounded; transparent and icons from before have none", () => {
		const stroke = { brush: 'pen' as const, colour: '#000000', size: 4, points: [[0, 0, 1]] as [number, number, number][] };
		const icon = (paper?: string) => ({ kind: 'free' as const, data: { w: 10, h: 10, strokes: [stroke], ...(paper ? { paper } : {}) }, box: [0, 0, 100] as [number, number, number] });
		expect(iconSvg(icon('#FF8844'))).toContain('<rect x="0" y="0" width="100" height="100" rx="18" fill="#FF8844"/>');
		expect(mono(icon('#FF8844'))).toBe(false);
		expect(iconSvg(icon('none'))).not.toContain('<rect');
		expect(iconSvg(icon())).not.toContain('<rect');
		expect(mono(icon('none'))).toBe(true);
	});
	it('reads stored icons, leaving out broken ones', () => {
		const ok = { id: 'abc', name: 'Bench', kind: 'pixel', data: { w: 16, h: 16, colours: [], data: '' }, box: [0, 0, 16] };
		expect(readOwnIcons(JSON.stringify([ok, { ...ok, id: 'BAD ID' }, { ...ok, kind: 'photo' }, { ...ok, box: [0, 0, 0] }]))).toEqual([ok]);
		expect(readOwnIcons('not json')).toEqual([]);
	});
});
