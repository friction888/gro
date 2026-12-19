// Calendar links (.ics) for the Calendar module (owner's call, 2026-10-03): read with ical.js, so repeating
// events, their exceptions, time zones and all-day events come out right. The page gets a short list of
// events in the range it shows, never the whole file.
import ICAL from 'ical.js';
import { fetchBytes } from '#lib/server/fetcher.js';
import { plainNotes } from '#lib/modules/calendar.js';

/** An event: all-day ones give dates (2026-10-03, end not included), others moments in time (ISO). `place`,
 * `notes` (plain text) and `link` when the calendar has them; `colour` (#rrggbb) when the link carries one (the
 * COLOR line some calendars write; Google's links do not). */
export type CalEvent = { title: string; start: string; end: string; allDay: boolean; place?: string; notes?: string; link?: string; colour?: string };

/** The colour an event or its calendar names: #rrggbb, or a CSS colour name the browser knows. */
const colourOf = (v: unknown) => {
	const c = String(v ?? '').trim();
	return /^#[0-9a-f]{6}$/i.test(c) || /^[a-z]{3,20}$/i.test(c) ? c.toLowerCase() : '';
};

/** What an event says besides its time, the empty ones left out. */
function extras(v: ICAL.Component, calColour: string) {
	const place = String(v.getFirstPropertyValue('location') ?? '').trim();
	const notes = plainNotes(String(v.getFirstPropertyValue('description') ?? ''));
	const url = String(v.getFirstPropertyValue('url') ?? '').trim();
	const colour = colourOf(v.getFirstPropertyValue('color')) || calColour;
	return { ...(place && { place }), ...(notes && { notes }), ...(/^https?:\/\//i.test(url) && { link: url }), ...(colour && { colour }) };
}

const MAX_STEPS = 5000; // a daily event over many years; enough, and a cap on a runaway rule

export function eventsBetween(ics: string, from: Date, to: Date): CalEvent[] {
	const cal = new ICAL.Component(ICAL.parse(ics));
	for (const tz of cal.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(tz);
	const vevents = cal.getAllSubcomponents('vevent').filter((v) => v.getFirstPropertyValue('status') !== 'CANCELLED');
	// Changed single occurrences of a repeating event ("exceptions") belong to their event.
	const masters = new Map<string, ICAL.Event>();
	const exceptions: ICAL.Event[] = [];
	for (const v of vevents) {
		const e = new ICAL.Event(v);
		if (e.isRecurrenceException()) exceptions.push(e);
		else masters.set(e.uid, e);
	}
	for (const x of exceptions) masters.get(x.uid)?.relateException(x);

	const calColour = colourOf(cal.getFirstPropertyValue('color') ?? cal.getFirstPropertyValue('x-apple-calendar-color')?.toString().slice(0, 7));
	const out: CalEvent[] = [];
	const add = (title: string, start: ICAL.Time, end: ICAL.Time, item: ICAL.Event) => {
		const allDay = start.isDate;
		const [s, e] = allDay ? [start.toString(), end.toString()] : [start.toJSDate().toISOString(), end.toJSDate().toISOString()];
		const [a, b] = allDay ? [new Date(s + 'T00:00'), new Date(e + 'T00:00')] : [new Date(s), new Date(e)];
		if (b > from && a < to) out.push({ title, start: s, end: e, allDay, ...extras(item.component, calColour) });
	};
	for (const e of masters.values()) {
		const title = e.summary || '(no title)';
		const end = e.endDate ?? e.startDate;
		if (!e.isRecurring()) {
			add(title, e.startDate, end, e);
			continue;
		}
		const it = e.iterator();
		for (let n = 0, next = it.next(); next && n < MAX_STEPS; n++, next = it.next()) {
			if (next.toJSDate() >= to) break;
			const o = e.getOccurrenceDetails(next);
			add(o.item.summary || title, o.startDate, o.endDate, o.item);
		}
	}
	return out.sort((a, b) => (a.start < b.start ? -1 : 1));
}

// The events read from a kept file, for one range: reading a big calendar takes the server 1–2 s, during which it
// answers nothing else (bookmark icons waited for it on every new tab; speed review, 2026-11-22). Kept as long as
// the file is the same one.
const read = new Map<string, { text: string; events: CalEvent[] }>();

/** `eventsBetween`, kept for each address and range while the file is unchanged. */
export function eventsKept(address: string, text: string, from: Date, to: Date): CalEvent[] {
	const key = `${address} ${from.toISOString()} ${to.toISOString()}`;
	const hit = read.get(key);
	if (hit?.text === text) return hit.events;
	const events = eventsBetween(text, from, to);
	if (read.size > 40) read.delete(read.keys().next().value!);
	read.set(key, { text, events });
	return events;
}

// The file itself, kept 10 minutes, so ten tabs or a month flip cost no new fetch.
const TTL = 10 * 60_000;
const cache = new Map<string, { at: number; text: string }>();

/** The calendar file at `url` (webcal:// is https), by the same rules as all outside fetches. */
export async function calendarText(url: string): Promise<{ text: string } | { error: string; status: number }> {
	const address = url.trim().replace(/^webcal:\/\//i, 'https://');
	const hit = cache.get(address);
	if (hit && Date.now() - hit.at < TTL) return { text: hit.text };
	// Calendars of many years run to a few MB.
	const got = await fetchBytes(address, 8 * 1024 * 1024, true); // the owner's own link
	if (!got || got.status >= 400) return hit ? { text: hit.text } : { error: 'That calendar link could not be read.', status: 502 };
	const text = got.body.toString('utf8');
	if (!text.includes('BEGIN:VCALENDAR')) return { error: 'That link is not a calendar (.ics).', status: 422 };
	if (cache.size > 20) cache.delete(cache.keys().next().value!);
	cache.set(address, { at: Date.now(), text });
	return { text };
}
