// Uptime Kuma (owner's calls, 2026-10-11): the monitors on one of the owner's status pages, read without a key
// (a status page is public on the home network). The connection's address is the status page's own address,
// as copied from the browser: http://192.168.1.2:3001/status/home. Look only.
import { serviceFetch, type Connection } from '#lib/server/connections.js';
import { appIconFor } from '#lib/server/iconsets.js';

export type MonitorState = 'up' | 'down' | 'pending' | 'maintenance' | 'unknown';
/** `beats`: the latest checks, oldest first (at most `BEATS`); `uptime`: the last 24 hours, 0 to 1, if known;
 * `ping`: the last response time in ms; `icon`: its app's icon (Dashboard Icons), when the name matches one. */
export type Monitor = { id: number; name: string; group: string; state: MonitorState; beats: MonitorState[]; uptime: number | null; ping: number | null; message: string; icon: string | null };
export type KumaInfo = { title: string; monitors: Monitor[] };

export const BEATS = 30;
const STATES: MonitorState[] = ['down', 'up', 'pending', 'maintenance'];
const state = (n: unknown): MonitorState => STATES[Number(n)] ?? 'unknown';

/** The status page's address split into the server's root and the page's slug; null if it is not one. */
export function statusPage(url: string): { root: string; slug: string } | null {
	try {
		const u = new URL(url);
		const m = u.pathname.match(/^(.*?)\/status\/([^/?#]+)\/?$/);
		return m ? { root: `${u.origin}${m[1]}`, slug: decodeURIComponent(m[2]!) } : null;
	} catch {
		return null;
	}
}

/** The page (its groups of monitors) and its heartbeats read into what the module shows, in the page's order. */
export function readKuma(page: unknown, beats: unknown): KumaInfo {
	const p = page as { config?: { title?: string }; publicGroupList?: { name?: string; monitorList?: { id?: number; name?: string }[] }[] };
	if (!Array.isArray(p?.publicGroupList)) throw new Error('That status page gave no monitors.');
	const b = beats as { heartbeatList?: Record<string, { status?: number; ping?: number | null; msg?: string }[]>; uptimeList?: Record<string, number> };
	const monitors = p.publicGroupList.flatMap((g) =>
		(g.monitorList ?? []).map((m): Monitor => {
			const list = b?.heartbeatList?.[String(m.id)] ?? [];
			const last = list.at(-1);
			const uptime = b?.uptimeList?.[`${m.id}_24`];
			const name = String(m.name ?? `Monitor ${m.id}`);
			return {
				id: Number(m.id),
				name,
				group: String(g.name ?? ''),
				state: last ? state(last.status) : 'unknown',
				beats: list.slice(-BEATS).map((h) => state(h.status)),
				uptime: typeof uptime === 'number' ? uptime : null,
				ping: typeof last?.ping === 'number' ? last.ping : null,
				message: String(last?.msg ?? ''),
				icon: appIconFor([name, name.split(/[\s(:–-]/)[0]!])
			};
		})
	);
	return { title: String(p.config?.title ?? ''), monitors };
}

/** The monitors through one connection. Throws with what to do when the page cannot be read. */
export async function kumaInfo(c: Connection): Promise<KumaInfo> {
	const at = statusPage(c.url);
	if (!at) throw new Error('This is Uptime Kuma’s own address. gro reads a status page: in Uptime Kuma, Status Pages → New Status Page, add your monitors, Save, then put that page’s address in the connection (it ends in /status/ and the page’s name).');
	const ask = async (path: string) => {
		const res = await serviceFetch(`${at.root}${path}`).catch(() => {
			throw new Error(`Uptime Kuma did not answer at ${at.root}. Is it running?`);
		});
		if (res.status === 404) throw new Error(`Uptime Kuma has no status page called “${at.slug}”.`);
		if (!res.ok) throw new Error(`Uptime Kuma answered ${res.status} at ${at.root}${path}.`);
		return res.json().catch(() => {
			throw new Error(`That address does not answer like Uptime Kuma: ${at.root}.`);
		});
	};
	const slug = encodeURIComponent(at.slug);
	const [page, beats] = await Promise.all([ask(`/api/status-page/${slug}`), ask(`/api/status-page/heartbeat/${slug}`)]);
	return readKuma(page, beats);
}
