import { describe, expect, it } from 'vitest';
import { readCalendars, readClient, readEvents, readPasted, redirectFor } from './gcal';

describe('Google Calendar', () => {
	it('reads the client pasted as ID and secret', () => {
		expect(readClient('123-abc.apps.googleusercontent.com GOCSPX-xyz')).toEqual({ id: '123-abc.apps.googleusercontent.com', secret: 'GOCSPX-xyz' });
		expect(readClient(' 123-abc.apps.googleusercontent.com:GOCSPX-xyz ')).toEqual({ id: '123-abc.apps.googleusercontent.com', secret: 'GOCSPX-xyz' });
		expect(readClient('123-abc.apps.googleusercontent.com')).toBeNull();
	});
	it('sends the login back to gro only at 127.0.0.1', () => {
		expect(redirectFor('http://localhost:4760')).toBe('http://127.0.0.1:4760/api/google/callback');
		expect(redirectFor('http://nas:4760')).toBe('');
		expect(readPasted('http://127.0.0.1:8765/callback?state=s&code=4/abc&scope=x')).toEqual({ code: '4/abc', state: 's' });
	});
	it("gives each event the colour picked in Google Calendar, else its calendar's", () => {
		const answer = {
			items: [
				{ summary: 'Gig', start: { dateTime: '2026-10-20T20:00:00+02:00' }, end: { dateTime: '2026-10-20T23:00:00+02:00' }, location: 'Debaser', description: 'Doors <b>19</b>', htmlLink: 'https://www.google.com/calendar/event?eid=x', colorId: '11' },
				{ summary: 'Holiday', start: { date: '2026-10-22' }, end: { date: '2026-10-24' } },
				{ summary: 'Gone', status: 'cancelled', start: { date: '2026-10-22' } }
			]
		};
		expect(readEvents(answer, '#9FE1E7')).toEqual([
			{ title: 'Gig', start: '2026-10-20T18:00:00.000Z', end: '2026-10-20T21:00:00.000Z', allDay: false, place: 'Debaser', notes: 'Doors 19', link: 'https://www.google.com/calendar/event?eid=x', colour: '#d50000' },
			{ title: 'Holiday', start: '2026-10-22', end: '2026-10-24', allDay: true, colour: '#9fe1e7' }
		]);
	});
	it('reads only the calendars shown in Google Calendar', () => {
		expect(readCalendars({ items: [{ id: 'me@x', selected: true, backgroundColor: '#4986e7' }, { id: 'holidays', selected: false }, { id: 'old', selected: true, hidden: true }] })).toEqual([{ id: 'me@x', colour: '#4986e7' }]);
	});
});
