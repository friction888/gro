// Movies through gro (src/lib/server/movies.ts): `?q=` search, `?id=&type=&country=` a movie or series in full,
// `?mix=new,drama&types=movie` a random handful from those lists, `?filter&types=&lists=&genres=` what the chips pick
// (owner, 2026-10-24), as cards (`&country=&n=&not=`: not those already shown; `?fresh` is the New list), `?img=` a
// TMDB picture. Never the internet in browser
// tests (they stub this route).
import { error, json } from '@sveltejs/kit';
import { listCards, movieInfo, moviePicture, searchMovies } from '#lib/server/movies.js';
import { GENRES, LISTS, MIXABLE, type Kind } from '#lib/modules/movies.js';

export async function GET({ url }) {
	if (process.env.GRO_TEST === '1') error(404, 'No movies (test)');
	const q = url.searchParams;
	const country = /^[A-Z]{2}$/.test(q.get('country') ?? '') ? q.get('country')! : 'SE';
	try {
		if (q.has('fresh') || q.has('mix') || q.has('filter')) {
			const words = (name: string, allowed: string[]) => (q.get(name) ?? '').split(',').filter((w) => allowed.includes(w));
			const types = words('types', ['movie', 'tv']) as Kind[];
			const mix = q.has('mix') ? words('mix', MIXABLE) : ['new'];
			const how = q.has('filter') ? { filter: { types, lists: words('lists', LISTS.map(([id]) => id)), genres: words('genres', GENRES.map(([id]) => id)) } } : { mix: mix.length ? mix : MIXABLE };
			return json(await listCards(how, types, country, Math.min(30, Math.max(1, Number(q.get('n')) || 30)), new Set((q.get('not') ?? '').split(',').slice(0, 400))));
		}
		if (q.has('q')) return json(await searchMovies((q.get('q') ?? '').trim().slice(0, 100)));
		if (q.has('id')) return json(await movieInfo(Number(q.get('id')) || 0, q.get('type') === 'tv' ? 'tv' : 'movie', country));
	} catch (e) {
		error(502, e instanceof Error ? e.message : 'The movie could not be read.');
	}
	const got = await moviePicture(q.get('img') ?? '');
	if (!got) error(404);
	return new Response(new Uint8Array(got.body), { headers: { 'content-type': got.type, 'cache-control': 'public, max-age=604800' } });
}
