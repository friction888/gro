// Downloads, gro's side (owner, 2026-10-27; rules in src/lib/modules/downloads.ts): qBittorrent (its Web UI API, a
// username and password if it asks), Transmission (its RPC, a username and password if set) or SABnzbd (its API key),
// each a connection. Reads what is downloading; pauses and resumes one, or all.
import { serviceFetch, type Connection } from '#lib/server/connections.js';
import { readQbit, readSab, readTransmission, type DownloadsInfo } from '#lib/modules/downloads.js';

const root = (c: Connection) => c.url.replace(/\/+$/, '');
const userPass = (c: Connection) => {
	const i = c.secret.indexOf(':');
	return i < 0 ? [c.secret, ''] : [c.secret.slice(0, i), c.secret.slice(i + 1)];
};
const unreachable = (name: string, c: Connection) => () => {
	throw new Error(`${name} did not answer at ${root(c)}.`);
};

// qBittorrent: a login gives a cookie, kept per connection; a 403 means it ran out, so log in once more.
const qbitCookies = new Map<string, string>();
async function qbitLogin(c: Connection) {
	const [username, password] = userPass(c);
	const res = await serviceFetch(`${root(c)}/api/v2/auth/login`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', referer: root(c) }, body: new URLSearchParams({ username: username!, password: password! }) }).catch(unreachable('qBittorrent', c));
	const text = await res.text();
	if (!res.ok || text.trim() === 'Fails.') throw new Error('qBittorrent did not accept the username and password.');
	qbitCookies.set(c.id, (res.headers.get('set-cookie') ?? '').split(';')[0]!);
}
async function qbit(c: Connection, path: string, form?: Record<string, string>, again = true): Promise<Response> {
	const init: RequestInit = form ? { method: 'POST', body: new URLSearchParams(form), headers: { 'content-type': 'application/x-www-form-urlencoded' } } : {};
	const res = await serviceFetch(`${root(c)}/api/v2/${path}`, { ...init, headers: { ...init.headers, cookie: qbitCookies.get(c.id) ?? '', referer: root(c) } }).catch(unreachable('qBittorrent', c));
	if (res.status === 403 && again) {
		await qbitLogin(c);
		return qbit(c, path, form, false);
	}
	return res;
}
async function qbitJson(c: Connection, path: string) {
	const res = await qbit(c, path);
	if (!res.ok) throw new Error(`qBittorrent answered ${res.status}.`);
	return res.json();
}

// Transmission: every request carries a session id, which a 409 answer hands out.
const sessions = new Map<string, string>();
async function transmission(c: Connection, method: string, args: object = {}, again = true): Promise<any> {
	const [user, pass] = userPass(c);
	const url = /\/rpc$/.test(root(c)) ? root(c) : `${root(c)}/transmission/rpc`;
	const res = await serviceFetch(url, {
		method: 'POST',
		headers: { 'content-type': 'application/json', 'x-transmission-session-id': sessions.get(c.id) ?? '', ...(user && { authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}` }) },
		body: JSON.stringify({ method, arguments: args })
	}).catch(unreachable('Transmission', c));
	if (res.status === 409 && again) {
		sessions.set(c.id, res.headers.get('x-transmission-session-id') ?? '');
		return transmission(c, method, args, false);
	}
	if (res.status === 401) throw new Error('Transmission did not accept the username and password.');
	if (!res.ok) throw new Error(`Transmission answered ${res.status}.`);
	return res.json();
}

async function sab(c: Connection, query: Record<string, string>): Promise<any> {
	const res = await serviceFetch(`${root(c)}/api?${new URLSearchParams({ ...query, output: 'json', apikey: c.secret })}`).catch(unreachable('SABnzbd', c));
	if (!res.ok) throw new Error(`SABnzbd answered ${res.status}.`);
	const body = await res.json();
	if (body?.status === false) throw new Error(/key/i.test(String(body.error)) ? 'SABnzbd did not accept the API key (Config → General).' : `SABnzbd: ${body.error}`);
	return body;
}

const FIELDS = ['id', 'hashString', 'name', 'percentDone', 'rateDownload', 'rateUpload', 'eta', 'status', 'error', 'totalSize', 'peersSendingToUs'];

/** What is downloading, and what is done. */
export async function downloadsInfo(c: Connection): Promise<DownloadsInfo> {
	if (c.kind === 'qbittorrent') {
		const [torrents, transfer] = await Promise.all([qbitJson(c, 'torrents/info'), qbitJson(c, 'transfer/info')]);
		return readQbit(torrents, transfer);
	}
	if (c.kind === 'transmission') return readTransmission(await transmission(c, 'torrent-get', { fields: FIELDS }));
	if (c.kind === 'sabnzbd') return readSab(await sab(c, { mode: 'queue' }));
	throw new Error('Not a downloads connection.');
}

/** Pause or resume one (its id) or all (no id). */
export async function downloadsAction(c: Connection, action: 'pause' | 'resume', id?: string) {
	if (c.kind === 'qbittorrent') {
		const hashes = id || 'all';
		// qBittorrent 5 says stop and start; 4 says pause and resume.
		const res = await qbit(c, `torrents/${action === 'pause' ? 'stop' : 'start'}`, { hashes });
		if (res.status === 404) await qbit(c, `torrents/${action}`, { hashes });
		else if (!res.ok) throw new Error(`qBittorrent answered ${res.status}.`);
	} else if (c.kind === 'transmission') {
		const torrents = await transmission(c, 'torrent-get', { fields: ['id', 'hashString'] });
		const ids = id ? (torrents?.arguments?.torrents ?? []).filter((t: any) => t.hashString === id || String(t.id) === id).map((t: any) => t.id) : undefined;
		await transmission(c, action === 'pause' ? 'torrent-stop' : 'torrent-start', ids ? { ids } : {});
	} else if (c.kind === 'sabnzbd') {
		await sab(c, id ? { mode: 'queue', name: action, value: id } : { mode: action });
	}
}
