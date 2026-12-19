import { describe, expect, it } from 'vitest';
import { itemLink, readLatest, readSessions } from './jellyfin';

describe('Jellyfin', () => {
	it('reads what plays now: an episode under its series, how far in, paused; idle sessions left out', () => {
		const sessions = [
			{ UserName: 'Alex', DeviceName: 'Living room TV', PlayState: { PositionTicks: 6e9, IsPaused: true }, NowPlayingItem: { Id: 'ep1', Type: 'Episode', Name: 'Pilot', SeriesName: 'Severance', SeriesId: 'sev', ParentIndexNumber: 1, IndexNumber: 1, RunTimeTicks: 24e9 } },
			{ UserName: 'Sam', DeviceName: 'Phone', PlayState: {}, NowPlayingItem: { Id: 'mv', Type: 'Movie', Name: 'Dune', ProductionYear: 2021, RunTimeTicks: 0 } },
			{ UserName: 'Idle', DeviceName: 'Laptop' }
		];
		expect(readSessions(sessions)).toEqual([
			{ id: 'ep1', title: 'Severance', detail: 'S01E01 · Pilot', user: 'Alex', device: 'Living room TV', progress: 0.25, paused: true, image: 'sev' },
			{ id: 'mv', title: 'Dune', detail: '2021', user: 'Sam', device: 'Phone', progress: 0, paused: false, image: 'mv' }
		]);
		expect(readSessions('nope')).toEqual([]);
	});

	it('reads the latest added: a movie with its year, a series with its new episodes', () => {
		const latest = [{ Id: 'm1', Name: 'Past Lives', Type: 'Movie', ProductionYear: 2023 }, { Id: 's1', Name: 'The Bear', Type: 'Series', ChildCount: 3 }, { Id: 'e1', Name: 'Ep', Type: 'Episode', SeriesName: 'Shōgun', SeriesId: 's2', ParentIndexNumber: 1, IndexNumber: 2 }, { Name: 'no id' }];
		expect(readLatest(latest)).toEqual([
			{ id: 'm1', title: 'Past Lives', detail: '2023', image: 'm1' },
			{ id: 's1', title: 'The Bear', detail: '3 new episodes', image: 's1' },
			{ id: 's2', title: 'Shōgun', detail: 'S01E02 · Ep', image: 's2' }
		]);
	});

	it('opens an item in Jellyfin', () => {
		expect(itemLink('http://box:8096/', 'abc', 'srv')).toBe('http://box:8096/web/#/details?id=abc&serverId=srv');
	});
});
