// Spotify, gro's side (owner's calls, 2026-10-16; rules in src/lib/modules/spotify.ts). The owner's app on Spotify's
// developer site gives a Client ID (Settings → Connections → Spotify); logging in is Spotify's PKCE flow, so there is
// no secret, only the login Spotify hands back, kept here in its own table (not in the export file: log in again
// after restoring). Every call goes from here to api.spotify.com; the page never sees the login.
import { createHash, randomBytes } from 'node:crypto';
import { authorizeUrl, PASTE_REDIRECT, picture, readPlayback, recentContexts, redirectFor, SPOTIFY_PICTURES, type NowPlaying, type Recent } from '#lib/modules/spotify.js';
import { db } from '#lib/server/db.js';
import type { Connection } from '#lib/server/connections.js';

const TIMEOUT = 8_000;
db.exec(`CREATE TABLE IF NOT EXISTS spotify (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
const get = (key: string) => (db.prepare('SELECT value FROM spotify WHERE key = ?').get(key) as { value: string } | undefined)?.value ?? '';
const put = (key: string, value: string) => db.prepare('INSERT INTO spotify (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
/** Forget the login (Log out, and the browser tests' reset). */
export const logout = () => void db.prepare('DELETE FROM spotify').run();

const clientId = () => ((db.prepare(`SELECT * FROM connections WHERE kind = 'spotify' ORDER BY rowid LIMIT 1`).get() as Connection | undefined)?.secret ?? '').trim();

export function status(origin: string) {
	const redirect = redirectFor(origin);
	return { clientId: !!clientId(), connected: !!get('refresh'), redirect: redirect || PASTE_REDIRECT, paste: !redirect };
}

// A login in progress: its PKCE verifier and where Spotify sends it back, by its state, for ten minutes.
const pending = new Map<string, { verifier: string; redirect: string; at: number }>();
const b64url = (b: Buffer) => b.toString('base64url');

/** The address of Spotify's login page for this gro (`origin`: the address the page has). */
export function login(origin: string): string {
	const id = clientId();
	if (!id) throw new Error('Add a Spotify connection with your Client ID in Settings → Connections first.');
	for (const [k, v] of pending) if (Date.now() - v.at > 600_000) pending.delete(k);
	const verifier = b64url(randomBytes(48));
	const state = b64url(randomBytes(12));
	const redirect = redirectFor(origin) || PASTE_REDIRECT;
	pending.set(state, { verifier, redirect, at: Date.now() });
	return authorizeUrl(id, redirect, b64url(createHash('sha256').update(verifier).digest()), state);
}

async function tokens(body: Record<string, string>) {
	const res = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body), signal: AbortSignal.timeout(TIMEOUT) });
	const json = await res.json().catch(() => null);
	if (!res.ok || !json?.access_token) throw new Error(json?.error_description ? `Spotify said: ${json.error_description}` : 'Spotify did not log gro in.');
	put('access', json.access_token);
	put('expires', String(Date.now() + (Number(json.expires_in) || 3600) * 1000 - 60_000));
	if (json.refresh_token) put('refresh', json.refresh_token);
}

/** The code Spotify sent back (to gro's callback, or pasted by the owner) turned into a login. */
export async function finish(code: string, state: string) {
	const p = pending.get(state);
	if (!p) throw new Error('That login is too old or not from this gro: press Log in to Spotify again.');
	pending.delete(state);
	await tokens({ grant_type: 'authorization_code', code, redirect_uri: p.redirect, client_id: clientId(), code_verifier: p.verifier });
}

async function access(fresh = false): Promise<string> {
	if (!get('refresh')) throw new Error('Log in to Spotify first.');
	if (fresh || Date.now() > Number(get('expires'))) await tokens({ grant_type: 'refresh_token', refresh_token: get('refresh'), client_id: clientId() });
	return get('access');
}

/** One call to Spotify's Web API; the login renewed once if Spotify says it has run out. */
async function api(path: string, init: RequestInit = {}, again = true): Promise<Response> {
	const res = await fetch(`https://api.spotify.com/v1${path}`, { ...init, headers: { authorization: `Bearer ${await access(!again)}`, ...(init.body && { 'content-type': 'application/json' }) }, signal: AbortSignal.timeout(TIMEOUT) });
	if (res.status === 401 && again) return api(path, init, false);
	return res;
}
async function problem(res: Response): Promise<Error> {
	const json = await res.json().catch(() => null);
	const reason = String(json?.error?.reason ?? '');
	if (reason === 'NO_ACTIVE_DEVICE' || res.status === 404) return new Error('Nothing to control: start Spotify on one of your devices first.');
	if (reason === 'PREMIUM_REQUIRED' || res.status === 403) return new Error('Spotify lets only Premium accounts be controlled from gro.');
	if (res.status === 429) return new Error('Spotify asks gro to wait a moment.');
	return new Error(json?.error?.message ? `Spotify said: ${json.error.message}` : 'Spotify did not answer.');
}

export async function nowPlaying(): Promise<NowPlaying | null> {
	const res = await api('/me/player?additional_types=episode');
	if (res.status === 204) return null;
	if (!res.ok) throw await problem(res);
	return readPlayback(await res.json().catch(() => null));
}

// The last playlists, with their names and covers, kept a minute (they change only when something new is played).
let recentKept: { at: number; list: Recent[] } | null = null;
export async function recentlyPlayed(): Promise<Recent[]> {
	if (recentKept && Date.now() - recentKept.at < 60_000) return recentKept.list;
	const res = await api('/me/player/recently-played?limit=50');
	if (!res.ok) throw await problem(res);
	const found = recentContexts(await res.json());
	const list = await Promise.all(
		found.map(async (c): Promise<Recent> => {
			const path = c.kind === 'playlist' ? `/playlists/${c.id}?fields=name,images` : `/${c.kind}s/${c.id}`;
			const got = await api(path).then((r) => (r.ok ? r.json() : null)).catch(() => null);
			// A playlist Spotify does not show to outside apps (some of its own mixes) keeps a plain name.
			return { ...c, name: String(got?.name ?? (c.kind === 'playlist' ? 'A Spotify playlist' : 'Spotify')), image: picture(got?.images) };
		})
	);
	recentKept = { at: Date.now(), list };
	return list;
}

export type Action = { do: 'play' | 'pause' | 'next' | 'previous' | 'volume'; uri?: string; volume?: number };
export async function control(a: Action) {
	const res =
		a.do === 'play' ? await api('/me/player/play', { method: 'PUT', ...(a.uri && /^spotify:(playlist|album|artist):[A-Za-z0-9]+$/.test(a.uri) && { body: JSON.stringify({ context_uri: a.uri }) }) })
		: a.do === 'pause' ? await api('/me/player/pause', { method: 'PUT' })
		: a.do === 'next' ? await api('/me/player/next', { method: 'POST' })
		: a.do === 'previous' ? await api('/me/player/previous', { method: 'POST' })
		: await api(`/me/player/volume?volume_percent=${Math.round(Math.min(100, Math.max(0, Number(a.volume) || 0)))}`, { method: 'PUT' });
	if (!res.ok) throw await problem(res);
}

// Covers, only from Spotify's picture hosts, kept while gro runs.
const pictures = new Map<string, { type: string; body: Buffer }>();
export async function cover(url: string): Promise<{ type: string; body: Buffer } | null> {
	if (!SPOTIFY_PICTURES.test(url)) return null;
	const hit = pictures.get(url);
	if (hit) return hit;
	try {
		const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
		if (!res.ok || !res.headers.get('content-type')?.startsWith('image/')) return null;
		const got = { type: res.headers.get('content-type')!, body: Buffer.from(await res.arrayBuffer()) };
		if (pictures.size >= 200) pictures.delete(pictures.keys().next().value!); // ponytail: a plain map, a few hundred covers
		pictures.set(url, got);
		return got;
	} catch {
		return null;
	}
}
