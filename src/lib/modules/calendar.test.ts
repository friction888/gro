import { describe, expect, it } from 'vitest';
import { addOwn, dayColours, dayKey, daysOf, onceEach, isoWeek, monthGrid, ownEvents, removeOwn } from './calendar';

describe('monthGrid', () => {
	it('October 2026: five weeks from Monday 28 September to Sunday 1 November', () => {
		const g = monthGrid(2026, 9);
		expect(g).toHaveLength(5);
		expect(dayKey(g[0]![0]!)).toBe('2026-09-28');
		expect(dayKey(g[4]![6]!)).toBe('2026-11-01');
	});
	it('a month starting on a Monday starts with it', () => {
		expect(dayKey(monthGrid(2026, 5)[0]![0]!)).toBe('2026-06-01');
	});
});

describe('isoWeek', () => {
	it('week numbers as in Sweden', () => {
		expect(isoWeek(new Date(2026, 9, 3))).toBe(40);
		expect(isoWeek(new Date(2027, 0, 1))).toBe(53);
		expect(isoWeek(new Date(2026, 0, 1))).toBe(1);
	});
});

describe('daysOf', () => {
	it('an all-day event over two days; a timed one on its day', () => {
		expect(daysOf({ title: '', start: '2026-10-09', end: '2026-10-11', allDay: true })).toEqual(['2026-10-09', '2026-10-10']);
		expect(daysOf({ title: '', start: new Date(2026, 9, 6, 14).toISOString(), end: new Date(2026, 9, 6, 15).toISOString(), allDay: false })).toEqual(['2026-10-06']);
	});
});

describe('events added in gro', () => {
	it('lines become events: timed ones last an hour, without a time all day', () => {
		const ev = ownEvents('2026-10-06 14:00 Dentist\nnot an event\n2026-10-09 Kalle 40');
		expect(ev).toHaveLength(2);
		expect(ev[0]).toMatchObject({ title: 'Dentist', allDay: false, own: 0 });
		expect(new Date(ev[0]!.start).getHours()).toBe(14);
		expect(ev[1]).toEqual({ title: 'Kalle 40', start: '2026-10-09', end: '2026-10-10', allDay: true, own: 2 });
	});
	it('added in date order, and removed by line', () => {
		const text = addOwn('2026-10-09 Kalle 40', '2026-10-06', '14:00', '  Dentist ');
		expect(text).toBe('2026-10-06 14:00 Dentist\n2026-10-09 Kalle 40');
		expect(removeOwn(text, 0)).toBe('2026-10-09 Kalle 40');
		expect(addOwn('', '2026-10-06', '', 'Party')).toBe('2026-10-06 Party');
	});
});

describe('two sources, one calendar', () => {
	const plain = { title: 'Gig', start: '2026-10-20T18:00:00.000Z', end: '2026-10-20T21:00:00.000Z', allDay: false };
	const red = { ...plain, start: '2026-10-20T20:00:00+02:00', colour: '#d50000' };
	it('keeps each event once, the coloured one', () => {
		expect(onceEach([plain, red])).toEqual([red]);
		expect(onceEach([red, plain])).toEqual([red]);
	});
	it("gives each day its events' colours, each once, at most three", () => {
		const day = (colour?: string) => ({ title: 'x', start: '2026-10-20', end: '2026-10-21', allDay: true, ...(colour && { colour }) });
		expect(dayColours([day('#a'), day('#a'), day(), day('#b'), day('#c')]).get('2026-10-20')).toEqual(['#a', '', '#b']);
	});
});

