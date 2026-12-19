import { error } from '@sveltejs/kit';
import { INERT } from '#lib/server/inert.js';
import { fetchBytes } from '#lib/server/fetcher.js';

// A picture from the internet for a bookmark's own icon or the Picture module, fetched by gro's server (a page may not read most
// sites' pictures itself). Same rules as all outside fetches (fetcher.ts). The Modules window shrinks it and
// keeps it in the module, so nothing is fetched again.
// GET /api/picture?url=https://example.com/logo.png
export async function GET({ url }) {
	// The browser tests never reach the internet (they stub this route).
	if (process.env.GRO_TEST === '1') error(404, 'No picture (test)');
	// Up to 10 MB: a photo for the Picture module is often several MB before the Modules window shrinks it.
	const got = await fetchBytes(url.searchParams.get('url') ?? '', 10 * 1024 * 1024);
	if (!got || got.status >= 400) error(404, 'That address gave no picture.');
	if (!got.type.startsWith('image/')) error(415, 'That address is not a picture.');
	return new Response(new Uint8Array(got.body), { headers: { ...INERT, 'content-type': got.type, 'cache-control': 'public, max-age=86400' } });
}
