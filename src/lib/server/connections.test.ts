import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

process.env.DATABASE_PATH = ':memory:'; // never the real gro.db
let m: typeof import('./connections');
beforeAll(async () => {
	m = await import('./connections');
});

describe('connections', () => {
	beforeEach(() => m.clearConnections());
	it('kept with their key on the server; the list only says whether a key is set', () => {
		const c = m.saveConnection({ kind: 'pihole', name: '', url: '192.168.1.2/', secret: 'pw' });
		expect(c).toEqual({ id: c.id, kind: 'pihole', name: 'Pi-hole', url: 'http://192.168.1.2', hasSecret: true });
		expect(JSON.stringify(m.listConnections())).not.toContain('pw');
		expect(m.getConnection(c.id)!.secret).toBe('pw');
	});
	it('editing without a key keeps the old one; removing forgets it', () => {
		const c = m.saveConnection({ kind: 'pihole', url: 'https://pi.example.com', secret: 'pw' });
		m.saveConnection({ kind: 'pihole', name: 'Home', url: 'https://pi.example.com' }, c.id);
		expect(m.getConnection(c.id)).toMatchObject({ name: 'Home', secret: 'pw' });
		m.removeConnection(c.id);
		expect(m.listConnections()).toEqual([]);
	});
	it('refuses what is not a web address', () => {
		expect(() => m.saveConnection({ kind: 'pihole', url: 'ftp://x' })).toThrow();
		expect(() => m.saveConnection({ kind: 'pihole', url: 'http://user:pw@x' })).toThrow();
	});
});

describe('a kept key (security review, 2026-11-22)', () => {
	beforeEach(() => m.clearConnections());
	it('goes only to the same kind and address; a new address needs the key again', () => {
		const c = m.saveConnection({ kind: 'pihole', name: '', url: '192.168.1.2/', secret: 'pw' });
		expect(() => m.saveConnection({ kind: 'pihole', name: 'Renamed', url: '192.168.1.2/' }, c.id)).not.toThrow();
		expect(m.getConnection(c.id)?.secret).toBe('pw');
		expect(() => m.saveConnection({ kind: 'pihole', name: '', url: 'https://elsewhere.example/' }, c.id)).toThrow(/type the key again/);
		expect(m.getConnection(c.id)?.url).toBe('http://192.168.1.2');
	});
});

describe('a service that is away', () => {
	afterEach(() => vi.unstubAllGlobals());
	it('a machine not there is given up on fast, then answered for at once until it answers again; Test tries for real', async () => {
		const { createServer } = await import('node:net');
		const server = createServer((s) => s.end());
		await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
		const open = (server.address() as { port: number }).port;
		const calls: string[] = [];
		vi.stubGlobal('fetch', async (url: string) => (calls.push(url), new Response('ok')));
		// Nothing listens on port 1: the knock fails at once, and no fetch is made.
		const t = Date.now();
		await expect(m.serviceFetch('http://127.0.0.1:1/api')).rejects.toThrow('did not answer');
		expect(Date.now() - t).toBeLessThan(1600);
		await expect(m.serviceFetch('http://127.0.0.1:1/other')).rejects.toThrow('did not answer a moment ago');
		expect(calls).toHaveLength(0);
		// One that answers is fetched.
		expect((await m.serviceFetch(`http://127.0.0.1:${open}/x`)).ok).toBe(true);
		expect(calls).toHaveLength(1);
		// A fetch that fails marks it away too.
		vi.stubGlobal('fetch', async () => {
			throw new Error('timed out');
		});
		await expect(m.serviceFetch(`http://127.0.0.1:${open}/x`)).rejects.toThrow('timed out');
		await expect(m.serviceFetch(`http://127.0.0.1:${open}/x`)).rejects.toThrow('a moment ago');
		// Test: tried for real at once.
		vi.stubGlobal('fetch', async () => new Response('ok'));
		m.tryAgain(`http://127.0.0.1:${open}/`);
		expect((await m.serviceFetch(`http://127.0.0.1:${open}/x`)).ok).toBe(true);
		server.close();
	});
});
