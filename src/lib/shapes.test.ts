import { describe, expect, it } from 'vitest';
import { rectangles } from './shapes';

describe('rectangles', () => {
	it('draws one inset rectangle per placement, in half-cell units', () => {
		const shapes = rectangles(
			[
				{ moduleId: 'a', x: 0, y: 0, w: 2, h: 2 },
				{ moduleId: 'half', x: 2, y: 0, w: 1, h: 2 }
			],
			[]
		);
		expect(shapes).toEqual([
			{ id: 'a', d: 'M0.06 0.06H1.94V1.94H0.06Z' },
			{ id: 'half', d: 'M2.06 0.06H2.94V1.94H2.06Z' }
		]);
	});
});

describe('rectangles with groups', () => {
	it('drops the gap only where group members touch', () => {
		const a = { moduleId: 'a', x: 0, y: 0, w: 2, h: 2 };
		const b = { moduleId: 'b', x: 2, y: 0, w: 2, h: 2 };
		const c = { moduleId: 'c', x: 0, y: 2, w: 2, h: 2 }; // touches a, not grouped
		const [sa] = rectangles([a, b, c], [{ id: 'g', memberIds: ['a', 'b'] }]);
		expect(sa).toEqual({ id: 'a', d: 'M0.06 0.06H2.02V1.94H0.06Z' });
	});
});

describe('rectangles with a tile style', () => {
	const style = { inset: 0.1, radii: [0.5, 0.5, 0.5, 0.5] as [number, number, number, number] };
	it('rounds the corners', () => {
		const [s] = rectangles([{ moduleId: 'a', x: 0, y: 0, w: 2, h: 2 }], [], style);
		expect(s!.d).toBe('M0.6 0.1H1.4A0.5 0.5 0 0 1 1.9 0.6V1.4A0.5 0.5 0 0 1 1.4 1.9H0.6A0.5 0.5 0 0 1 0.1 1.4V0.6A0.5 0.5 0 0 1 0.6 0.1Z');
	});
	it('keeps corners square where group members join', () => {
		const a = { moduleId: 'a', x: 0, y: 0, w: 2, h: 2 };
		const b = { moduleId: 'b', x: 2, y: 0, w: 2, h: 2 };
		const [sa] = rectangles([a, b], [{ id: 'g', memberIds: ['a', 'b'] }], style);
		expect(sa!.d).toBe('M0.6 0.1H2.02V1.9H0.6A0.5 0.5 0 0 1 0.1 1.4V0.6A0.5 0.5 0 0 1 0.6 0.1Z');
	});
	it('never rounds more than half the tile', () => {
		const [s] = rectangles([{ moduleId: 'a', x: 0, y: 0, w: 1, h: 1 }], [], { inset: 0.1, radii: [5, 5, 5, 5] });
		expect(s!.d).toContain('A0.4 0.4');
	});
});

describe('rectangles, module by module', () => {
	it('each module can have its own corners and gap', () => {
		const a = { moduleId: 'a', x: 0, y: 0, w: 2, h: 2 }, b = { moduleId: 'b', x: 4, y: 0, w: 2, h: 2 };
		const [sa, sb] = rectangles([a, b], [], (p) =>
			p.moduleId === 'a' ? { inset: 0, radii: [1, 1, 1, 1] } : { inset: 0.25, radii: [0, 0, 0, 0] }
		);
		expect(sa!.d).toContain('A1 1'); // round corners
		expect(sb!.d).toBe('M4.25 0.25H5.75V1.75H4.25Z'); // square, bigger gap
	});
});

describe('groups whose members touch only part of a side (2026-10-08)', () => {
	const st = { inset: 0.2, radii: [0.5, 0.5, 0.5, 0.5] as [number, number, number, number] };
	it('keeps the gap and the rounded corner where the neighbour does not reach', () => {
		// The owner's Converter beside a shorter ONE thing: its top-right corner stays round, and its side steps
		// out only where ONE thing begins.
		const conv = { moduleId: 'conv', x: 2, y: 16, w: 9, h: 5 }, one = { moduleId: 'one', x: 11, y: 18, w: 9, h: 3 };
		const [c, o] = rectangles([conv, one], [{ id: 'g', memberIds: ['conv', 'one'] }], st);
		// First the curved piece filling the inner corner above ONE thing (owner, 2026-10-08), then the tile.
		expect(c!.d).toBe('M10.78 18.22V17.7H10.8A0.5 0.5 0 0 0 11.3 18.2V18.22ZM2.7 16.2H10.3A0.5 0.5 0 0 1 10.8 16.7V18.2H11.02V20.8H2.7A0.5 0.5 0 0 1 2.2 20.3V16.7A0.5 0.5 0 0 1 2.7 16.2Z');
		expect(o!.d).toBe('M10.98 18.2H19.3A0.5 0.5 0 0 1 19.8 18.7V20.3A0.5 0.5 0 0 1 19.3 20.8H10.98Z');
	});
	it('leaves the gap open where two joins meet at a corner (no square in the inner corner)', () => {
		// A column of three with a fourth beside the middle one, as the owner's Palettes, Vector Sketch, Board and
		// Design tools: the middle one steps in at the top and bottom of the side it shares.
		const pal = { moduleId: 'pal', x: 26, y: 11, w: 6, h: 4 }, sk = { moduleId: 'sk', x: 26, y: 15, w: 6, h: 4 };
		const bo = { moduleId: 'bo', x: 26, y: 19, w: 6, h: 4 }, dt = { moduleId: 'dt', x: 32, y: 15, w: 6, h: 4 };
		const s = rectangles([pal, sk, bo, dt], [{ id: 'g', memberIds: ['pal', 'sk', 'bo', 'dt'] }], st);
		// Both inner corners beside Design tools curve (above it and below it), then the tile itself.
		expect(s.find((x) => x.id === 'sk')!.d).toBe('M31.78 15.22V14.7H31.8A0.5 0.5 0 0 0 32.3 15.2V15.22ZM31.78 18.78H32.3V18.8A0.5 0.5 0 0 0 31.8 19.3H31.78ZM26.2 14.98H31.8V15.2H32.02V18.8H31.8V19.02H26.2Z');
		expect(s.find((x) => x.id === 'pal')!.d).toContain('A0.5 0.5 0 0 1 31.8 11.7V15.02'); // its free top-right still round
	});
	it('draws every inner-corner piece the same way round as the tile, so overlaps never cancel out', () => {
		const conv = { moduleId: 'conv', x: 2, y: 16, w: 9, h: 5 }, one = { moduleId: 'one', x: 11, y: 18, w: 9, h: 3 };
		const pal = { moduleId: 'pal', x: 26, y: 11, w: 6, h: 4 }, sk = { moduleId: 'sk', x: 26, y: 15, w: 6, h: 4 };
		const bo = { moduleId: 'bo', x: 26, y: 19, w: 6, h: 4 }, dt = { moduleId: 'dt', x: 32, y: 15, w: 6, h: 4 };
		const all = [...rectangles([conv, one], [{ id: 'a', memberIds: ['conv', 'one'] }], st), ...rectangles([pal, sk, bo, dt], [{ id: 'b', memberIds: ['pal', 'sk', 'bo', 'dt'] }], st)];
		// Each piece's corners, arcs taken as straight: its signed area (screen coordinates) is positive, clockwise.
		for (const s of all)
			for (const sub of s.d.split('Z').filter(Boolean)) {
				const pts: [number, number][] = [];
				let at: [number, number] = [0, 0];
				for (const cmd of sub.match(/[MHVA][^MHVA]*/g) ?? []) {
					const v = cmd.slice(1).trim().split(/\s+/).map(Number);
					at = cmd[0] === 'M' ? [v[0]!, v[1]!] : cmd[0] === 'H' ? [v[0]!, at[1]] : cmd[0] === 'V' ? [at[0], v[0]!] : [v[5]!, v[6]!];
					pts.push(at);
				}
				const area = pts.reduce((t, u, k) => t + u[0] * pts[(k + 1) % pts.length]![1] - pts[(k + 1) % pts.length]![0] * u[1], 0);
				expect(area).toBeGreaterThan(0);
			}
	});
});
