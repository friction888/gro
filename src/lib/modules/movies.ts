// Movies (owner's calls, 2026-10-14; Movies.svelte, gro's side in src/lib/server/movies.ts): new movies and series
// you can watch in your country, a random handful on every load, and a search; each with its scores (IMDb, Rotten
// Tomatoes, Metacritic, from OMDb), length, plot, cast with pictures and where to watch it (from TMDB, which has
// JustWatch's lists). Two free keys, in Settings → Connections. Pure.

export type Kind = 'movie' | 'tv';
/** A search hit, or one of the new ones. */
export type Hit = { id: number; type: Kind; title: string; year: string; poster: string };
/** What a card shows. `seasons`: a series' number of seasons (0 for a movie). */
export type Card = Hit & { runtime: number; seasons: number; imdb: string; imdbRating: string; rt: string };
export type Person = { name: string; role: string; photo: string };
export type Offer = { name: string; logo: string; kinds: string[] };
/** More facts (owner, 2026-10-15): what TMDB and OMDb know that the window can show; '' or 0 when not known. */
export type Facts = { tagline: string; released: string; rated: string; writer: string; awards: string; languages: string[]; countries: string[]; budget: number; revenue: number; boxOffice: string; status: string; networks: string[]; episodes: number; trailer: string };
export type Movie = Card & Facts & { genres: string[]; director: string; plot: string; cast: Person[]; metascore: string; watch: { link: string; offers: Offer[] } };

export const CARDS = 30;
/** Countries for where to watch (TMDB knows many more; these cover the owner's likely ones). */
export const COUNTRIES: [code: string, name: string][] = [
	['SE', 'Sweden'], ['NO', 'Norway'], ['DK', 'Denmark'], ['FI', 'Finland'], ['GB', 'United Kingdom'], ['US', 'United States'], ['DE', 'Germany'],
	['NL', 'Netherlands'], ['FR', 'France'], ['ES', 'Spain'], ['IT', 'Italy'], ['CA', 'Canada'], ['AU', 'Australia']
];

const year = (date: unknown) => String(date ?? '').slice(0, 4);
import { str } from '#lib/modules/str.js';

/** TMDB's list of movies and series (a search for both, or a list of one `type`); people and the like left out. */
export function readHits(json: any, type?: Kind, max = 8): Hit[] {
	return (Array.isArray(json?.results) ? json.results : [])
		.map((r: any) => ({ ...r, media_type: type ?? r?.media_type }))
		.filter((r: any) => Number.isInteger(r?.id) && (r.media_type === 'movie' || r.media_type === 'tv') && (r.title || r.name))
		.slice(0, max)
		.map((r: any) => ({ id: r.id, type: r.media_type, title: String(r.title ?? r.name), year: year(r.release_date ?? r.first_air_date), poster: str(r.poster_path) }));
}

/** `n` picked at random (`rand` for the tests). */
export function pick<T>(list: T[], n: number, rand = Math.random): T[] {
	const a = [...list];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[a[i], a[j]] = [a[j]!, a[i]!];
	}
	return a.slice(0, n);
}

/** Kinds of offer, in the order shown. */
const KINDS: [key: string, word: string][] = [['flatrate', 'Subscription'], ['free', 'Free'], ['ads', 'Free with ads'], ['rent', 'Rent'], ['buy', 'Buy']];

/** TMDB's movie or series (with credits, watch/providers, external_ids and videos appended) and OMDb's answer, as one. */
export function readMovie(tmdb: any, omdb: any, country: string, type: Kind = 'movie'): Movie {
	const where = tmdb?.['watch/providers']?.results?.[country] ?? {};
	const offers = new Map<string, Offer>();
	for (const [key, word] of KINDS)
		for (const p of Array.isArray(where[key]) ? where[key] : []) {
			const name = String(p?.provider_name ?? '');
			if (!name) continue;
			const o = offers.get(name) ?? offers.set(name, { name, logo: str(p.logo_path), kinds: [] }).get(name)!;
			if (!o.kinds.includes(word)) o.kinds.push(word);
		}
	const rated = (source: string) => str((Array.isArray(omdb?.Ratings) ? omdb.Ratings : []).find((r: any) => r?.Source === source)?.Value);
	const ok = (v: unknown) => (str(v) && v !== 'N/A' ? str(v) : '');
	const names = (list: unknown, key = 'name') => (Array.isArray(list) ? list : []).map((x: any) => str(x?.[key])).filter(Boolean);
	const videos: any[] = Array.isArray(tmdb.videos?.results) ? tmdb.videos.results : [];
	const trailer = [...videos.filter((v) => v?.official), ...videos].find((v) => v?.site === 'YouTube' && v?.type === 'Trailer' && /^[\w-]{11}$/.test(str(v?.key)));
	return {
		id: tmdb.id,
		type,
		title: String(tmdb.title ?? tmdb.name ?? ''),
		year: year(tmdb.release_date ?? tmdb.first_air_date),
		poster: str(tmdb.poster_path),
		runtime: Number(tmdb.runtime ?? tmdb.episode_run_time?.[0]) || 0,
		seasons: type === 'tv' ? Number(tmdb.number_of_seasons) || 0 : 0,
		imdb: str(tmdb.external_ids?.imdb_id ?? tmdb.imdb_id),
		imdbRating: ok(omdb?.imdbRating),
		rt: rated('Rotten Tomatoes'),
		metascore: ok(omdb?.Metascore),
		genres: (Array.isArray(tmdb.genres) ? tmdb.genres : []).map((g: any) => String(g?.name ?? '')).filter(Boolean),
		director: (type === 'tv' ? (Array.isArray(tmdb.created_by) ? tmdb.created_by : []) : (Array.isArray(tmdb.credits?.crew) ? tmdb.credits.crew : []).filter((c: any) => c?.job === 'Director')).map((c: any) => c.name).join(', '),
		plot: str(tmdb.overview),
		cast: (Array.isArray(tmdb.credits?.cast) ? tmdb.credits.cast : []).slice(0, 10).map((c: any) => ({ name: String(c?.name ?? ''), role: str(c?.character), photo: str(c?.profile_path) })),
		watch: { link: str(where.link), offers: [...offers.values()] },
		tagline: str(tmdb.tagline),
		released: str(tmdb.release_date ?? tmdb.first_air_date),
		rated: ok(omdb?.Rated),
		writer: ok(omdb?.Writer),
		awards: ok(omdb?.Awards),
		languages: names(tmdb.spoken_languages, 'english_name'),
		countries: names(tmdb.production_countries),
		budget: Number(tmdb.budget) || 0,
		revenue: Number(tmdb.revenue) || 0,
		boxOffice: ok(omdb?.BoxOffice),
		status: type === 'tv' ? str(tmdb.status) : '',
		networks: type === 'tv' ? names(tmdb.networks) : [],
		episodes: type === 'tv' ? Number(tmdb.number_of_episodes) || 0 : 0,
		trailer: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : ''
	};
}

/** The card's part of a movie. */
export const card = (m: Movie): Card => ({ id: m.id, type: m.type, title: m.title, year: m.year, poster: m.poster, runtime: m.runtime, seasons: m.seasons, imdb: m.imdb, imdbRating: m.imdbRating, rt: m.rt });

/** "2 h 28 min", "54 min". */
export const length = (min: number) => (!min ? '' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`);
/** A card's small line: "2024 · 2 h 16 min", or "2024 · Series · 2 seasons". */
export const facts = (c: Card) =>
	[c.year, c.type === 'tv' ? ['Series', c.seasons ? `${c.seasons} season${c.seasons === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ') : length(c.runtime)].filter(Boolean).join(' · ');
export const imdbUrl = (id: string) => `https://www.imdb.com/title/${id}/`;
/** Where a movie or series is on the web, for Save to board: IMDb, else TMDB. */
export const pageOf = (c: Card) => (c.imdb ? imdbUrl(c.imdb) : `https://www.themoviedb.org/${c.type === 'tv' ? 'tv' : 'movie'}/${c.id}`);
export const rtUrl = (title: string) => `https://www.rottentomatoes.com/search?search=${encodeURIComponent(title)}`;
/** A TMDB picture through gro (sizes as TMDB names them). */
export const picture = (path: string, size = 'w185') => (path ? `/api/movies?img=${encodeURIComponent(`/${size}${path}`)}` : '');

/** "$12.5 million", "$800,000": TMDB's budget and takings, in US dollars. */
export const dollars = (n: number) => (!n ? '' : n >= 1e6 ? `$${+(n / 1e6).toFixed(1)} million` : `$${n.toLocaleString('en-US')}`);

/** The lists on the tile (owner, 2026-10-24), as chips after Mix and Favorites; then the genres. */
export const LISTS: [id: string, label: string][] = [['new', 'New'], ['popular', 'Popular'], ['acclaimed', 'Acclaimed'], ['classics', 'Classics'], ['indie', 'Indie'], ['kids', 'Kids']];
export const GENRES: [id: string, label: string][] = [['drama', 'Drama'], ['action', 'Action'], ['scifi', 'Sci-fi'], ['fantasy', 'Fantasy'], ['comedy', 'Comedy'], ['horror', 'Horror'], ['thriller', 'Thriller'], ['romance', 'Romance'], ['docs', 'Documentaries']];
/** Every list and genre a Mix can draw from. */
export const MIXABLE = [...LISTS, ...GENRES].map(([id]) => id);
/** TMDB's genre numbers; series have fewer genres (Sci-Fi & Fantasy is one, no Horror, Thriller or Romance). */
const GENRE_IDS: Record<string, { movie: string; tv?: string }> = {
	drama: { movie: '18', tv: '18' }, action: { movie: '28', tv: '10759' }, scifi: { movie: '878', tv: '10765' }, fantasy: { movie: '14', tv: '10765' },
	comedy: { movie: '35', tv: '35' }, horror: { movie: '27' }, thriller: { movie: '53' }, romance: { movie: '10749' }, docs: { movie: '99', tv: '99' }
};

/** TMDB's discover settings for list `id` of `type` (`today` as 2026-10-24), or null when there is none of that kind
 * (Indie series, Horror series). Those with `with_watch_monetization_types` are only what can be watched in the
 * country (gro adds it); Classics are not, so old films show though no service has them. */
export function discover(id: string, type: Kind, today: string): Record<string, string> | null {
	const date = type === 'movie' ? 'primary_release_date' : 'first_air_date';
	const back = (days: number) => new Date(Date.parse(today) - days * 86_400_000).toISOString().slice(0, 10);
	const watch = { with_watch_monetization_types: 'flatrate|free|ads|rent|buy', sort_by: 'popularity.desc' };
	if (id === 'new') return { ...watch, 'vote_count.gte': '5', [`${date}.gte`]: back(182) };
	if (id === 'popular') return { ...watch, 'vote_count.gte': '50' };
	if (id === 'acclaimed') return { ...watch, sort_by: 'vote_average.desc', 'vote_count.gte': type === 'movie' ? '2000' : '500' };
	if (id === 'classics') return { sort_by: 'vote_count.desc', 'vote_count.gte': '300', [`${date}.lte`]: type === 'movie' ? '1985-12-31' : '1995-12-31' };
	if (id === 'indie') return type === 'movie' ? { ...watch, with_keywords: '10183', 'vote_count.gte': '50' } : null;
	if (id === 'kids') return { ...watch, with_genres: type === 'movie' ? '10751' : '10762', 'vote_count.gte': '20' };
	const g = GENRE_IDS[id]?.[type];
	return g ? { ...watch, with_genres: g, 'vote_count.gte': '100' } : null;
}

/** The lists a Mix draws from: those picked in Edit (`mixFrom`, "drama,scifi"), else all. */
export const mixLists = (mixFrom: unknown) => {
	const picked = String(mixFrom ?? '').split(',').filter((id) => MIXABLE.includes(id));
	return picked.length ? picked : MIXABLE;
};

/** Favorites (owner, 2026-10-24): the cards starred, kept with the tile (`favorites`, JSON), newest first. */
export function readFavorites(raw: unknown): Card[] {
	try {
		const v = JSON.parse(String(raw || '[]'));
		return Array.isArray(v) ? v.filter((c) => Number.isInteger(c?.id) && (c.type === 'movie' || c.type === 'tv') && typeof c.title === 'string').slice(0, 300) : [];
	} catch {
		return [];
	}
}
/** The favorites with `c` added at the top, or taken out if it was there. */
export const toggleFavorite = (list: Card[], c: Card): Card[] =>
	list.some((f) => f.id === c.id && f.type === c.type) ? list.filter((f) => !(f.id === c.id && f.type === c.type)) : [card(c as Movie), ...list];

/** Movies and Series as filters (owner, 2026-10-24). */
export const TYPES: [id: Kind, label: string][] = [['movie', 'Movies'], ['tv', 'Series']];
/** What the chips pick: none in a group means no limit there (both kinds, no list, any genre). */
export type Filter = { types: Kind[]; lists: string[]; genres: string[] };
const genreId = (id: string, type: Kind) => GENRE_IDS[id]?.[type];

/** The TMDB asks a filter makes (owner, 2026-10-24: chips combine to narrow): within a group any of those picked,
 * across groups all at once. One ask for each list and kind (no list: the popular ones), its genres joined with
 * "or"; with Kids, which is itself a genre, one ask for each genre. A kind with none of the picked genres is left out. */
export function queries(f: Filter, today: string): { type: Kind; params: Record<string, string> }[] {
	const out: { type: Kind; params: Record<string, string> }[] = [];
	for (const type of f.types.length ? f.types : (['movie', 'tv'] as Kind[])) {
		const genres = [...new Set(f.genres.map((g) => genreId(g, type)).filter((g): g is string => !!g))];
		if (f.genres.length && !genres.length) continue;
		for (const list of f.lists.length ? f.lists : ['popular']) {
			const base = discover(list, type, today);
			if (!base) continue;
			if (!genres.length) out.push({ type, params: base });
			else if (base.with_genres) for (const g of genres) out.push({ type, params: { ...base, with_genres: `${base.with_genres},${g}` } });
			else out.push({ type, params: { ...base, with_genres: genres.join('|'), 'vote_count.gte': base['vote_count.gte'] ?? '50' } });
		}
	}
	return out;
}
