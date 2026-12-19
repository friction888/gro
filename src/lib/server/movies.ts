// Movies, gro's side (owner's calls, 2026-10-14; rules in src/lib/modules/movies.ts): TMDB for searching, the
// movie, its cast and where to watch it; OMDb for the IMDb, Rotten Tomatoes and Metacritic scores. Both keys are
// the owner's connections (Settings → Connections) and never leave the server; the addresses are fixed.
import { card, discover, pick, queries, readHits, readMovie, type Card, type Filter, type Hit, type Kind, type Movie } from '#lib/modules/movies.js';
import { db } from '#lib/server/db.js';
import type { Connection } from '#lib/server/connections.js';

const TIMEOUT = 8_000;
const first = (kind: string) => db.prepare('SELECT * FROM connections WHERE kind = ? ORDER BY rowid LIMIT 1').get(kind) as Connection | undefined;

/** TMDB takes an API key (v3) in the address or a Read Access Token (v4, a long "eyJ…") as a header. */
async function tmdb(path: string, params: Record<string, string>, key: string) {
	const q = new URLSearchParams(params);
	const token = key.startsWith('eyJ');
	if (!token) q.set('api_key', key);
	const res = await fetch(`https://api.themoviedb.org/3${path}?${q}`, { signal: AbortSignal.timeout(TIMEOUT), headers: { accept: 'application/json', ...(token && { authorization: `Bearer ${key}` }) } });
	if (res.status === 401) throw new Error('TMDB did not accept the key (Settings → Connections).');
	if (!res.ok) throw new Error('TMDB did not answer.');
	return res.json();
}
async function omdb(imdb: string, key: string) {
	const res = await fetch(`https://www.omdbapi.com/?i=${encodeURIComponent(imdb)}&apikey=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(TIMEOUT) });
	const json = await res.json().catch(() => null);
	if (json?.Error?.includes('API key')) throw new Error('OMDb did not accept the key (Settings → Connections).');
	return json;
}

function keys() {
	const t = first('tmdb')?.secret;
	if (!t) throw new Error('Add a TMDB connection with its key in Settings → Connections.');
	return { tmdb: t, omdb: first('omdb')?.secret ?? '' };
}

const kept = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, ttl: number, get: () => Promise<T>): Promise<T> {
	const hit = kept.get(key);
	if (hit && Date.now() - hit.at < ttl) return hit.value as T;
	const value = await get();
	if (kept.size >= 300) kept.delete(kept.keys().next().value!); // ponytail: a plain map, one person's searches
	kept.set(key, { at: Date.now(), value });
	return value;
}

/** Movies and series. */
export const searchMovies = (q: string): Promise<Hit[]> =>
	cached(`s|${q.toLowerCase()}`, 10 * 60_000, async () => readHits(await tmdb('/search/multi', { query: q, include_adult: 'false', language: 'en-US' }, keys().tmdb)));

/** A movie or series in full; scores need OMDb (left empty without it). Kept 6 hours (where to watch changes slowly). */
export const movieInfo = (id: number, type: Kind, country: string): Promise<Movie> =>
	cached(`m|${type}|${id}|${country}`, 6 * 3600_000, async () => {
		const k = keys();
		const t = await tmdb(`/${type}/${id}`, { append_to_response: 'credits,watch/providers,external_ids,videos', language: 'en-US' }, k.tmdb);
		const imdb = t?.external_ids?.imdb_id;
		const o = k.omdb && imdb ? await omdb(imdb, k.omdb) : null;
		return readMovie(t, o, country, type);
	});

/** One list's movies and series (`discover` in movies.ts: New, Popular, a genre…), three pages of each kind, kept 6
 * hours; those to watch only where they can be watched in `country`. */
const pool = (list: string, country: string): Promise<Hit[]> =>
	cached(`l|${list}|${country}`, 6 * 3600_000, async () => {
		const key = keys().tmdb;
		const today = new Date().toISOString().slice(0, 10);
		const asks = (['movie', 'tv'] as Kind[]).flatMap((type) => {
			const d = discover(list, type, today);
			if (!d) return [];
			const params = { ...d, language: 'en-US', include_adult: 'false', ...(d.with_watch_monetization_types && { watch_region: country }) };
			return [1, 2, 3].map((page) => tmdb(`/discover/${type}`, { ...params, page: String(page) }, key).then((j) => readHits(j, type, 20)));
		});
		return (await Promise.all(asks)).flat();
	});

/** The movies and series one filter ask finds (`queries` in movies.ts), kept 6 hours; three pages when there are only
 * a few asks, else one each. */
const asked = (q: { type: Kind; params: Record<string, string> }, country: string, pages: number): Promise<Hit[]> =>
	cached(`q|${country}|${pages}|${q.type}|${JSON.stringify(q.params)}`, 6 * 3600_000, async () => {
		const key = keys().tmdb;
		const params = { ...q.params, language: 'en-US', include_adult: 'false', ...(q.params.with_watch_monetization_types && { watch_region: country }) };
		const got = await Promise.all(Array.from({ length: pages }, (_, i) => tmdb(`/discover/${q.type}`, { ...params, page: String(i + 1) }, key).then((j) => readHits(j, q.type, 20))));
		return got.flat();
	});

/** A random handful as cards with their scores: a Mix of `mix` (lists, as on the tile) or what filter `f` picks, only
 * of the `types` asked for; `not`: those already shown ("movie:603"). */
export async function listCards(pick_: { mix: string[] } | { filter: Filter }, types: Kind[], country: string, n: number, not = new Set<string>()): Promise<Card[]> {
	const seen = new Set(not);
	let found: Hit[];
	if ('mix' in pick_) found = (await Promise.all(pick_.mix.map((l) => pool(l, country)))).flat();
	else {
		const qs = queries({ ...pick_.filter, types }, new Date().toISOString().slice(0, 10));
		found = (await Promise.all(qs.map((q) => asked(q, country, qs.length <= 4 ? 3 : 1)))).flat();
	}
	const left = found.filter((h) => {
		const k = `${h.type}:${h.id}`;
		return (!types.length || types.includes(h.type)) && !seen.has(k) && (seen.add(k), true);
	});
	const got = await Promise.allSettled(pick(left, n).map((h) => movieInfo(h.id, h.type, country)));
	return got.flatMap((g) => (g.status === 'fulfilled' ? [card(g.value)] : []));
}

const pictures = new Map<string, { type: string; body: Buffer }>();
/** A TMDB picture (`/w185/abc.jpg`), kept in memory. */
export async function moviePicture(path: string): Promise<{ type: string; body: Buffer } | null> {
	if (!/^\/(w\d{2,3}|original)\/[\w-]+\.(jpg|png|svg)$/.test(path)) return null;
	const hit = pictures.get(path);
	if (hit) return hit;
	try {
		const res = await fetch(`https://image.tmdb.org/t/p${path}`, { signal: AbortSignal.timeout(TIMEOUT) });
		if (!res.ok || !res.headers.get('content-type')?.startsWith('image/')) return null;
		const got = { type: res.headers.get('content-type')!, body: Buffer.from(await res.arrayBuffer()) };
		if (pictures.size >= 400) pictures.delete(pictures.keys().next().value!);
		pictures.set(path, got);
		return got;
	} catch {
		return null;
	}
}

/** Settings → Connections → Test. */
export async function testMovieKey(kind: 'tmdb' | 'omdb', key: string): Promise<string> {
	if (kind === 'tmdb') {
		const hits = readHits(await tmdb('/search/movie', { query: 'The Matrix' }, key), 'movie');
		return `Works: TMDB found ${hits[0]?.title ?? 'nothing'}${hits[0]?.year ? ` (${hits[0].year})` : ''}.`;
	}
	const o = await omdb('tt0133093', key);
	if (!o || o.Response === 'False') throw new Error(o?.Error ?? 'OMDb did not answer.');
	return `Works: OMDb, ${o.Title} is ${o.imdbRating} on IMDb.`;
}
