// Where Spotify sends the owner back after logging in (when gro is at https or 127.0.0.1): the login is kept on gro's
// server, then a small page says so. Its words only; nothing from the address is written into it.
import { finish } from '#lib/server/spotify.js';

const page = (ok: boolean, words: string) =>
	new Response(`<!doctype html><meta charset="utf-8"><title>gro · Spotify</title><body style="font:16px system-ui;margin:3em;max-width:32em"><h1>${ok ? 'Spotify is connected' : 'Spotify is not connected'}</h1><p>${words}</p></body>`, {
		status: ok ? 200 : 400,
		headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" }
	});

export async function GET({ url }) {
	const q = url.searchParams;
	if (q.get('error')) return page(false, 'Spotify was not given access. Close this tab and try Log in to Spotify again.');
	try {
		await finish(q.get('code') ?? '', q.get('state') ?? '');
		return page(true, 'You can close this tab: the Spotify tile in gro shows what plays.');
	} catch (e) {
		return page(false, (e instanceof Error ? e.message : 'Something went wrong.').replace(/[<>&]/g, ''));
	}
}
