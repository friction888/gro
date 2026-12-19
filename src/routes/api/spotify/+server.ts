// Spotify through gro (src/lib/server/spotify.ts): GET `?status&origin=` (the address the page has, which is where
// Spotify must send the login back), `?now` (what plays), `?recent` (the last 10
// playlists), `?img=` a cover; POST { login, origin } (Spotify's login address), { paste } (the address Spotify sent the owner
// to, when gro cannot take it back itself), { do, uri?, volume? } (play, pause, next, previous, volume), { logout }.
// Never the internet in browser tests (they stub this route).
import { error, json } from '@sveltejs/kit';
import { readPasted } from '#lib/modules/spotify.js';
import { control, cover, finish, login, logout, nowPlaying, recentlyPlayed, status, type Action } from '#lib/server/spotify.js';

const fail = (e: unknown) => error(502, e instanceof Error ? e.message : 'Spotify did not answer.');

export async function GET({ url }) {
	if (process.env.GRO_TEST === '1') error(404, 'No Spotify (test)');
	const q = url.searchParams;
	try {
		if (q.has('status')) return json(status(q.get('origin') || url.origin));
		if (q.has('now')) return json(await nowPlaying());
		if (q.has('recent')) return json(await recentlyPlayed());
	} catch (e) {
		fail(e);
	}
	const got = await cover(q.get('img') ?? '');
	if (!got) error(404);
	return new Response(new Uint8Array(got.body), { headers: { 'content-type': got.type, 'cache-control': 'public, max-age=604800' } });
}

export async function POST({ request, url }) {
	if (process.env.GRO_TEST === '1') error(404, 'No Spotify (test)');
	const body = await request.json().catch(() => null);
	try {
		if (body?.login) return json({ url: login(typeof body.origin === 'string' ? body.origin : url.origin) });
		if (typeof body?.paste === 'string') {
			const got = readPasted(body.paste);
			if (!got) error(400, 'That is not the address Spotify sent you to: copy the whole address from the top of that page.');
			await finish(got.code, got.state);
			return json({ ok: true });
		}
		if (body?.logout) return json({ ok: logout() === undefined });
		if (typeof body?.do === 'string' && ['play', 'pause', 'next', 'previous', 'volume'].includes(body.do)) {
			await control(body as Action);
			return json({ ok: true });
		}
	} catch (e) {
		if (e && typeof e === 'object' && 'status' in e) throw e;
		fail(e);
	}
	error(400, 'What should gro do?');
}
