// Google Calendar through gro (src/lib/server/google.ts): GET `?status&origin=` (whether a client is set and gro is
// signed in, and whether the address Google sends back must be pasted), `?from=&to=` (the events between); POST
// { login, origin } (Google's sign-in address), { paste } (the address Google sent the owner to), { logout }.
// Never the internet in browser tests (they stub this route).
import { error, json } from '@sveltejs/kit';
import { readPasted } from '#lib/modules/gcal.js';
import { events, finish, login, logout, status } from '#lib/server/google.js';

const fail = (e: unknown) => error(502, e instanceof Error ? e.message : 'Google did not answer.');

export async function GET({ url }) {
	if (process.env.GRO_TEST === '1') error(404, 'No Google (test)');
	const q = url.searchParams;
	if (q.has('status')) return json(status(q.get('origin') || url.origin));
	const [from, to] = [new Date(q.get('from') ?? ''), new Date(q.get('to') ?? '')];
	if (isNaN(+from) || isNaN(+to) || to <= from || +to - +from > 400 * 86_400_000) error(400, 'A range is needed.');
	try {
		return json(await events(from, to));
	} catch (e) {
		fail(e);
	}
}

export async function POST({ request, url }) {
	if (process.env.GRO_TEST === '1') error(404, 'No Google (test)');
	const body = await request.json().catch(() => null);
	try {
		if (body?.login) return json({ url: login(typeof body.origin === 'string' ? body.origin : url.origin) });
		if (typeof body?.paste === 'string') {
			const got = readPasted(body.paste);
			if (!got) error(400, 'That is not the address Google sent you to: copy the whole address from the top of that page.');
			await finish(got.code, got.state);
			return json({ ok: true });
		}
		if (body?.logout) return json({ ok: logout() === undefined });
	} catch (e) {
		if (e && typeof e === 'object' && 'status' in e) throw e;
		fail(e);
	}
	error(400, 'What should gro do?');
}
