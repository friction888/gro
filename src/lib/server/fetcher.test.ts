import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchForModule, isUp, outFetch, readCapped, refuse } from './fetcher';

describe('refuse', () => {
	it('allows ordinary https addresses', () => {
		expect(refuse('https://api.open-meteo.com/v1/forecast?latitude=59&longitude=18')).toBeNull();
		expect(refuse('https://example.com')).toBeNull();
	});

	it('refuses anything that is not https', () => {
		expect(refuse('http://example.com')).toMatch(/https/);
		expect(refuse('file:///etc/passwd')).toMatch(/https/);
		expect(refuse('not a url')).toMatch(/web address/);
	});

	it('refuses this machine and the home network', () => {
		for (const u of [
			'https://localhost/x',
			'https://127.0.0.1/x',
			'https://0.0.0.0/x',
			'https://192.168.1.1/',
			'https://10.0.0.5/',
			'https://172.20.0.1/',
			'https://169.254.169.254/latest/meta-data/', // the cloud metadata address
			'https://printer.local/',
			'https://[::1]/',
			'https://[fd00::1]/',
			'https://[::ffff:192.168.0.1]/'
		])
			expect([u, refuse(u)]).toEqual([u, expect.stringContaining('Local')]);
	});

	it('refuses an address carrying a username or password', () => {
		expect(refuse('https://user:pass@example.com')).toMatch(/username/);
	});
});

describe('isUp (bookmark status dots)', () => {
	afterEach(() => vi.unstubAllGlobals());
	const answer = (status: number) => vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status })));

	it('up for any answer below 500, down for 500 and above or no answer, not asked for refused addresses', async () => {
		answer(200);
		expect(await isUp('https://up.example')).toBe(true);
		answer(405); // some sites refuse HEAD: they still answer
		expect(await isUp('https://head.example')).toBe(true);
		answer(503);
		expect(await isUp('https://down.example')).toBe(false);
		vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
		expect(await isUp('https://gone.example')).toBe(false);
		expect(await isUp('http://192.168.1.2')).toBe(null);
	});

	it('asks a site at most once a minute', async () => {
		const f = vi.fn(async () => new Response(null, { status: 200 }));
		vi.stubGlobal('fetch', f);
		await isUp('https://once.example');
		await isUp('https://once.example');
		expect(f).toHaveBeenCalledTimes(1);
	});
});

describe('redirects (security review, 2026-11-22)', () => {
	afterEach(() => vi.unstubAllGlobals());
	it('follows a redirect only to an allowed address, never into the home network', async () => {
		const f = vi.fn(async (url: string) =>
			url === 'https://hop.example/a' ? new Response(null, { status: 302, headers: { location: '/b' } })
			: url === 'https://hop.example/b' ? new Response('fine', { status: 200 })
			: new Response(null, { status: 302, headers: { location: 'http://192.168.1.1/admin' } }));
		vi.stubGlobal('fetch', f);
		expect(await (await outFetch('https://hop.example/a')).text()).toBe('fine');
		await expect(outFetch('https://evil.example/x')).rejects.toThrow(/allowed/);
		expect(f).not.toHaveBeenCalledWith('http://192.168.1.1/admin', expect.anything());
	});

	it('a redirect to plain http on a public site is followed; :: and NAT64 are refused', async () => {
		vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.startsWith('https://') ? new Response(null, { status: 301, headers: { location: 'http://plain.example/feed' } }) : new Response('feed', { status: 200 }))));
		expect(await (await outFetch('https://plain.example/feed')).text()).toBe('feed');
		expect(refuse('https://[::]/')).toMatch(/Local/);
		expect(refuse('https://[64:ff9b::c0a8:101]/')).toMatch(/Local/);
		expect(refuse('https://198.18.0.1/')).toMatch(/Local/);
	});
});

describe('readCapped (security review, 2026-11-22)', () => {
	it('stops at the limit, and refuses at once an answer that says it is bigger', async () => {
		const big = new Response(new ReadableStream({ pull: (c) => c.enqueue(new Uint8Array(1000)) })); // endless
		expect(await readCapped(big, 2500)).toMatchObject({ whole: false });
		expect((await readCapped(new Response('small'), 100)).bytes.toString()).toBe('small');
		expect((await readCapped(new Response('x', { headers: { 'content-length': '999999' } }), 100)).whole).toBe(false);
	});
});

describe('fetchForModule', () => {
	afterEach(() => (vi.unstubAllGlobals(), vi.useRealTimers()));
	it('answers with the older copy at once when it is out of date, and fetches the new one behind it', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		let said = 'one';
		let slow: (() => void) | null = null;
		vi.stubGlobal('fetch', async () => {
			if (said === 'two') await new Promise<void>((r) => (slow = r)); // the site is slow now
			return new Response(said);
		});
		const url = 'https://example.com/feed';
		expect((await fetchForModule(url, 60_000, true)).body).toBe('one');
		said = 'two';
		vi.setSystemTime(Date.now() + 61_000);
		const old = await fetchForModule(url, 60_000, true); // does not wait for the slow site
		expect(old).toMatchObject({ body: 'one', cached: true });
		await vi.waitFor(() => expect(slow).not.toBeNull());
		slow!();
		await vi.waitFor(async () => expect((await fetchForModule(url, 60_000, true)).body).toBe('two'));
	});
});
