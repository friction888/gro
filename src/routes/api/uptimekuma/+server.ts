import { json } from '@sveltejs/kit';
import { answer, cache, connection } from '#lib/server/services/route.js';
import { kumaInfo, type KumaInfo } from '#lib/server/services/uptimekuma.js';

// The monitors for the Uptime Kuma module, from one of the owner's connections (a status page). Kept 20 seconds,
// so a few modules or tabs cost one request. GET /api/uptimekuma?c=<connection id>
const kept = cache<KumaInfo>(20_000);

export async function GET({ url }) {
	const c = connection(url.searchParams.get('c'), 'uptimekuma', 'Uptime Kuma', 'an Uptime Kuma');
	return json(await answer('Uptime Kuma did not answer.', () => kept.get(c.id, () => kumaInfo(c))));
}
