import { describe, expect, it } from 'vitest';
import { averages, chart, readResult, readResults, speed } from './speedtest';

const result = (at: string, download_bits: number, upload_bits: number, ping: number, status = 'completed') => ({ id: 1, ping, download: download_bits / 8, upload: upload_bits / 8, download_bits, upload_bits, status, created_at: at, data: { server: { name: 'Stockholm' } } });

describe('Speed test', () => {
	it('a result read: bits a second (from bytes too), ping, server, failed ones marked', () => {
		expect(readResult(result('2026-11-01T10:00:00Z', 940e6, 410e6, 8.24))).toEqual({ at: Date.parse('2026-11-01T10:00:00Z'), down: 940e6, up: 410e6, ping: 8.2, server: 'Stockholm', ok: true });
		expect(readResult({ download: 1e6, upload: 5e5, ping: 10, created_at: '2026-11-01T10:00:00Z' })!.down).toBe(8e6);
		expect(readResult({ ...result('2026-11-01T10:00:00Z', 0, 0, 0, 'failed') })!.ok).toBe(false);
		expect(readResult({ download: 1 })).toBeNull();
	});

	it('a list read, oldest first; the averages of the ones that worked', () => {
		const list = readResults({ data: [result('2026-11-02T10:00:00Z', 900e6, 400e6, 10), result('2026-11-01T10:00:00Z', 700e6, 200e6, 20), result('2026-11-01T12:00:00Z', 0, 0, 0, 'failed')] });
		expect(list.map((r) => r.down)).toEqual([700e6, 0, 900e6]);
		expect(averages(list)).toEqual({ down: 800e6, up: 300e6, ping: 15 });
		expect(averages([])).toBeNull();
	});

	it('the chart: the fastest at the top, time across, failed ones as marks', () => {
		const from = Date.parse('2026-11-01T00:00:00Z');
		const list = readResults([result('2026-11-01T00:00:00Z', 500e6, 100e6, 10), result('2026-11-01T12:00:00Z', 0, 0, 0, 'failed'), result('2026-11-02T00:00:00Z', 1000e6, 200e6, 10)]);
		const c = chart(list, from, from + 86_400_000, 100, 50);
		expect(c.down).toBe('M0 25L100 0');
		expect(c.up).toBe('M0 45L100 40');
		expect(c.failed).toEqual([50]);
		expect(c.top).toBe(1000e6);
	});

	it('speeds, short', () => {
		expect([speed(940e6), speed(1.234e9), speed(85.34e6), speed(0)]).toEqual(['940 Mbit/s', '1.2 Gbit/s', '85.3 Mbit/s', '0 bit/s']);
	});
});
