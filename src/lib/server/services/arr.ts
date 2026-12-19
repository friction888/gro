// Sonarr and Radarr, gro's side (owner, 2026-10-26; rules in src/lib/modules/arr.ts): their calendars, with each
// app's API key (Settings → General → API Key), for the Calendar module. Look only.
import { serviceFetch, type Connection } from '#lib/server/connections.js';
import { readRadarr, readSonarr } from '#lib/modules/arr.js';
import type { CalEvent } from '#lib/modules/calendar.js';

const root = (c: Connection) => c.url.replace(/\/+$/, '');
const name = (c: Connection) => (c.kind === 'radarr' ? 'Radarr' : 'Sonarr');

/** The episodes (Sonarr) or films (Radarr) between `from` and `to` (dates or times). */
export async function arrEvents(c: Connection, from: string, to: string): Promise<CalEvent[]> {
	const q = new URLSearchParams({ start: from, end: to, ...(c.kind === 'sonarr' && { includeSeries: 'true' }) });
	const res = await serviceFetch(`${root(c)}/api/v3/calendar?${q}`, { headers: { 'x-api-key': c.secret, accept: 'application/json' } }).catch(() => {
		throw new Error(`${name(c)} did not answer at ${root(c)}.`);
	});
	if (res.status === 401) throw new Error(`${name(c)} did not accept the API key (Settings → General → API Key).`);
	if (!res.ok) throw new Error(`${name(c)} answered ${res.status}.`);
	const json = await res.json();
	return c.kind === 'radarr' ? readRadarr(json, root(c), from.slice(0, 10), to.slice(0, 10)) : readSonarr(json, root(c));
}
