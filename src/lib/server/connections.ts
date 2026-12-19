// Connections (owner's call, 2026-10-04): the owner's own services (Pi-hole, and later Docker, Home Assistant,
// Nextcloud, Uptime Kuma…), each an address and maybe a key. Kept on gro's server, apart from the dashboard:
// a key never goes to the page (the page only learns whether one is set). Unlike module fetches (fetcher.ts),
// a connection may be on the home network or Tailscale: the owner added it, so the address is trusted.
import { connect } from 'node:net';
import { z } from 'zod';
import { db } from '#lib/server/db.js';
import { KINDS, type ConnectionInfo, type Kind } from '#lib/connections.js';
export { KINDS };

db.exec(`CREATE TABLE IF NOT EXISTS connections (
	id TEXT PRIMARY KEY,
	kind TEXT NOT NULL,
	name TEXT NOT NULL,
	url TEXT NOT NULL,
	secret TEXT NOT NULL DEFAULT ''
)`);
// Messages and Since you last looked were dropped (owner, 2026-11-16): their chat accounts, sign-ins and events go,
// so no chat login stays on the server.
db.exec(`DELETE FROM connections WHERE kind IN ('telegram', 'signal', 'matrix', 'slack');
DROP TABLE IF EXISTS telegram_sessions; DROP TABLE IF EXISTS signal_messages; DROP TABLE IF EXISTS signal_seen;
DROP TABLE IF EXISTS events; DROP TABLE IF EXISTS watch_state;`);


/** An address gro may use for a service: http(s), no name or password written into it, no trailing slash. */
const Address = z
	.string()
	.trim()
	.transform((s) => (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `http://${s}`))
	.refine((s) => {
		try {
			const u = new URL(s);
			return (u.protocol === 'http:' || u.protocol === 'https:') && !u.username && !u.password;
		} catch {
			return false;
		}
	}, 'Give an address like http://192.168.1.2 or https://pihole.example.com.')
	.transform((s) => s.replace(/\/+$/, ''));

export const ConnectionInput = z.object({
	kind: z.enum(Object.keys(KINDS) as [Kind, ...Kind[]]),
	name: z.string().trim().max(60).default(''),
	url: Address,
	/** Left out when editing: the key already kept stays. */
	secret: z.string().max(500).optional()
});
export type Connection = { id: string; kind: Kind; name: string; url: string; secret: string };

const info = (c: Connection): ConnectionInfo => ({ id: c.id, kind: c.kind, name: c.name || KINDS[c.kind].name, url: c.url, hasSecret: !!c.secret });

export const listConnections = (): ConnectionInfo[] => (db.prepare('SELECT * FROM connections ORDER BY kind, name').all() as Connection[]).map(info);
export const getConnection = (id: string) => db.prepare('SELECT * FROM connections WHERE id = ?').get(id) as Connection | undefined;

/** The key to use: a new one if given, else the one kept, but only for the same kind and address, so a kept key is
 * never sent somewhere new (security review, 2026-11-22). Throws when it would be. */
export function keyFor(c: { kind: Kind; url: string; secret?: string }, was?: Connection): string {
	if (c.secret !== undefined) return c.secret;
	if (!was?.secret) return '';
	if (was.kind !== c.kind || was.url !== c.url) throw new Error('The address changed: type the key again.');
	return was.secret;
}

/** Add a connection (no id) or change one; throws (ZodError) on a bad address, and when the address changed with no new key. */
export function saveConnection(input: unknown, id?: string): ConnectionInfo {
	const c = ConnectionInput.parse(input);
	const was = id ? getConnection(id) : undefined;
	const row: Connection = { id: was?.id ?? crypto.randomUUID(), kind: c.kind, name: c.name, url: c.url, secret: keyFor(c, was) };
	db.prepare(
		`INSERT INTO connections (id, kind, name, url, secret) VALUES (@id, @kind, @name, @url, @secret)
		 ON CONFLICT(id) DO UPDATE SET kind = @kind, name = @name, url = @url, secret = @secret`
	).run(row);
	return info(row);
}

export const removeConnection = (id: string) => void db.prepare('DELETE FROM connections WHERE id = ?').run(id);
/** Every connection with its key, for the export file (the owner's own file). */
export const allConnections = () => db.prepare('SELECT * FROM connections').all() as Connection[];
/** Put connections from an export back, replacing any with the same id. */
export function restoreConnections(list: Connection[]) {
	const put = db.prepare('INSERT OR REPLACE INTO connections (id, kind, name, url, secret) VALUES (@id, @kind, @name, @url, @secret)');
	for (const c of list) if (c.kind in KINDS) put.run(c);
}
/** Forget them all (the browser tests). */
export const clearConnections = () => void db.prepare('DELETE FROM connections').run();

/** A fetch to a service the owner added: home network allowed, gives up after 8 seconds. */
export async function serviceFetch(url: string, init: RequestInit = {}): Promise<Response> {
	const host = hostOf(url);
	// Away (owner, 2026-12-04: icons took 5-10 s): a service that did not answer is answered for at once until it
	// answers again, found out behind the scenes. Waiting 8 s each, six home-lab tiles held all six of the browser's
	// connections to gro, so every icon and picture waited behind them.
	if (away.has(host)) {
		probe(host, url);
		throw new Error(`${host} did not answer a moment ago.`);
	}
	// First a knock on its port (owner, 2026-12-11): a machine that is not there (away from home, the server off)
	// leaves a fetch hanging the full 8 s; a knock gives up after 1.5 s.
	if (!up.has(host) && !(await knock(url))) {
		away.set(host, Date.now());
		throw new Error(`${host} did not answer.`);
	}
	up.add(host);
	try {
		return await reach(url, init);
	} catch (e) {
		up.delete(host);
		away.set(host, 0);
		throw e;
	}
}

/** Whether something answers on the address's port within 1.5 s. */
function knock(url: string): Promise<boolean> {
	const u = new URL(url);
	const port = Number(u.port) || (u.protocol === 'https:' ? 443 : 80);
	return new Promise((ok) => {
		const s = connect({ host: u.hostname.replace(/^\[|\]$/g, ''), port, timeout: 1500 });
		const done = (yes: boolean) => (s.destroy(), ok(yes));
		s.once('connect', () => done(true)).once('timeout', () => done(false)).once('error', () => done(false));
	});
}

const reach = (url: string, init: RequestInit = {}) =>
	fetch(url, { ...init, redirect: 'follow', signal: AbortSignal.timeout(8_000), headers: { 'user-agent': 'gro-dashboard', ...init.headers } });
const hostOf = (url: string) => {
	try {
		return new URL(url).host;
	} catch {
		return url;
	}
};

/** Services that did not answer, by host: when they were last tried behind the scenes. */
// Kept on globalThis so a reload of this file (every code change under `pnpm dev`) keeps them.
const kept = globalThis as typeof globalThis & { groServices?: { away: Map<string, number>; up: Set<string> } };
kept.groServices ??= { away: new Map(), up: new Set() };
const away = kept.groServices.away;
/** Services that answered, so they are not knocked on again until they fail. */
const up = kept.groServices.up;
const PROBE_EVERY = 20_000;
function probe(host: string, url: string) {
	const last = away.get(host)!;
	if (last < 0 || Date.now() - last < PROBE_EVERY) return; // one at a time, and not too often
	away.set(host, -1);
	reach(url)
		.then(() => (away.delete(host), up.add(host))) // any answer, even "no key": it is there again
		.catch(() => away.set(host, Date.now()));
}
/** Try this service for real next time (Settings → Connections → Test). */
export const tryAgain = (url: string) => void away.delete(hostOf(url));
