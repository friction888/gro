import { describe, expect, it } from 'vitest';
import { fillLive, greeting, isLive, isoWeek } from './livetext';

describe('live text', () => {
	const at = (h: number, m = 0) => new Date(2026, 8, 28, h, m); // Monday 28 September 2026
	it('greets by the time of day', () => {
		expect([5, 11, 12, 17, 18, 22, 23, 2].map((h) => greeting(at(h)))).toEqual([
			'Good morning', 'Good morning', 'Good afternoon', 'Good afternoon', 'Good evening', 'Good evening', 'Good night', 'Good night'
		]);
	});
	it('fills in greeting, date and time, and leaves other text alone', () => {
		expect(fillLive('{greeting}, friend. {date}, {time}', at(9, 5))).toBe('Good morning, friend. Monday 28 September, 09:05');
		expect(fillLive('gro {other}', at(9))).toBe('gro {other}');
		expect([isLive('{date}'), isLive('gro')]).toEqual([true, false]);
	});
	it('fills in the day, the week, the year and your name', () => {
		const d = new Date(2026, 9, 1, 9, 30); // Thursday 1 October 2026, week 40
		expect(fillLive('{greeting}, {name}! {day}, week {week}, {year}', d, 'en-GB', 'Alex')).toBe('Good morning, Alex! Thursday, week 40, 2026');
		expect(isoWeek(new Date(2027, 0, 1))).toBe(53); // a Friday: still 2026's last week
		expect(isoWeek(new Date(2024, 11, 30))).toBe(1); // a Monday: already 2025's first week
		expect(isLive('Hi {name}')).toBe(true);
	});
});
