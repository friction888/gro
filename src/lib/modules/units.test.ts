import { describe, expect, it } from 'vitest';
import { bytes, rate, uptime } from './units';

describe('units', () => {
	it('bytes in powers of 1000, three figures at most', () => {
		expect(bytes(774_000_000_000)).toBe('774 GB');
		expect(bytes(9_123_000_000)).toBe('9.1 GB');
		expect(bytes(512)).toBe('512 B');
		expect(bytes(4_097_000_000_000)).toBe('4.1 TB');
	});
	it('speeds in bytes or bits', () => {
		expect(rate(1_200_000)).toBe('1.2 MB/s');
		expect(rate(1_200_000, true)).toBe('9.6 Mbit/s');
		expect(rate(0, true)).toBe('0 bit/s');
	});
	it('uptime', () => {
		expect(uptime(3 * 86400 + 4 * 3600 + 60)).toBe('3 days, 4 h');
		expect(uptime(4 * 3600 + 12 * 60)).toBe('4 h 12 min');
		expect(uptime(86400, true)).toBe('1 dag, 0 h');
	});
});
