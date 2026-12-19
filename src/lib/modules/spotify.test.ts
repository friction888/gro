import { describe, expect, it } from 'vitest';
import { authorizeUrl, clock, coverUrl, picture, readPasted, readPlayback, recentContexts, redirectFor } from './spotify';

describe('Spotify', () => {
	it('sends the login back to https or 127.0.0.1 only ("localhost" made 127.0.0.1), else nowhere', () => {
		expect(redirectFor('http://localhost:5173')).toBe('http://127.0.0.1:5173/api/spotify/callback');
		expect(redirectFor('http://127.0.0.1:3000')).toBe('http://127.0.0.1:3000/api/spotify/callback');
		expect(redirectFor('https://gro.example.ts.net')).toBe('https://gro.example.ts.net/api/spotify/callback');
		expect(redirectFor('http://192.168.1.10:3000')).toBe('');
		expect(redirectFor('nonsense')).toBe('');
	});
	it('asks Spotify for a login with PKCE and the scopes gro needs', () => {
		const u = new URL(authorizeUrl('abc', 'http://127.0.0.1:5173/api/spotify/callback', 'chal', 'st'));
		expect(u.host).toBe('accounts.spotify.com');
		expect(u.searchParams.get('code_challenge_method')).toBe('S256');
		expect(u.searchParams.get('scope')).toContain('user-read-recently-played');
	});
	it('reads the code from the address pasted after the login', () => {
		expect(readPasted(' http://127.0.0.1:8888/callback?code=AQB1&state=xyz ')).toEqual({ code: 'AQB1', state: 'xyz' });
		expect(readPasted('http://127.0.0.1:8888/callback?error=access_denied')).toBeNull();
		expect(readPasted('hello')).toBeNull();
	});
	it('reads what is playing: song, artists, cover, progress, device and its volume', () => {
		const now = readPlayback({
			is_playing: true,
			progress_ms: 65_000,
			device: { name: 'Kitchen', volume_percent: 40, supports_volume: true },
			item: { type: 'track', name: 'Song', duration_ms: 200_000, artists: [{ name: 'A' }, { name: 'B' }], album: { name: 'Album', images: [{ url: 'https://i.scdn.co/640', width: 640 }, { url: 'https://i.scdn.co/300', width: 300 }, { url: 'https://i.scdn.co/64', width: 64 }] }, external_urls: { spotify: 'https://open.spotify.com/track/1' } }
		});
		expect(now).toEqual({ playing: true, title: 'Song', artists: 'A, B', album: 'Album', cover: 'https://i.scdn.co/300', progress: 65_000, duration: 200_000, device: 'Kitchen', volume: 40, url: 'https://open.spotify.com/track/1' });
		expect(readPlayback({ is_playing: false, device: { name: 'TV', supports_volume: false, volume_percent: 10 }, item: { type: 'episode', name: 'Ep', show: { name: 'Pod' }, images: [] } })).toMatchObject({ artists: 'Pod', volume: null });
		expect(readPlayback(null)).toBeNull();
	});
	it('keeps the playlists, albums and artists played from, newest first, each once, at most n', () => {
		const item = (uri: string | null) => ({ context: uri ? { uri } : null });
		const got = recentContexts({ items: [item('spotify:playlist:aaa'), item(null), item('spotify:playlist:aaa'), item('spotify:album:bbb'), item('spotify:user:me:collection'), item('spotify:artist:ccc')] }, 2);
		expect(got).toEqual([{ uri: 'spotify:playlist:aaa', kind: 'playlist', id: 'aaa' }, { uri: 'spotify:album:bbb', kind: 'album', id: 'bbb' }]);
	});
	it('picks a picture, says a time, and shows covers only from Spotify', () => {
		expect(picture([{ url: 'https://i.scdn.co/a', width: 64 }], 300)).toBe('https://i.scdn.co/a'); // the largest there is
		expect(picture(null)).toBe('');
		expect([clock(65_000), clock(760_000), clock(0)]).toEqual(['1:05', '12:40', '0:00']);
		expect(coverUrl('https://i.scdn.co/image/ab67')).toBe('/api/spotify?img=https%3A%2F%2Fi.scdn.co%2Fimage%2Fab67');
		expect(coverUrl('https://mosaic.scdn.co/300/x')).not.toBe('');
		expect(coverUrl('https://evil.example/x.jpg')).toBe('');
	});
});
