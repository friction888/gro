// Outside data (owner's call): modules never fetch the internet themselves; they ask gro's server, which
// fetches for them. That works with sites that refuse requests from a page, keeps any key off the page, and
// lets ten modules share one answer.
//
// Rules, so a module cannot use this to poke around the machine or the home network:
// - https only, and no username or password in the address;
// - no local or private addresses (this machine, the home network, link-local, .local names);
// - answers are cached and the same address is fetched at most once per `ttl` (60 s at the least);
// - a request gives up after 8 seconds and at 512 KB;
// - every redirect is checked by the same rules, and so is where a name points (security review, 2026-11-22).
// ponytail: the name is looked up once before fetching; a name that changes between that and the fetch still
// gets through (DNS rebinding). Pin the address in an undici Agent if gro is ever exposed to other people.
import { lookup } from 'node:dns/promises';

export const MIN_TTL = 60_000; // ms
const TIMEOUT = 8_000;
const MAX_BYTES = 512 * 1024;

/** Why an address is refused, or null when it is allowed. */
export function refuse(raw: string): string | null {
	let u: URL;
	try {
		u = new URL(raw);
	} catch {
		return 'Not a web address.';
	}
	if (u.protocol !== 'https:') return 'Only https addresses are allowed.';
	if (u.username || u.password) return 'Addresses with a username or password are not allowed.';
	const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
	if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.home.arpa'))
		return 'Local addresses are not allowed.';
	// IPv4: this machine, the home network, link-local, carrier-grade NAT.
	const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
	if (v4) {
		const [a, b] = [Number(v4[1]), Number(v4[2])];
		const private4 =
			a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
			(a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b & 254) === 18) || a >= 224;
		if (private4) return 'Local addresses are not allowed.';
	}
	// IPv6: loopback, unique local (fc00::/7), link-local (fe80::/10), and IPv4 written inside IPv6.
	if (host.includes(':')) {
		// Also :: (this machine on Linux), NAT64 (64:ff9b::/96) and 6to4 (2002::/16), which carry an IPv4 address.
		if (host === '::' || host === '::1' || /^f[cd]/.test(host) || /^fe[89ab]/.test(host) || /^64:ff9b:/.test(host) || /^2002:/.test(host)) return 'Local addresses are not allowed.';
		// An IPv4 address written inside IPv6, as typed (::ffff:192.168.0.1) or in hex (::ffff:c0a8:1).
		const plain = host.match(/(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
		if (plain) return refuse(`https://${plain[1]}`);
		const mapped = host.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
		if (mapped) {
			const n = (parseInt(mapped[1]!, 16) << 16) | parseInt(mapped[2]!, 16);
			return refuse(`https://${[24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.')}`);
		}
	}
	return null;
}

/** `refuse`, and the addresses the host's name points to checked too. A name that cannot be looked up is left
 * to the fetch, which then fails. `own`: an address the owner typed (a bookmark, a calendar link), where a name of
 * theirs pointing home (Tailscale, their own domain) is fine; only what is written is checked. */
async function refuseResolved(url: string, own: boolean): Promise<string | null> {
	const why = refuse(url);
	if (why || own) return why;
	const host = new URL(url).hostname.replace(/^\[|\]$/g, '');
	if (/^[\d.]+$/.test(host) || host.includes(':')) return null;
	const found = await lookup(host, { all: true }).catch(() => []);
	for (const a of found) if (refuse(`https://${a.family === 6 ? `[${a.address}]` : a.address}`)) return 'Local addresses are not allowed.';
	return null;
}

/** An outside fetch by these rules: the address checked, and each redirect checked before it is followed (at most 5;
 * a redirect may go to plain http, checked as if it were https). Throws when an address on the way is refused. */
export async function outFetch(url: string, init: RequestInit = {}, own = false): Promise<Response> {
	for (let hop = 0; hop <= 5; hop++) {
		const why = await refuseResolved(hop ? url.replace(/^http:/i, 'https:') : url, own);
		if (why) throw new Error(why);
		const res = await fetch(url, { ...init, redirect: 'manual' });
		const to = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
		if (!to) return res;
		await res.body?.cancel().catch(() => {}); // let the connection go
		url = new URL(to, url).href;
		if (res.status === 303 || (init.method === 'POST' && res.status !== 307 && res.status !== 308)) init = { ...init, method: 'GET', body: undefined };
	}
	throw new Error('Too many redirects.');
}

/** At most `max` bytes of an answer, read as they come and stopped there (security review, 2026-11-22: a huge or
 * endless answer no longer fills the memory first). `whole`: the bytes, and whether that was all of it. */
export async function readCapped(res: Response, max: number): Promise<{ bytes: Buffer; whole: boolean }> {
	const said = Number(res.headers.get('content-length'));
	if (said > max) return (await res.body?.cancel().catch(() => {}), { bytes: Buffer.alloc(0), whole: false });
	const parts: Uint8Array[] = [];
	let size = 0;
	const reader = res.body?.getReader();
	while (reader) {
		const { done, value } = await reader.read();
		if (done) break;
		parts.push(value);
		size += value.length;
		if (size > max) {
			await reader.cancel().catch(() => {});
			return { bytes: Buffer.concat(parts).subarray(0, max), whole: false };
		}
	}
	return { bytes: Buffer.concat(parts), whole: true };
}

type Entry = { at: number; body: string; type: string; status: number };
// On globalThis so a reload of this file (every code change under `pnpm dev`) keeps what was read: a fresh map sent
// every tile back to the internet at once, and slow sites held the browser's connections to gro (owner, 2026-12-11).
const keep = globalThis as typeof globalThis & { groFetched?: Map<string, Entry> };
const cache = (keep.groFetched ??= new Map<string, Entry>());

/** How many answers are kept. ponytail: a plain map, fine for one person's dashboard. */
const MAX_CACHE = 200;

/** Fetch `url` for a module, from the cache when it was fetched less than `ttl` ago. */
export async function fetchForModule(url: string, ttl = MIN_TTL, own = false): Promise<{ status: number; body: string; type: string; cached: boolean }> {
	const why = refuse(url);
	if (why) return { status: 400, body: JSON.stringify({ error: why }), type: 'application/json', cached: false };

	const wait = Math.max(MIN_TTL, ttl);
	const hit = cache.get(url);
	if (hit && Date.now() - hit.at < wait) return { ...hit, cached: true };
	// Older than asked for: the older answer at once, the new one fetched behind it for next time (owner,
	// 2026-12-10: a slow site held one of the browser's six connections to gro for up to 8 s, and icons waited).
	if (hit) {
		if (!loading.has(url)) load(url, own).catch(() => {}).finally(() => loading.delete(url)), loading.add(url);
		return { ...hit, cached: true };
	}
	try {
		return { ...(await load(url, own)), cached: false };
	} catch (e) {
		const why = e instanceof Error && e.name === 'TimeoutError' ? 'The site took too long to answer.' : 'The site could not be reached.';
		return { status: 502, body: JSON.stringify({ error: why }), type: 'application/json', cached: false };
	}
}

/** Addresses being fetched behind an older answer, so each is fetched once at a time. */
const loading = new Set<string>();
/** Fetch `url` and keep the answer when it is good. */
async function load(url: string, own: boolean): Promise<Entry> {
	const res = await outFetch(
		url,
		{ signal: AbortSignal.timeout(TIMEOUT), headers: { accept: 'application/json, text/plain, application/xml, text/xml, */*;q=0.5', 'user-agent': 'gro-dashboard' } },
		own
	);
	// Read at most MAX_BYTES, so a huge file cannot fill the memory.
	const text = (await readCapped(res, MAX_BYTES)).bytes.toString('utf8');
	const entry: Entry = { at: Date.now(), body: text, type: res.headers.get('content-type') ?? 'text/plain', status: res.status };
	if (res.ok) {
		cache.delete(url); // newest last, so the oldest goes first
		if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value!);
		cache.set(url, entry);
	}
	return entry;
}

/**
 * The same rules, for pictures: the bytes as they came, with no cache of their own (icons keep their own
 * copy, see src/lib/server/icons.ts). Null when the address is refused or the site does not answer.
 */
/** `own`: an address the owner typed (see `refuseResolved`). */
export async function fetchBytes(url: string, max = MAX_BYTES, own = false): Promise<{ status: number; type: string; body: Buffer } | null> {
	if (refuse(url)) return null;
	try {
		const res = await outFetch(url, { signal: AbortSignal.timeout(TIMEOUT), headers: { 'user-agent': 'gro-dashboard' } }, own);
		const { bytes: body, whole } = await readCapped(res, max);
		if (!whole) return null;
		return { status: res.status, type: (res.headers.get('content-type') ?? 'application/octet-stream').split(';')[0]!, body };
	} catch {
		return null;
	}
}

const seen = new Map<string, { at: number; up: boolean }>();

/**
 * Whether a site answers (any answer below 500), for a bookmark's status dot. Asked at most once a minute
 * per address; only yes or no comes back, never the page. Null when the address is refused.
 */
export async function isUp(url: string): Promise<boolean | null> {
	if (refuse(url)) return null;
	const hit = seen.get(url);
	if (hit && Date.now() - hit.at < MIN_TTL) return hit.up;
	let up = false;
	try {
		const res = await outFetch(url, { method: 'HEAD', signal: AbortSignal.timeout(5_000), headers: { 'user-agent': 'gro-dashboard' } }, true);
		up = res.status < 500;
	} catch {
		up = false;
	}
	if (seen.size >= MAX_CACHE) seen.delete(seen.keys().next().value!);
	seen.set(url, { at: Date.now(), up });
	return up;
}

