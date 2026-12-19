// Google Calendar, gro's side (owner, 2026-10-19; rules in src/lib/modules/gcal.ts). The owner's "Desktop app" client
// on Google Cloud gives a Client ID and secret (Settings → Connections → Google); signing in is Google's PKCE flow, and
// the login Google hands back is kept here in its own table (not in the export file: sign in again after restoring).
// Every call goes from here to Google; the page never sees the login.
import { createHash, randomBytes } from 'node:crypto';
import { authorizeUrl, PASTE_REDIRECT, readCalendars, readClient, readEvents, redirectFor } from '#lib/modules/gcal.js';
import type { CalEvent } from '#lib/modules/calendar.js';
import { db } from '#lib/server/db.js';
import type { Connection } from '#lib/server/connections.js';

const TIMEOUT = 10_000;
db.exec(`CREATE TABLE IF NOT EXISTS google (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
const get = (key: string) => (db.prepare('SELECT value FROM google WHERE key = ?').get(key) as { value: string } | undefined)?.value ?? '';
const put = (key: string, value: string) => db.prepare('INSERT INTO google (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
/** Forget the login (Sign out, and the browser tests' reset). */
export const logout = () => {
	db.prepare('DELETE FROM google').run();
	kept.clear();
};

const client = () => readClient((db.prepare(`SELECT * FROM connections WHERE kind = 'google' ORDER BY rowid LIMIT 1`).get() as Connection | undefined)?.secret ?? '');

export function status(origin: string) {
	const redirect = redirectFor(origin);
	return { client: !!client(), connected: !!get('refresh'), paste: !redirect };
}

// A sign-in in progress: its PKCE verifier and where Google sends it back, by its state, for ten minutes.
const pending = new Map<string, { verifier: string; redirect: string; at: number }>();
const b64url = (b: Buffer) => b.toString('base64url');

/** The address of Google's sign-in page for this gro (`origin`: the address the page has). */
export function login(origin: string): string {
	const c = client();
	if (!c) throw new Error('Add a Google connection with your Client ID and secret in Settings → Connections first.');
	for (const [k, v] of pending) if (Date.now() - v.at > 600_000) pending.delete(k);
	const verifier = b64url(randomBytes(48));
	const state = b64url(randomBytes(12));
	const redirect = redirectFor(origin) || PASTE_REDIRECT;
	pending.set(state, { verifier, redirect, at: Date.now() });
	return authorizeUrl(c.id, redirect, b64url(createHash('sha256').update(verifier).digest()), state);
}

async function tokens(body: Record<string, string>) {
	const c = client();
	if (!c) throw new Error('The Google connection is gone from Settings → Connections.');
	const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ...body, client_id: c.id, client_secret: c.secret }), signal: AbortSignal.timeout(TIMEOUT) });
	const json = await res.json().catch(() => null);
	if (json?.error === 'invalid_grant') {
		db.prepare('DELETE FROM google').run(); // the login was taken back or ran out: sign in again
		throw new Error('Google’s sign-in has run out (it lasts 7 days): Edit → Sign in with Google.');
	}
	if (!res.ok || !json?.access_token) throw new Error(json?.error_description ? `Google said: ${json.error_description}` : 'Google did not sign gro in.');
	put('access', json.access_token);
	put('expires', String(Date.now() + (Number(json.expires_in) || 3600) * 1000 - 60_000));
	if (json.refresh_token) put('refresh', json.refresh_token);
}

/** The code Google sent back (to gro's callback, or pasted by the owner) turned into a login. */
export async function finish(code: string, state: string) {
	const p = pending.get(state);
	if (!p) throw new Error('That sign-in is too old or not from this gro: press Sign in with Google again.');
	pending.delete(state);
	await tokens({ grant_type: 'authorization_code', code, redirect_uri: p.redirect, code_verifier: p.verifier });
	kept.clear();
}

async function access(fresh = false): Promise<string> {
	if (!get('refresh')) throw new Error('Sign in with Google first (in the Calendar’s Edit).');
	if (fresh || Date.now() > Number(get('expires'))) await tokens({ grant_type: 'refresh_token', refresh_token: get('refresh') });
	return get('access');
}

/** One call to Google's Calendar API; the login renewed once if Google says it has run out. */
async function api(path: string, again = true): Promise<unknown> {
	const res = await fetch(`https://www.googleapis.com/calendar/v3${path}`, { headers: { authorization: `Bearer ${await access(!again)}` }, signal: AbortSignal.timeout(TIMEOUT) });
	if (res.status === 401 && again) return api(path, false);
	const json = await res.json().catch(() => null);
	const said = String(json?.error?.message ?? '');
	// The API not turned on in the owner's project (step 2 in Edit): said plainly, not Google's long text with addresses.
	if (/has not been used in project|is disabled/i.test(said)) throw new Error('Turn on the Google Calendar API in your Google project (Edit, step 2), then wait a few minutes.');
	if (!res.ok) throw new Error(said ? `Google said: ${said}` : 'Google Calendar did not answer.');
	return json;
}

// Answers kept 5 minutes by range, so tabs and month flips cost no new calls.
const kept = new Map<string, { at: number; events: CalEvent[] }>();

/** Every event between two moments in the calendars shown in the owner's Google Calendar. */
export async function events(from: Date, to: Date): Promise<CalEvent[]> {
	const key = `${from.toISOString()}|${to.toISOString()}`;
	const hit = kept.get(key);
	if (hit && Date.now() - hit.at < 5 * 60_000) return hit.events;
	const calendars = readCalendars(await api('/users/me/calendarList?minAccessRole=reader'));
	const range = new URLSearchParams({ singleEvents: 'true', orderBy: 'startTime', maxResults: '500', timeMin: from.toISOString(), timeMax: to.toISOString() });
	const lists = await Promise.all(calendars.map(async (c) => readEvents(await api(`/calendars/${encodeURIComponent(c.id)}/events?${range}`), c.colour)));
	const all = lists.flat().sort((a, b) => (a.start < b.start ? -1 : 1));
	if (kept.size >= 20) kept.delete(kept.keys().next().value!);
	kept.set(key, { at: Date.now(), events: all });
	return all;
}
