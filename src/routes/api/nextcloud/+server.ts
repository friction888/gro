import { json } from '@sveltejs/kit';
import { answer, cache, connection } from '#lib/server/services/route.js';
import { nextcloudInfo, PARTS, type NextcloudInfo, type Part } from '#lib/server/services/nextcloud.js';

// Nextcloud for the module, from one of the owner's connections. GET /api/nextcloud?c=<id>&parts=storage,recent,…
// Kept 30 seconds per connection and set of parts.
const kept = cache<NextcloudInfo>(30_000);

export async function GET({ url }) {
	const c = connection(url.searchParams.get('c'), 'nextcloud', 'Nextcloud');
	const parts = (url.searchParams.get('parts') ?? '').split(',').filter((p): p is Part => (PARTS as readonly string[]).includes(p));
	return json(await answer('Nextcloud did not answer.', () => kept.get(`${c.id}|${parts.join(',')}`, () => nextcloudInfo(c, parts))));
}
