import { describe, expect, it } from 'vitest';
import { BEATS, readKuma, statusPage } from './uptimekuma';

describe('Uptime Kuma', () => {
	it('finds the server and the slug in a status page’s address', () => {
		expect(statusPage('http://192.168.1.66:3001/status/home')).toEqual({ root: 'http://192.168.1.66:3001', slug: 'home' });
		expect(statusPage('https://kuma.example.com/up/status/my-page/')).toEqual({ root: 'https://kuma.example.com/up', slug: 'my-page' });
		expect(statusPage('http://192.168.1.66:3001')).toBeNull();
		expect(statusPage('not an address')).toBeNull();
	});

	it('reads monitors in the page’s order, with their latest checks and a day’s uptime', () => {
		const page = { config: { title: 'Home' }, publicGroupList: [{ name: 'Services', monitorList: [{ id: 1, name: 'Jellyfin' }, { id: 2, name: 'Router' }] }, { name: 'Web', monitorList: [{ id: 7, name: 'Blog' }] }] };
		const beats = {
			heartbeatList: { '1': Array.from({ length: 40 }, (_, i) => ({ status: i === 39 ? 0 : 1, ping: 12, msg: i === 39 ? 'timeout' : '' })), '2': [{ status: 1, ping: 3 }] },
			uptimeList: { '1_24': 0.9931, '2_24': 1 }
		};
		const k = readKuma(page, beats);
		expect(k.title).toBe('Home');
		expect(k.monitors.map((m) => [m.name, m.group, m.state, m.uptime])).toEqual([
			['Jellyfin', 'Services', 'down', 0.9931],
			['Router', 'Services', 'up', 1],
			['Blog', 'Web', 'unknown', null]
		]);
		expect(k.monitors[0]!.beats).toHaveLength(BEATS);
		expect(k.monitors[0]!.beats.at(-1)).toBe('down');
		expect(k.monitors[0]!.message).toBe('timeout');
		expect(k.monitors[0]!.icon).toBe('jellyfin');
		expect(() => readKuma({ msg: 'Status Page Not Found' }, {})).toThrow();
	});
});
