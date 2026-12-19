import { describe, expect, it } from 'vitest';
import { readRadarr, readSonarr } from './arr';

describe('Sonarr and Radarr in the Calendar', () => {
	it('reads Sonarr: each episode at its air time, as long as it runs, opening the series', () => {
		const got = readSonarr([{ airDateUtc: '2026-10-27T20:00:00Z', seasonNumber: 2, episodeNumber: 5, title: 'Woe’s Hollow', runtime: 50, hasFile: false, series: { title: 'Severance', titleSlug: 'severance' } }, { title: 'no date', series: { title: 'X' } }], 'http://box:8989/');
		expect(got).toEqual([{ title: 'Severance S02E05', start: '2026-10-27T20:00:00.000Z', end: '2026-10-27T20:50:00.000Z', allDay: false, notes: 'Woe’s Hollow', place: 'Sonarr', link: 'http://box:8989/series/severance' }]);
	});

	it('reads Radarr: each film on each of its release days in the range', () => {
		const film = { title: 'Dune: Part Three', year: 2026, titleSlug: 'dune-3', inCinemas: '2026-10-28T00:00:00Z', digitalRelease: '2027-01-10T00:00:00Z', physicalRelease: '2026-11-02T00:00:00Z' };
		const got = readRadarr([film], 'http://box:7878', '2026-10-01', '2026-11-30');
		expect(got.map((e) => [e.title, e.start, e.end, e.allDay])).toEqual([
			['Dune: Part Three (in cinemas)', '2026-10-28', '2026-10-29', true],
			['Dune: Part Three (on disc)', '2026-11-02', '2026-11-03', true]
		]);
		expect(got[0]!.link).toBe('http://box:7878/movie/dune-3');
		expect(readRadarr('nope', '', '2026-01-01', '2026-12-31')).toEqual([]);
	});
});
