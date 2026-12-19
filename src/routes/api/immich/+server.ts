import { error, json } from '@sveltejs/kit';
import { answer, cache, connection } from '#lib/server/services/route.js';
import { immichPhoto, immichPhotos } from '#lib/server/services/immich.js';
import type { ImmichInfo } from '#lib/modules/immich.js';

// The Immich module, from one of the owner's connections. GET /api/immich?c=<id>&album=<name> (the photos, kept 10
// minutes; a random handful anew each time when no album), or ?c=<id>&img=<asset id> for one photo (kept a day).
const kept = cache<ImmichInfo>(10 * 60_000);

export async function GET({ url }) {
	const c = connection(url.searchParams.get('c'), 'immich', 'Immich', 'an Immich');
	const img = url.searchParams.get('img');
	if (img !== null) {
		if (!/^[0-9a-f-]{8,40}$/i.test(img)) error(400);
		const got = await immichPhoto(c, img);
		if (!got) error(404);
		return new Response(new Uint8Array(got.body), { headers: { 'content-type': got.type, 'cache-control': 'public, max-age=86400' } });
	}
	const album = (url.searchParams.get('album') ?? '').slice(0, 200);
	return json(await answer('Immich did not answer.', () => kept.get(`${c.id}|${album}`, () => immichPhotos(c, album), !!album)));
}
