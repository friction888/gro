// Google Calendar for the Calendar module (owner, 2026-10-19): Google's calendar link (.ics) carries no event colours,
// so the owner can sign in with Google instead and gro reads their calendars through Google's Calendar API, each event
// in the colour picked for it in Google Calendar (else its calendar's). The owner's own "Desktop app" client on
// Google Cloud (its Client ID and secret in Settings → Connections); a desktop client may send the login back to any
// 127.0.0.1 address, so gro needs no address registered with Google. gro's side in src/lib/server/google.ts. Pure.
import { plainNotes, type CalEvent } from '#lib/modules/calendar.js';

/** Read-only: gro never changes the calendar. */
export const SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';

/** Google Calendar's event colours as its app shows them (the API's own list still has the old, paler ones). */
export const EVENT_COLOURS: Record<string, string> = {
	'1': '#7986cb', // Lavender
	'2': '#33b679', // Sage
	'3': '#8e24aa', // Grape
	'4': '#e67c73', // Flamingo
	'5': '#f6bf26', // Banana
	'6': '#f4511e', // Tangerine
	'7': '#039be5', // Peacock
	'8': '#616161', // Graphite
	'9': '#3f51b5', // Blueberry
	'10': '#0b8043', // Basil
	'11': '#d50000' // Tomato
};

/** The Client ID and secret as pasted into one field: the ID, a space (or colon), then the secret. */
export function readClient(text: string): { id: string; secret: string } | null {
	const [id = '', secret = ''] = text.trim().split(/[\s:]+/);
	return id.endsWith('.apps.googleusercontent.com') && secret ? { id, secret } : null;
}

/** Google sends a desktop client's login back to 127.0.0.1 only: gro's own address when it is there, else '' (the
 * owner then pastes the address Google sent them to, PASTE_REDIRECT). */
export function redirectFor(origin: string): string {
	try {
		const u = new URL(origin);
		if (u.hostname === 'localhost') u.hostname = '127.0.0.1';
		return u.hostname === '127.0.0.1' ? `${u.origin}/api/google/callback` : '';
	} catch {
		return '';
	}
}
export const PASTE_REDIRECT = 'http://127.0.0.1:8765/callback';

export const authorizeUrl = (clientId: string, redirect: string, challenge: string, state: string) =>
	`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: clientId, redirect_uri: redirect, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', code_challenge: challenge, code_challenge_method: 'S256', state })}`;

/** The code and state from the address Google sent the owner to, pasted whole. */
export function readPasted(text: string): { code: string; state: string } | null {
	try {
		const q = new URL(text.trim()).searchParams;
		const [code, state] = [q.get('code') ?? '', q.get('state') ?? ''];
		return code && state ? { code, state } : null;
	} catch {
		return null;
	}
}

import { str } from '#lib/modules/str.js';
const hex = (v: unknown) => (/^#[0-9a-f]{6}$/i.test(str(v)) ? str(v).toLowerCase() : '');

/** One calendar's events from Google's answer (`items` of events.list with singleEvents), as the Calendar's events;
 * `colour` is the calendar's own. Cancelled ones left out. */
export function readEvents(answer: unknown, colour = ''): CalEvent[] {
	const items = (answer as { items?: unknown })?.items;
	return (Array.isArray(items) ? items : []).flatMap((e: any): CalEvent[] => {
		if (!e || e.status === 'cancelled') return [];
		const allDay = !!str(e.start?.date);
		const start = allDay ? str(e.start.date) : str(e.start?.dateTime);
		const end = allDay ? str(e.end?.date) || start : str(e.end?.dateTime) || start;
		if (!start || (!allDay && Number.isNaN(Date.parse(start)))) return [];
		const place = str(e.location).trim();
		const notes = plainNotes(str(e.description));
		const link = /^https:\/\//.test(str(e.htmlLink)) ? str(e.htmlLink) : '';
		const c = EVENT_COLOURS[str(e.colorId)] ?? hex(colour);
		return [{
			title: str(e.summary).trim() || '(no title)',
			start: allDay ? start : new Date(start).toISOString(),
			end: allDay ? end : new Date(end).toISOString(),
			allDay,
			...(place && { place }),
			...(notes && { notes }),
			...(link && { link }),
			...(c && { colour: c })
		}];
	});
}

/** The calendars shown in the owner's Google Calendar (ticked in its list), with their colours. */
export function readCalendars(answer: unknown): { id: string; colour: string }[] {
	const items = (answer as { items?: unknown })?.items;
	return (Array.isArray(items) ? items : []).filter((c: any) => str(c?.id) && c.selected && !c.hidden).map((c: any) => ({ id: str(c.id), colour: hex(c.backgroundColor) }));
}
