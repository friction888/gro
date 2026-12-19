// Speedtest Tracker, gro's side (owner, 2026-11-02; rules in src/lib/modules/speedtest.ts): the latest test and the
// last days' tests, with an API token (Speedtest Tracker → API Tokens, the Read Results ability). Look only.
import { serviceFetch, type Connection } from '#lib/server/connections.js';
import { readResult, readResults, type SpeedInfo } from '#lib/modules/speedtest.js';

const root = (c: Connection) => c.url.replace(/\/+$/, '').replace(/\/(admin|api).*$/, '');

async function ask(c: Connection, path: string): Promise<any> {
	const res = await serviceFetch(`${root(c)}/api/v1${path}`, { headers: { authorization: `Bearer ${c.secret}`, accept: 'application/json' } }).catch(() => {
		throw new Error(`Speedtest Tracker did not answer at ${root(c)}.`);
	});
	if (res.status === 401 || res.status === 403) throw new Error('Speedtest Tracker did not accept the API token (it needs Read Results).');
	if (res.status === 404 && path.endsWith('/latest')) return null; // no test yet
	if (!res.ok) throw new Error(`Speedtest Tracker answered ${res.status}.`);
	return res.json();
}

/** The latest test, and every test of the last `days` days (at most 500). */
export async function speedInfo(c: Connection, days: number): Promise<SpeedInfo> {
	const from = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
	const [latest, list] = await Promise.all([ask(c, '/results/latest'), ask(c, `/results?filter[start_at]=${from}&sort=-created_at&per.page=500`)]);
	return { latest: latest ? readResult(latest.data ?? latest) : null, history: readResults(list) };
}
