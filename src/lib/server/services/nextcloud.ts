// Nextcloud (owner's calls, 2026-10-11): storage, recent files, server health and notifications, each switched
// on or off in Edit, through a connection whose key is "username:app password" (Personal settings → Security).
// Look only.
import { serviceFetch, type Connection } from '#lib/server/connections.js';

export type Storage = { used: number; total: number | null };
export type RecentFile = { name: string; path: string; modified: number; link: string };
export type Health = { version: string; freeSpace: number | null; users: number | null; activeDay: number | null; updates: number | null };
export type Note = { id: number; app: string; subject: string; message: string; time: number; link: string };
export const PARTS = ['storage', 'recent', 'health', 'notes'] as const;
export type Part = (typeof PARTS)[number];
/** Each part asked for: its result, or `error` saying why it could not be read. */
export type NextcloudInfo = { storage?: Storage; recent?: RecentFile[]; health?: Health; notes?: Note[]; errors: Partial<Record<Part, string>> };

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() && Number.isFinite(+v) ? +v : null);

/** The key split into a username and an app password, at the first colon. */
export function login(secret: string): { user: string; password: string } | null {
	const i = secret.indexOf(':');
	return i > 0 && i < secret.length - 1 ? { user: secret.slice(0, i).trim(), password: secret.slice(i + 1).trim() } : null;
}

/** /ocs/v2.php/cloud/user: the user's quota. Nextcloud gives a negative total for "unlimited". */
export function readStorage(body: unknown): Storage {
	const q = (body as { ocs?: { data?: { quota?: Record<string, unknown> } } })?.ocs?.data?.quota;
	if (!q) throw new Error('Nextcloud gave no storage figures.');
	const used = num(q.used) ?? 0;
	const total = num(q.total);
	const quota = num(q.quota);
	return { used, total: quota != null && quota < 0 ? null : total };
}

/** A WebDAV SEARCH answer (multistatus) read into files, newest first. */
export function readRecent(xml: string, root: string): RecentFile[] {
	return (xml.match(/<d:response>[\s\S]*?<\/d:response>/gi) ?? [])
		.map((r) => {
			const tag = (t: string) => r.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`, 'i'))?.[1]?.trim() ?? '';
			const href = decodeURIComponent(tag('d:href'));
			const path = href.replace(/^.*?\/remote\.php\/dav\/files\/[^/]+/, '');
			const id = tag('oc:fileid');
			return { name: tag('d:displayname') || path.split('/').pop() || path, path, modified: Date.parse(tag('d:getlastmodified')) || 0, link: id ? `${root}/f/${id}` : `${root}/apps/files/` };
		})
		.filter((f) => f.path && !f.path.endsWith('/'))
		.sort((a, b) => b.modified - a.modified);
}

/** /ocs/v2.php/apps/serverinfo/api/v1/info (admins only). */
export function readHealth(body: unknown): Health {
	const d = (body as { ocs?: { data?: Record<string, any> } })?.ocs?.data;
	if (!d?.nextcloud) throw new Error('Nextcloud gave no server figures.');
	const sys = d.nextcloud.system ?? {};
	return {
		version: String(sys.version ?? ''),
		freeSpace: num(sys.freespace),
		users: num(d.nextcloud.storage?.num_users),
		activeDay: num(d.activeUsers?.last24hours),
		updates: num(sys.apps?.num_updates_available)
	};
}

/** /ocs/v2.php/apps/notifications/api/v2/notifications, newest first. */
export function readNotes(body: unknown): Note[] {
	const list = (body as { ocs?: { data?: unknown } })?.ocs?.data;
	if (!Array.isArray(list)) throw new Error('Nextcloud gave no notifications.');
	return list
		.map((n): Note => ({ id: Number(n.notification_id), app: String(n.app ?? ''), subject: String(n.subject ?? ''), message: String(n.message ?? ''), time: Date.parse(n.datetime) || 0, link: /^https?:\/\//.test(n.link ?? '') ? n.link : '' }))
		.sort((a, b) => b.time - a.time);
}

const SEARCH = (user: string, n: number) => `<?xml version="1.0"?>
<d:searchrequest xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns"><d:basicsearch>
<d:select><d:prop><d:displayname/><d:getlastmodified/><oc:fileid/></d:prop></d:select>
<d:from><d:scope><d:href>/files/${user}</d:href><d:depth>infinity</d:depth></d:scope></d:from>
<d:where><d:not><d:eq><d:prop><d:getcontenttype/></d:prop><d:literal>httpd/unix-directory</d:literal></d:eq></d:not></d:where>
<d:orderby><d:order><d:prop><d:getlastmodified/></d:prop><d:descending/></d:order></d:orderby>
<d:limit><d:nresults>${n}</d:nresults></d:limit>
</d:basicsearch></d:searchrequest>`;

/** The parts asked for through one connection; a part that fails says why, the rest still show. */
export async function nextcloudInfo(c: Connection, parts: readonly Part[]): Promise<NextcloudInfo> {
	const me = login(c.secret);
	if (!me) throw new Error('The key is your username, a colon, then an app password (Personal settings → Security).');
	const root = c.url.replace(/\/+$/, '');
	const auth = `Basic ${Buffer.from(`${me.user}:${me.password}`).toString('base64')}`;
	const ask = async (path: string, init: RequestInit = {}) => {
		const res = await serviceFetch(`${root}${path}`, { ...init, headers: { authorization: auth, 'ocs-apirequest': 'true', accept: 'application/json', ...init.headers } }).catch(() => {
			throw new Error(`Nextcloud did not answer at ${root}.`);
		});
		if (res.status === 401) throw new Error('Nextcloud did not accept the username and app password.');
		if (res.status === 403) throw new Error('Only a Nextcloud admin can see this.');
		if (res.status === 404) throw new Error('This Nextcloud does not have that (an app may be off).');
		if (!res.ok && res.status !== 207) throw new Error(`Nextcloud answered ${res.status}.`);
		return res;
	};
	const json = (r: Response) => r.json().catch(() => {
		throw new Error(`That address does not answer like Nextcloud: ${root}.`);
	});
	const read: Record<Part, () => Promise<unknown>> = {
		storage: async () => readStorage(await json(await ask(`/ocs/v2.php/cloud/user?format=json`))),
		recent: async () => readRecent(await (await ask('/remote.php/dav/', { method: 'SEARCH', headers: { 'content-type': 'text/xml' }, body: SEARCH(encodeURIComponent(me.user), 8) })).text(), root),
		health: async () => readHealth(await json(await ask('/ocs/v2.php/apps/serverinfo/api/v1/info?format=json'))),
		notes: async () => readNotes(await json(await ask('/ocs/v2.php/apps/notifications/api/v2/notifications?format=json')))
	};
	const info: NextcloudInfo = { errors: {} };
	await Promise.all(
		parts.map(async (p) => {
			try {
				(info as Record<string, unknown>)[p] = await read[p]();
			} catch (e) {
				info.errors[p] = e instanceof Error ? e.message : 'It could not be read.';
			}
		})
	);
	return info;
}
