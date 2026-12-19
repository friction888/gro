import { describe, expect, it } from 'vitest';
import { eventsBetween } from './calendar';

const ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//test//EN
BEGIN:VTIMEZONE
TZID:Europe/Stockholm
BEGIN:STANDARD
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
END:STANDARD
BEGIN:DAYLIGHT
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
END:DAYLIGHT
END:VTIMEZONE
BEGIN:VEVENT
UID:dentist
DTSTART;TZID=Europe/Stockholm:20261006T140000
DTEND;TZID=Europe/Stockholm:20261006T150000
SUMMARY:Dentist
END:VEVENT
BEGIN:VEVENT
UID:bday
DTSTART;VALUE=DATE:19860509
DTEND;VALUE=DATE:19860510
RRULE:FREQ=YEARLY
SUMMARY:Kalle
END:VEVENT
BEGIN:VEVENT
UID:standup
DTSTART;TZID=Europe/Stockholm:20260928T090000
DTEND;TZID=Europe/Stockholm:20260928T091500
RRULE:FREQ=WEEKLY;BYDAY=MO
SUMMARY:Standup
END:VEVENT
BEGIN:VEVENT
UID:standup
RECURRENCE-ID;TZID=Europe/Stockholm:20261005T090000
DTSTART;TZID=Europe/Stockholm:20261005T100000
DTEND;TZID=Europe/Stockholm:20261005T101500
SUMMARY:Standup (moved)
END:VEVENT
BEGIN:VEVENT
UID:gone
DTSTART;VALUE=DATE:20261008
STATUS:CANCELLED
SUMMARY:Cancelled
END:VEVENT
END:VCALENDAR`;

describe('eventsBetween', () => {
	const ev = eventsBetween(ICS, new Date('2026-10-01T00:00:00Z'), new Date('2026-10-15T00:00:00Z'));
	it('a timed event in its own time zone', () => {
		expect(ev.find((e) => e.title === 'Dentist')).toEqual({ title: 'Dentist', start: '2026-10-06T12:00:00.000Z', end: '2026-10-06T13:00:00.000Z', allDay: false });
	});
	it('repeating events within the range, with a moved occurrence; cancelled ones left out', () => {
		expect(ev.filter((e) => e.title.startsWith('Standup')).map((e) => [e.title, e.start])).toEqual([
			['Standup (moved)', '2026-10-05T08:00:00.000Z'],
			['Standup', '2026-10-12T07:00:00.000Z']
		]);
		expect(ev.some((e) => e.title === 'Cancelled')).toBe(false);
	});
	it('a yearly all-day event, as dates', () => {
		expect(eventsBetween(ICS, new Date('2027-05-01'), new Date('2027-06-01')).filter((e) => e.allDay)).toEqual([{ title: 'Kalle', start: '2027-05-09', end: '2027-05-10', allDay: true }]);
	});
	it('with its place, notes as plain text, link and colour', () => {
		const ics = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:gig
DTSTART:20261020T180000Z
DTEND:20261020T210000Z
SUMMARY:Gig
LOCATION:Debaser\, Göteborg
DESCRIPTION:Doors 19:00<br>Bring <b>tickets</b> &amp; ID
URL:https://debaser.se/gig
COLOR:Tomato
END:VEVENT
END:VCALENDAR`;
		expect(eventsBetween(ics, new Date('2026-10-20'), new Date('2026-10-21'))[0]).toEqual({
			title: 'Gig', start: '2026-10-20T18:00:00.000Z', end: '2026-10-20T21:00:00.000Z', allDay: false,
			place: 'Debaser, Göteborg', notes: 'Doors 19:00\nBring tickets & ID', link: 'https://debaser.se/gig', colour: 'tomato'
		});
	});
});
