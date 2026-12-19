import { json } from '@sveltejs/kit';
import { answer, cache, connection } from '#lib/server/services/route.js';
import { haStates, haSwitch, type Entity } from '#lib/server/services/homeassistant.js';

// Home Assistant for the module, from one of the owner's connections. GET /api/homeassistant?c=<id>&e=<ids>:
// the picked things (e, comma separated), or every thing without e (for picking them in Edit). Kept 5 seconds.
// POST { c, id, on }: turns a light or switch on or off (nothing else).
const kept = cache<Entity[]>(5_000);
const FAILED = 'Home Assistant did not answer.';
const ha = (id: unknown) => connection(id, 'homeassistant', 'Home Assistant');

export async function GET({ url }) {
	const c = ha(url.searchParams.get('c'));
	const list = await answer(FAILED, () => kept.get(c.id, () => haStates(c)));
	const picked = url.searchParams.get('e')?.split(',').filter(Boolean);
	return json(picked ? picked.map((id) => list.find((e) => e.id === id)).filter(Boolean) : list);
}

export async function POST({ request }) {
	const body = await request.json().catch(() => null);
	const c = ha(body?.c);
	await answer(FAILED, () => haSwitch(c, String(body?.id ?? ''), body?.on === true));
	kept.drop(c.id);
	return json({ ok: true });
}
