// News's reader (src/lib/server/reader.ts): `?url=` an article read (text and pictures only), `?img=` one of its
// pictures. Never the internet in browser tests (they stub this route).
import { error, json } from '@sveltejs/kit';
import { INERT } from '#lib/server/inert.js';
import { fetchBytes } from '#lib/server/fetcher.js';
import { readArticle } from '#lib/server/reader.js';
import { cardPictures } from '#lib/server/cardpics.js';

export async function GET({ url }) {
	if (process.env.GRO_TEST === '1') error(404, 'No articles (test)');
	const q = url.searchParams;
	if (q.has('url')) {
		try {
			return json(await readArticle(q.get('url') ?? ''));
		} catch (e) {
			error(502, e instanceof Error ? e.message : 'The article could not be read.');
		}
	}
	const got = await fetchBytes(q.get('img') ?? '', 8 * 1024 * 1024);
	if (!got || got.status >= 300 || !got.type.startsWith('image/')) error(404);
	return new Response(new Uint8Array(got.body), { headers: { ...INERT, 'content-type': got.type, 'cache-control': 'public, max-age=86400' } });
}

// POST { links }: News cards' pictures (cardpics.ts), those found so far; the rest are looked for slowly.
export async function POST({ request }) {
	if (process.env.GRO_TEST === '1') error(404, 'No pictures (test)');
	const body = await request.json().catch(() => null);
	const links = Array.isArray(body?.links) ? body.links.filter((l: unknown): l is string => typeof l === 'string' && /^https?:\/\//.test(l) && l.length < 2000).slice(0, 100) : [];
	return json(cardPictures(links));
}
