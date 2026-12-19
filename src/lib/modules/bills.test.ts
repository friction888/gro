import { describe, expect, it } from 'vitest';
import { money, nextCharge, readBills, totals, upcoming, when, type Bill } from './bills';

const b = (name: string, price: number, every: Bill['every'], date: string): Bill => ({ name, price, every, date });
const iso = (d: Date | null) => d && `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = new Date(2026, 9, 7, 15); // 7 October 2026, afternoon

describe('Subscriptions and bills', () => {
	it('rolls a charge date on to the next one from today', () => {
		expect(iso(nextCharge(b('S', 1, 'month', '2026-10-07'), today))).toBe('2026-10-07'); // today counts
		expect(iso(nextCharge(b('S', 1, 'month', '2025-01-15'), today))).toBe('2026-10-15');
		expect(iso(nextCharge(b('S', 1, 'month', '2026-01-31'), new Date(2026, 1, 3)))).toBe('2026-02-28'); // the month's last day
		expect(iso(nextCharge(b('S', 1, 'month', '2026-01-31'), new Date(2026, 2, 3)))).toBe('2026-03-31'); // and back to the 31st
		expect(iso(nextCharge(b('S', 1, 'year', '2019-03-01'), today))).toBe('2027-03-01');
		expect(iso(nextCharge(b('S', 1, 'week', '2026-09-01'), today))).toBe('2026-10-13');
		expect(iso(nextCharge(b('S', 1, 'quarter', '2026-12-24'), today))).toBe('2026-12-24'); // a future date stays
		expect(nextCharge(b('S', 1, 'month', 'soon'), today)).toBeNull();
	});

	it('adds up what they cost a month and a year', () => {
		const t = totals([b('A', 120, 'month', '2026-01-01'), b('B', 1200, 'year', '2026-01-01'), b('C', 300, 'quarter', '2026-01-01')]);
		expect(t.month).toBe(320);
		expect(t.year).toBe(3840);
		expect(totals([b('W', 12, 'week', '2026-01-01')]).month).toBe(52);
	});

	it('lists the next charges soonest first, and says when', () => {
		const list = upcoming([b('Late', 1, 'year', '2026-12-01'), b('Soon', 1, 'month', '2026-09-08'), b('Now', 1, 'month', '2026-10-07')], today);
		expect(list.map((x) => [x.name, x.days])).toEqual([['Now', 0], ['Soon', 1], ['Late', 55]]);
		expect(when(0, today)).toBe('today');
		expect(when(1, today)).toBe('tomorrow');
		expect(when(5, today)).toBe('in 5 days');
		expect(when(55, new Date(2026, 11, 1))).toBe('1 Dec');
	});

	it('writes money as people do, and reads the list safely', () => {
		expect(money(119, 'SEK').replace(/\s/g, ' ')).toBe('119 kr');
		expect(money(9.99, 'EUR')).toBe('€9.99');
		expect(money(1234.5, 'SEK', true).replace(/\s/g, ' ')).toBe('1 235 kr');
		expect(readBills('[{"name":"A","price":1,"every":"month","date":"2026-01-01"},{"name":"B","price":"x","every":"month","date":""}]')).toHaveLength(1);
		expect(readBills('nope')).toEqual([]);
	});
});
