import { error, json } from '@sveltejs/kit';
import { calendarText, eventsKept } from '#lib/server/calendar.js';
import { refuse } from '#lib/server/fetcher.js';

// Events from a calendar link for the Calendar module, between two moments.
// GET /api/calendar?url=https://…/basic.ics&from=2026-09-28T00:00:00Z&to=2026-12-01T00:00:00Z
export async function GET({ url }) {
	// The browser tests never reach the internet (they stub this route).
	if (process.env.GRO_TEST === '1') error(404, 'No calendar (test)');
	const link = (url.searchParams.get('url') ?? '').trim().replace(/^webcal:\/\//i, 'https://');
	const why = refuse(link);
	if (why) error(400, why);
	const [from, to] = [new Date(url.searchParams.get('from') ?? ''), new Date(url.searchParams.get('to') ?? '')];
	if (isNaN(+from) || isNaN(+to) || to <= from) error(400, 'A range is needed.');
	const got = await calendarText(link);
	if ('error' in got) error(got.status, got.error);
	try {
		return json(eventsKept(link, got.text, from, to));
	} catch {
		error(422, 'That calendar could not be read.');
	}
}
