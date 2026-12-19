import { beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_PATH = ':memory:'; // never the real gro.db
let b: typeof import('./backups');
beforeAll(async () => {
	b = await import('./backups');
});

describe('Backups, gro side', () => {
	it('one key, made once; only it lets a check-in in', () => {
		const key = b.checkinKey();
		expect(key).toMatch(/^[\w-]{20}$/);
		expect(b.checkinKey()).toBe(key);
		expect(b.keyMatches(key)).toBe(true);
		expect(b.keyMatches('')).toBe(false);
		expect(b.keyMatches(key.slice(1) + 'x')).toBe(false);
	});

	it('check-ins kept per job, newest first, the last 50; a job forgotten', () => {
		for (let i = 0; i < 55; i++) b.checkIn('nightly', i !== 54, '', 1000 + i);
		b.checkIn('db', true, 'x'.repeat(300), 5000);
		const logs = b.jobLogs();
		const nightly = logs.find((l) => l.job === 'nightly')!;
		expect(nightly.checkins).toHaveLength(50);
		expect(nightly.checkins[0]).toEqual({ at: 1054, ok: false, note: '' });
		expect(logs.find((l) => l.job === 'db')!.checkins[0]!.note).toHaveLength(200);
		b.forgetJob('db');
		expect(b.jobLogs().map((l) => l.job)).toEqual(['nightly']);
		b.clearCheckins();
		expect(b.jobLogs()).toEqual([]);
	});
});
