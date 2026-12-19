import { json } from '@sveltejs/kit';
import { answer, cache, connection } from '#lib/server/services/route.js';
import { piholeStats, type PiholeStats } from '#lib/server/services/pihole.js';

// Today's Pi-hole numbers for the Pi-hole module, from one of the owner's connections. Kept 10 seconds, so a
// few modules or tabs cost one request. GET /api/pihole?c=<connection id>
const kept = cache<PiholeStats>(10_000);

export async function GET({ url }) {
	const c = connection(url.searchParams.get('c'), 'pihole', 'Pi-hole');
	return json(await answer('Pi-hole did not answer.', () => kept.get(c.id, () => piholeStats(c))));
}
