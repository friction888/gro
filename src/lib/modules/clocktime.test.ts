import { describe, expect, it } from 'vitest';
import { dateText, partsIn, placeOf, timeText } from './clocktime';

const at = new Date('2026-10-01T10:05:09Z'); // a Thursday

describe('what a Clock shows', () => {
	it('the time in another time zone', () => {
		expect(partsIn(at, 'Europe/Stockholm')).toEqual({ h: 12, m: 5, s: 9 });
		expect(partsIn(at, 'America/New_York')).toEqual({ h: 6, m: 5, s: 9 });
		expect(timeText(at, { locale: 'en-GB', tz: 'Asia/Tokyo', h24: true, seconds: true })).toBe('19:05:09');
		expect(placeOf('America/New_York')).toBe('New York');
	});
	it('the date in three formats', () => {
		const o = { locale: 'en-GB', tz: 'Europe/Stockholm' };
		expect(dateText(at, { ...o, format: 'long' })).toBe('Thursday 1 October');
		expect(dateText(at, { ...o, format: 'short' })).toBe('Thu 1 Oct');
		expect(dateText(at, { ...o, format: 'numeric' })).toBe('2026-10-01');
	});
});
