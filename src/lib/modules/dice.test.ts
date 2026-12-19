import { describe, expect, it } from 'vitest';
import { apply, faceOf, facing, numbers, rollOf, solid } from './dice';

describe('dice', () => {
	it('builds each role-playing die with its number of faces, all flat and facing out', () => {
		for (const [sides, faces] of [[4, 4], [6, 6], [8, 8], [10, 10], [12, 12], [20, 20], [100, 10]] as const) {
			const s = solid(sides);
			expect(s.faces).toHaveLength(faces);
			for (const f of s.faces) {
				const { centre, normal } = faceOf(s, f);
				expect(normal[0] * centre[0] + normal[1] * centre[1] + normal[2] * centre[2]).toBeGreaterThan(0); // outward
			}
		}
		expect(solid(10).faces.every((f) => f.length === 4)).toBe(true); // kites, not triangles
	});
	it('turns a face towards the viewer when it lands', () => {
		const s = solid(20);
		for (const f of s.faces) expect(apply(facing(s, f), faceOf(s, f).normal)[2]).toBeCloseTo(1, 6); // straight on
	});
	it("numbers each face once, a d6's opposite faces adding up to 7", () => {
		for (const sides of [4, 6, 8, 10, 12, 20]) expect([...numbers(solid(sides))].sort((a, b) => a - b)).toEqual(Array.from({ length: sides }, (_, i) => i + 1));
		const s = solid(6);
		const n = numbers(s);
		s.faces.forEach((f, i) => {
			const across = s.faces.findIndex((g) => faceOf(s, g).normal.every((c, k) => Math.abs(c + faceOf(s, f).normal[k]!) < 1e-9));
			expect(n[i]! + n[across]!).toBe(7);
		});
	});
	it('rolls from 1 to the number of sides', () => {
		expect(rollOf(20, () => 0)).toBe(1);
		expect(rollOf(20, () => 0.9999)).toBe(20);
		expect(rollOf(100, () => 0.5)).toBe(51);
	});
});
