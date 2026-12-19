import { afterEach, describe, expect, it, vi } from 'vitest';
import { piholeStats } from './pihole';

import { tryAgain } from '#lib/server/connections.js';

// The knock on the Pi-hole's port (serviceFetch) always answers here: the fetches are stubbed per test.
vi.mock('node:net', async () => {
	const { EventEmitter } = await import('node:events');
	return {
		connect: () => {
			const s = Object.assign(new EventEmitter(), { destroy() {} });
			setTimeout(() => s.emit('connect'));
			return s;
		}
	};
});

const conn = (secret = 'pw') => ({ id: crypto.randomUUID(), kind: 'pihole' as const, name: 'Pi-hole', url: 'http://192.168.1.2/admin/', secret });
const answer = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status });

afterEach(() => (vi.unstubAllGlobals(), tryAgain('http://192.168.1.2/'))); // a Pi-hole that failed is not away for the next test

describe('piholeStats', () => {
	it('version 6: a session from the app password, then the summary', async () => {
		const seen: string[] = [];
		vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
			seen.push(`${init?.method ?? 'GET'} ${url} ${new Headers(init?.headers).get('x-ftl-sid') ?? ''}`.trim());
			if (url.endsWith('/api/auth')) return answer(200, { session: { valid: true, sid: 'S1' } });
			if (url.endsWith('/api/stats/summary')) return answer(200, { queries: { total: 1000, blocked: 120, percent_blocked: 12 }, gravity: { domains_being_blocked: 90000 } });
			if (url.endsWith('/api/dns/blocking')) return answer(200, { blocking: 'enabled' });
			return answer(404);
		});
		expect(await piholeStats(conn())).toEqual({ total: 1000, blocked: 120, percent: 12, domains: 90000, enabled: true, version: 6 });
		expect(seen).toEqual(['POST http://192.168.1.2/api/auth', 'GET http://192.168.1.2/api/stats/summary S1', 'GET http://192.168.1.2/api/dns/blocking S1']);
	});
	it('version 5: the API token on admin/api.php', async () => {
		vi.stubGlobal('fetch', async (url: string) =>
			url.includes('/admin/api.php?summaryRaw&auth=tok') ? answer(200, { dns_queries_today: 50, ads_blocked_today: 5, ads_percentage_today: 10, domains_being_blocked: 7, status: 'disabled' }) : answer(404)
		);
		expect(await piholeStats(conn('tok'))).toEqual({ total: 50, blocked: 5, percent: 10, domains: 7, enabled: false, version: 5 });
	});
	it('a wrong password, and a Pi-hole that cannot be reached, say so', async () => {
		vi.stubGlobal('fetch', async () => answer(401, { session: { valid: false } }));
		await expect(piholeStats(conn())).rejects.toThrow('did not take that password');
		vi.stubGlobal('fetch', async () => {
			throw new TypeError('fetch failed');
		});
		await expect(piholeStats(conn())).rejects.toThrow('cannot be reached');
	});
});

describe('Pi-hole devices', () => {
	it('reads each device once, named from its newest address', async () => {
		const { readDevices } = await import('./pihole');
		const list = readDevices({
			devices: [
				{ hwaddr: 'aa:bb:cc:00:11:22', macVendor: 'Apple, Inc.', ips: [{ ip: '192.168.1.20', name: 'old-name', lastSeen: 1 }, { ip: '192.168.1.71', name: 'phone', lastSeen: 9 }] },
				{ hwaddr: 'ip-192.168.1.90', macVendor: '', ips: [{ ip: '192.168.1.90', name: null, lastSeen: 5 }] },
				{ hwaddr: '00:00:00:00:00:00', ips: [] }
			]
		});
		expect(list).toEqual([
			{ key: 'aa:bb:cc:00:11:22', name: 'phone', ip: '192.168.1.71', vendor: 'Apple, Inc.' },
			{ key: 'ip-192.168.1.90', name: '', ip: '192.168.1.90', vendor: '' }
		]);
	});
});
