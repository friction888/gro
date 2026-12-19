// Pi-hole (owner's call, 2026-10-04): today's numbers for the Pi-hole module. Version 6 (its /api, a session
// from the app password) and version 5 (admin/api.php with the API token) are both read; which one is found out
// the first time. Look only: gro never turns blocking on or off. Also the devices it has seen (version 6), for
// Since you last looked's "new device" (owner, 2026-10-11).
import { serviceFetch, type Connection } from '#lib/server/connections.js';

export type PiholeStats = { total: number; blocked: number; percent: number; domains: number; enabled: boolean; version: 5 | 6 };

const sessions = new Map<string, string>(); // connection id → Pi-hole 6 session, reused (Pi-hole allows only a few)
const base = (url: string) => url.replace(/\/admin\/?$/, '');

async function v6(c: Connection, again = true): Promise<PiholeStats | null> {
	const root = base(c.url);
	let sid = sessions.get(c.id) ?? '';
	if (!sid && c.secret) {
		const auth = await serviceFetch(`${root}/api/auth`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: c.secret }) });
		if (auth.status === 404) return null; // not version 6
		const body = await auth.json().catch(() => null);
		if (!auth.ok || !body?.session?.valid) throw new Error('Pi-hole did not take that password.');
		sid = body.session.sid ?? '';
		sessions.set(c.id, sid);
	}
	const headers = sid ? { 'X-FTL-SID': sid } : undefined;
	const sum = await serviceFetch(`${root}/api/stats/summary`, { headers });
	if (sum.status === 404) return null;
	if (sum.status === 401) {
		sessions.delete(c.id); // the session ran out: one new one
		if (again && c.secret) return v6(c, false);
		throw new Error(c.secret ? 'Pi-hole did not take that password.' : 'Pi-hole wants a password: add its app password to the connection.');
	}
	if (!sum.ok) throw new Error(`Pi-hole answered ${sum.status}.`);
	const s = await sum.json();
	const blocking = await serviceFetch(`${root}/api/dns/blocking`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
	return {
		total: Number(s.queries?.total ?? 0),
		blocked: Number(s.queries?.blocked ?? 0),
		percent: Number(s.queries?.percent_blocked ?? 0),
		domains: Number(s.gravity?.domains_being_blocked ?? 0),
		enabled: blocking ? blocking.blocking === 'enabled' : true,
		version: 6
	};
}

async function v5(c: Connection): Promise<PiholeStats> {
	const res = await serviceFetch(`${base(c.url)}/admin/api.php?summaryRaw&auth=${encodeURIComponent(c.secret)}`);
	const s = res.ok ? await res.json().catch(() => null) : null;
	if (!s || Array.isArray(s) || s.dns_queries_today === undefined) throw new Error(res.ok ? 'Pi-hole gave no numbers: check its API token.' : `Pi-hole answered ${res.status}.`);
	return {
		total: Number(s.dns_queries_today),
		blocked: Number(s.ads_blocked_today),
		percent: Number(s.ads_percentage_today),
		domains: Number(s.domains_being_blocked),
		enabled: s.status === 'enabled',
		version: 5
	};
}

/** Today's numbers. Throws with a message meant for the owner when Pi-hole cannot be read. */
export async function piholeStats(c: Connection): Promise<PiholeStats> {
	try {
		return (await v6(c)) ?? (await v5(c));
	} catch (e) {
		if (e instanceof Error && (e.name === 'TimeoutError' || e.message === 'fetch failed')) throw new Error(`Pi-hole at ${c.url} cannot be reached.`);
		throw e;
	}
}

/** A device on the home network as Pi-hole knows it: `key` its hardware address (Pi-hole writes "ip-…" when it
 * does not know one); its name and address from the newest of its addresses; the maker from the address. */
export type Device = { key: string; name: string; ip: string; vendor: string };

/** Pi-hole 6's device list (GET /api/network/devices) read into devices. */
export function readDevices(body: unknown): Device[] {
	const list = (body as { devices?: unknown })?.devices;
	if (!Array.isArray(list)) throw new Error('Pi-hole gave no device list.');
	return list
		.filter((d) => typeof d?.hwaddr === 'string' && d.hwaddr && d.hwaddr !== '00:00:00:00:00:00')
		.map((d): Device => {
			const ips = (Array.isArray(d.ips) ? d.ips : []).slice().sort((a: { lastSeen?: number }, b: { lastSeen?: number }) => (b.lastSeen ?? 0) - (a.lastSeen ?? 0));
			return { key: d.hwaddr, name: String(ips.find((i: { name?: string }) => i.name)?.name ?? ''), ip: String(ips[0]?.ip ?? ''), vendor: String(d.macVendor ?? '') };
		});
}

/** Every device Pi-hole has seen (version 6 only; version 5 is not asked). */
export async function piholeDevices(c: Connection): Promise<Device[]> {
	const root = base(c.url);
	const get = async (again: boolean): Promise<Device[]> => {
		let sid = sessions.get(c.id) ?? '';
		if (!sid && c.secret) {
			const auth = await serviceFetch(`${root}/api/auth`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: c.secret }) });
			const body = await auth.json().catch(() => null);
			if (!auth.ok || !body?.session?.valid) throw new Error('Pi-hole did not take that password.');
			sid = body.session.sid ?? '';
			sessions.set(c.id, sid);
		}
		const res = await serviceFetch(`${root}/api/network/devices?max_devices=1000&max_addresses=4`, { headers: sid ? { 'X-FTL-SID': sid } : undefined });
		if (res.status === 401 && again && c.secret) return sessions.delete(c.id), get(false);
		if (!res.ok) throw new Error(`Pi-hole answered ${res.status}.`);
		return readDevices(await res.json());
	};
	return get(true);
}
