import { describe, expect, it } from 'vitest';
import { dollars, facts, length, pick, readHits, readMovie, rtUrl, pageOf, discover, mixLists, MIXABLE, readFavorites, toggleFavorite, queries } from './movies';

const tmdb = {
	id: 603,
	title: 'The Matrix',
	release_date: '1999-03-30',
	poster_path: '/m.jpg',
	runtime: 136,
	overview: 'A hacker learns the truth.',
	genres: [{ name: 'Action' }, { name: 'Science Fiction' }],
	external_ids: { imdb_id: 'tt0133093' },
	credits: { cast: [{ name: 'Keanu Reeves', character: 'Neo', profile_path: '/k.jpg' }], crew: [{ job: 'Director', name: 'Lana Wachowski' }, { job: 'Director', name: 'Lilly Wachowski' }, { job: 'Writer', name: 'X' }] },
	'watch/providers': { results: { SE: { link: 'https://www.themoviedb.org/movie/603/watch?locale=SE', flatrate: [{ provider_name: 'Max', logo_path: '/max.jpg' }], rent: [{ provider_name: 'Apple TV', logo_path: '/a.jpg' }], buy: [{ provider_name: 'Apple TV', logo_path: '/a.jpg' }] } } }
};
const omdb = { imdbRating: '8.7', Metascore: '73', Ratings: [{ Source: 'Internet Movie Database', Value: '8.7/10' }, { Source: 'Rotten Tomatoes', Value: '83%' }] };

describe('Movies', () => {
	it('reads movies and series from a search (people left out) or a list of one kind', () => {
		const found = { results: [{ id: 603, media_type: 'movie', title: 'The Matrix', release_date: '1999-03-30', poster_path: '/m.jpg' }, { id: 1, media_type: 'person', name: 'Keanu' }, { id: 1399, media_type: 'tv', name: 'Game of Thrones', first_air_date: '2011-04-17' }, { title: 'no id' }] };
		expect(readHits(found)).toEqual([{ id: 603, type: 'movie', title: 'The Matrix', year: '1999', poster: '/m.jpg' }, { id: 1399, type: 'tv', title: 'Game of Thrones', year: '2011', poster: '' }]);
		expect(readHits({ results: [{ id: 5, name: 'Show' }] }, 'tv')).toEqual([{ id: 5, type: 'tv', title: 'Show', year: '', poster: '' }]);
	});
	it('picks a random handful, each once', () => {
		const got = pick([1, 2, 3, 4, 5], 3, () => 0);
		expect(got).toHaveLength(3);
		expect(new Set(got).size).toBe(3);
		expect(pick([1, 2], 5)).toHaveLength(2);
	});
	it('puts TMDB and OMDb together: scores, length, cast, where to watch in the country (one row per service)', () => {
		const m = readMovie(tmdb, omdb, 'SE');
		expect(m).toMatchObject({ imdb: 'tt0133093', imdbRating: '8.7', rt: '83%', metascore: '73', runtime: 136, director: 'Lana Wachowski, Lilly Wachowski', genres: ['Action', 'Science Fiction'] });
		expect(m.cast).toEqual([{ name: 'Keanu Reeves', role: 'Neo', photo: '/k.jpg' }]);
		expect(m.watch.offers).toEqual([{ name: 'Max', logo: '/max.jpg', kinds: ['Subscription'] }, { name: 'Apple TV', logo: '/a.jpg', kinds: ['Rent', 'Buy'] }]);
		expect(readMovie(tmdb, { imdbRating: 'N/A' }, 'US')).toMatchObject({ imdbRating: '', rt: '', watch: { link: '', offers: [] } });
	});
	it('reads a series: seasons, episode length, who made it', () => {
		const tv = { id: 1399, name: 'Game of Thrones', first_air_date: '2011-04-17', episode_run_time: [60], number_of_seasons: 8, created_by: [{ name: 'David Benioff' }], credits: { cast: [] } };
		const s = readMovie(tv, null, 'SE', 'tv');
		expect(s).toMatchObject({ type: 'tv', title: 'Game of Thrones', year: '2011', runtime: 60, seasons: 8, director: 'David Benioff' });
		expect(facts(s)).toBe('2011 · Series · 8 seasons');
		expect(facts(readMovie(tmdb, omdb, 'SE'))).toBe('1999 · 2 h 16 min');
	});
	it('says the length and links to Rotten Tomatoes', () => {
		expect([length(136), length(54), length(120), length(0)]).toEqual(['2 h 16 min', '54 min', '2 h', '']);
		expect(rtUrl('The Matrix')).toBe('https://www.rottentomatoes.com/search?search=The%20Matrix');
	});
	it("reads the window's other facts: tagline, release, rating, writer, awards, languages, money, a series' run, the trailer", () => {
		const tmdb = {
			id: 1, title: 'The Runner', release_date: '2026-03-06', tagline: 'Keep running.', budget: 30000000, revenue: 0,
			spoken_languages: [{ english_name: 'English' }], production_countries: [{ name: 'United Kingdom' }],
			videos: { results: [{ site: 'YouTube', type: 'Teaser', key: 'aaaaaaaaaaa' }, { site: 'YouTube', type: 'Trailer', key: 'bbbbbbbbbbb' }, { site: 'YouTube', type: 'Trailer', key: 'ccccccccccc', official: true }] }
		};
		const m = readMovie(tmdb, { Rated: 'R', Writer: 'N/A', Awards: '1 nomination.', BoxOffice: '$1,234,567' }, 'SE');
		expect([m.tagline, m.released, m.rated, m.writer, m.awards, m.boxOffice]).toEqual(['Keep running.', '2026-03-06', 'R', '', '1 nomination.', '$1,234,567']);
		expect([m.languages, m.countries, m.budget, m.revenue, m.status, m.episodes]).toEqual([['English'], ['United Kingdom'], 30000000, 0, '', 0]);
		expect(m.trailer).toBe('https://www.youtube.com/watch?v=ccccccccccc'); // the official trailer first
		const show = readMovie({ id: 2, name: 'A Show', status: 'Ended', networks: [{ name: 'BBC One' }], number_of_episodes: 12 }, null, 'SE', 'tv');
		expect([show.status, show.networks, show.episodes, show.trailer]).toEqual(['Ended', ['BBC One'], 12, '']);
		expect([dollars(30000000), dollars(12500000), dollars(800000), dollars(0)]).toEqual(['$30 million', '$12.5 million', '$800,000', '']);
	});

	it('links a movie or series to IMDb for Save to board, else to TMDB', () => {
		const c = { id: 603, type: 'movie' as const, title: 'The Matrix', year: '1999', poster: '', runtime: 0, seasons: 0, imdb: 'tt0133093', imdbRating: '', rt: '' };
		expect(pageOf(c)).toBe('https://www.imdb.com/title/tt0133093/');
		expect(pageOf({ ...c, imdb: '' })).toBe('https://www.themoviedb.org/movie/603');
		expect(pageOf({ ...c, imdb: '', type: 'tv' })).toBe('https://www.themoviedb.org/tv/603');
	});

	it('asks TMDB for each list: what can be watched here, Classics old, Indie and Horror only as movies', () => {
		const today = '2026-10-24';
		expect(discover('new', 'movie', today)).toMatchObject({ 'primary_release_date.gte': '2026-04-25', with_watch_monetization_types: expect.any(String) });
		expect(discover('new', 'tv', today)).toHaveProperty('first_air_date.gte', '2026-04-25');
		expect(discover('acclaimed', 'movie', today)).toMatchObject({ sort_by: 'vote_average.desc', 'vote_count.gte': '2000' });
		expect(discover('classics', 'movie', today)).toMatchObject({ 'primary_release_date.lte': '1985-12-31' });
		expect(discover('classics', 'movie', today)).not.toHaveProperty('with_watch_monetization_types');
		expect(discover('indie', 'tv', today)).toBeNull();
		expect(discover('kids', 'tv', today)).toHaveProperty('with_genres', '10762');
		expect(discover('scifi', 'tv', today)).toHaveProperty('with_genres', '10765');
		expect(discover('horror', 'tv', today)).toBeNull();
		expect(discover('nonsense', 'movie', today)).toBeNull();
	});

	it('mixes the lists picked in Edit, else all of them', () => {
		expect(mixLists('drama,scifi,nope')).toEqual(['drama', 'scifi']);
		expect(mixLists('')).toEqual(MIXABLE);
	});

	it('keeps favorites newest first, a second star taking one out', () => {
		const c = { id: 603, type: 'movie' as const, title: 'The Matrix', year: '1999', poster: '', runtime: 136, seasons: 0, imdb: 'tt0133093', imdbRating: '8.7', rt: '83%' };
		const one = toggleFavorite([], c);
		expect(one.map((f) => f.title)).toEqual(['The Matrix']);
		const two = toggleFavorite(one, { ...c, id: 1, title: 'Alien' });
		expect(two.map((f) => f.title)).toEqual(['Alien', 'The Matrix']);
		expect(toggleFavorite(two, c).map((f) => f.title)).toEqual(['Alien']);
		expect(readFavorites(JSON.stringify(two)).length).toBe(2);
		expect(readFavorites('nope')).toEqual([]);
	});

	it('turns the chips into asks: any within a group, all across groups', () => {
		const today = '2026-10-24';
		const q = (types: ('movie' | 'tv')[], lists: string[], genres: string[]) => queries({ types, lists, genres }, today).map((a) => `${a.type}:${a.params.sort_by}:${a.params.with_genres ?? '-'}`);
		expect(q(['tv'], ['acclaimed'], ['drama', 'comedy'])).toEqual(['tv:vote_average.desc:18|35']); // acclaimed drama or comedy series
		expect(q([], [], [])).toEqual(['movie:popularity.desc:-', 'tv:popularity.desc:-']); // nothing picked: the popular ones, both kinds
		expect(q([], ['new', 'classics'], [])).toHaveLength(4); // each list, each kind
		expect(q([], [], ['horror'])).toEqual(['movie:popularity.desc:27']); // no horror series
		expect(q(['movie'], ['kids'], ['comedy', 'fantasy'])).toEqual(['movie:popularity.desc:10751,35', 'movie:popularity.desc:10751,14']); // Kids is a genre itself
		expect(q(['tv'], [], ['scifi', 'fantasy'])).toEqual(['tv:popularity.desc:10765']); // one genre for series
		expect(q(['tv'], ['indie'], [])).toEqual([]); // no indie series
	});
});
