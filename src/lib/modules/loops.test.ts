import { expect, it } from 'vitest';
import { LOOPS, loopSvg } from './loops';

it('every Loop draws, and is the same at the start and once round (no seam)', () => {
	for (const [k] of LOOPS) {
		const start = loopSvg(k, 0, '#111111', '#222222');
		expect(start.length, k).toBeGreaterThan(20);
		expect(loopSvg(k, 1, '#111111', '#222222'), k).toBe(start);
		expect(loopSvg(k, 0.5, '#111111', '#222222'), k).not.toBe(start);
	}
});

it('a Type pattern: one shape per inked cell, lifted by the wave, the same once round', async () => {
	const { typeSvg, typeBox } = await import('./loops');
	const cells = ['0110', '1001'];
	const o = { shape: 'circle', scale: 80, bounce: 50, colour: '#123456' };
	expect(typeSvg(cells, 0, o).match(/<circle/g)).toHaveLength(4);
	expect(typeSvg(cells, 1, o)).toBe(typeSvg(cells, 0, o));
	expect(typeSvg(cells, 0.25, o)).not.toBe(typeSvg(cells, 0, o));
	expect(typeSvg(cells, 0.25, { ...o, bounce: 0 })).toBe(typeSvg(cells, 0, { ...o, bounce: 0 }));
	expect(typeBox(cells)).toEqual({ w: 80, h: 160 });
});
