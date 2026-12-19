import { error, json } from '@sveltejs/kit';
import { getConnection } from '#lib/server/connections.js';
import { arrEvents } from '#lib/server/services/arr.js';

// Sonarr's episodes or Radarr's films for the Calendar module. GET /api/arr?c=<connection id>&from=<ISO>&to=<ISO>
export async function GET({ url }) {
	if (process.env.GRO_TEST === '1') error(404, 'No Sonarr or Radarr (test)'); // the browser tests stub this route
	const c = getConnection(url.searchParams.get('c') ?? '');
	if (!c || (c.kind !== 'sonarr' && c.kind !== 'radarr')) error(404, 'Pick a Sonarr or Radarr connection in Edit.');
	const iso = (k: string) => (/^\d{4}-\d{2}-\d{2}/.test(url.searchParams.get(k) ?? '') ? url.searchParams.get(k)! : '');
	const [from, to] = [iso('from'), iso('to')];
	if (!from || !to) error(400, 'Which days?');
	try {
		return json(await arrEvents(c, from, to));
	} catch (e) {
		error(502, e instanceof Error ? e.message : 'It did not answer.');
	}
}
