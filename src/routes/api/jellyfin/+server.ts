import { error, json } from '@sveltejs/kit';
import { answer, cache, connection } from '#lib/server/services/route.js';
import { jellyfinInfo, jellyfinPoster } from '#lib/server/services/jellyfin.js';
import type { JellyfinInfo } from '#lib/modules/jellyfin.js';

// The Jellyfin module, from one of the owner's connections. GET /api/jellyfin?c=<id>&n=<how many latest> (kept 10
// seconds, so a few tiles or tabs cost one request), or ?c=<id>&img=<item id> for a poster (kept a day by the browser).
const kept = cache<JellyfinInfo>(10_000);

export async function GET({ url }) {
	const c = connection(url.searchParams.get('c'), 'jellyfin', 'Jellyfin');
	const img = url.searchParams.get('img');
	if (img !== null) {
		if (!/^[0-9a-f-]{8,40}$/i.test(img)) error(400);
		const got = await jellyfinPoster(c, img);
		if (!got) error(404);
		return new Response(new Uint8Array(got.body), { headers: { 'content-type': got.type, 'cache-control': 'public, max-age=86400' } });
	}
	const n = Math.min(40, Math.max(1, Number(url.searchParams.get('n')) || 12));
	return json(await answer('Jellyfin did not answer.', () => kept.get(`${c.id}|${n}`, () => jellyfinInfo(c, n))));
}
