import { json } from '@sveltejs/kit';
import { answer, cache, connection } from '#lib/server/services/route.js';
import { speedInfo } from '#lib/server/services/speedtest.js';
import type { SpeedInfo } from '#lib/modules/speedtest.js';

// The Speed test module, from one of the owner's connections. GET /api/speedtest?c=<id>&days=<1–30> (kept 5 minutes:
// Speedtest Tracker tests every hour or so).
const kept = cache<SpeedInfo>(5 * 60_000);

export async function GET({ url }) {
	const c = connection(url.searchParams.get('c'), 'speedtest', 'Speedtest Tracker');
	const days = Math.max(1, Math.min(30, Number(url.searchParams.get('days')) || 7));
	return json(await answer('Speedtest Tracker did not answer.', () => kept.get(`${c.id}|${days}`, () => speedInfo(c, days))));
}
