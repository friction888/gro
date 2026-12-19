import { describe, expect, it } from 'vitest';
import { clockText, parseLength, upcoming } from './countdown';

describe('upcoming', () => {
	const now = new Date(2026, 9, 3, 15, 30);
	it('yearly dates come back next year once passed; one-off dates are dropped; nearest first', () => {
		expect(upcoming('12-24 Christmas\n2027-06-28 Vacation\n05-14 Anna\n2026-01-01 Gone\nnot a date', now)).toEqual([
			{ name: 'Christmas', days: 82 },
			{ name: 'Anna', days: 223 },
			{ name: 'Vacation', days: 268 }
		]);
	});
	it('today is 0 days', () => {
		expect(upcoming('10-03 Today', now)).toEqual([{ name: 'Today', days: 0 }]);
	});
	it('counts calendar days across the clock change', () => {
		expect(upcoming('10-26 After', new Date(2026, 9, 24, 23, 0))[0]!.days).toBe(2);
	});
});

describe('clockText', () => {
	it('minutes and seconds, hours when needed, rounded up', () => {
		expect(clockText(600_000)).toBe('10:00');
		expect(clockText(59_001)).toBe('1:00');
		expect(clockText(3_725_000)).toBe('1:02:05');
		expect(clockText(-5)).toBe('0:00');
	});
});

describe('parseLength', () => {
	it('minutes alone, minutes and seconds, or hours too', () => {
		expect(parseLength('10')).toBe(600);
		expect(parseLength(' 1:30 ')).toBe(90);
		expect(parseLength('1:00:00')).toBe(3600);
	});
	it('nothing that is not a length', () => {
		expect(parseLength('')).toBeNull();
		expect(parseLength('abc')).toBeNull();
		expect(parseLength('0')).toBeNull();
		expect(parseLength('1:2:3:4')).toBeNull();
	});
});
