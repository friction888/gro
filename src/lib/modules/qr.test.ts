import { describe, expect, it } from 'vitest';
import { qrPath } from './qr';

describe('QR handoff', () => {
	it('draws a link as squares on a grid, with a blank edge', () => {
		const q = qrPath('https://gro.se', 2)!;
		expect(q.size).toBe(21 + 4); // the smallest QR code (21 squares) and two blank on each side
		expect(q.d.startsWith('M2 2h1v1h-1z')).toBe(true); // the corner finder starts inside the edge
		expect(q.d).not.toMatch(/M[01] /); // nothing in the blank edge
	});

	it('draws nothing for nothing, or for too much', () => {
		expect(qrPath('  ')).toBeNull();
		expect(qrPath('x'.repeat(5000))).toBeNull();
	});
});
