import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_PATH = ':memory:'; // never the real gro.db (files go to a temporary folder)
let d: typeof import('./drops');
beforeAll(async () => {
	d = await import('./drops');
});
const stream = (s: string) => new Blob([s]).stream();

describe('LAN drop', () => {
	it('keeps text and files newest first, and sweeps them when their time is up', async () => {
		const t = d.addText('Wi-Fi password is in the drawer\nsecond line', 'desktop', 24, 1000);
		expect(t.name).toBe('Wi-Fi password is in the drawer');
		const f = await d.addFile(stream('photo bytes'), '../../etc/cat.jpg', 'image/jpeg', 'phone', 1, 2000);
		expect(f).toMatchObject({ name: '_.._etc_cat.jpg', type: 'image/jpeg', size: 11, source: 'phone' });
		expect(readFileSync(d.filePath(f.id), 'utf8')).toBe('photo bytes');
		expect(d.listDrops(3000).map((x) => x.kind)).toEqual(['file', 'text']);
		d.sweep(2000 + 3_600_000); // the file's hour is up, the text's day is not
		expect(d.listDrops(2000 + 3_600_000).map((x) => x.kind)).toEqual(['text']);
		expect(existsSync(d.filePath(f.id))).toBe(false);
	});

	it('refuses empty things and keeps the hours in bounds', async () => {
		expect(() => d.addText('   ', 'desktop', 24)).toThrow('Nothing to send.');
		await expect(d.addFile(stream(''), 'x', 'text/plain', 'desktop', 24)).rejects.toThrow('empty');
		expect([d.keepHours(undefined), d.keepHours(0.2), d.keepHours(500)]).toEqual([24, 1, 168]);
		expect(d.safeName('')).toBe('file');
		expect(d.phoneAddresses('5173').every((a) => a.startsWith('http://') && a.endsWith(':5173'))).toBe(true);
	});
});

describe('LAN drop ids (security review, 2026-11-22)', () => {
	it('never names a file outside the drops folder', () => {
		expect(() => d.filePath('../gro.db')).toThrow();
		expect(() => d.removeDrop('../gro.db')).not.toThrow();
		expect(d.filePath('0b6f3c1e-8a2d-4c5e-9f10-123456789abc')).toMatch(/0b6f3c1e-8a2d-4c5e-9f10-123456789abc$/);
	});
});
