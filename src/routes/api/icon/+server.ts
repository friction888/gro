import { error } from '@sveltejs/kit';
import { INERT } from '#lib/server/inert.js';
import { iconFor } from '#lib/server/icons.js';
import { siteOf } from '#lib/modules/icons.js';

// A bookmark's icon: Simple Icons, else the site's own (src/lib/server/icons.ts).
// GET /api/icon?site=github.com&colour=ebe4da&dark=1
// 404 when there is none, which is how a bookmark knows to draw its letter instead.
export async function GET({ url }) {
	// The browser tests never reach the internet: they see bookmarks fall back to their letter.
	if (process.env.GRO_TEST === '1' && url.searchParams.get('test') !== 'icon') error(404, 'No icon (test)');
	const site = siteOf(`https://${(url.searchParams.get('site') ?? '').replace(/^https?:\/\//, '')}`);
	if (!site) error(400, 'No site given');
	const colour = (url.searchParams.get('colour') ?? 'ffffff').replace(/[^0-9a-f]/gi, '').slice(0, 6) || 'ffffff';
	const icon = await iconFor(site, colour, url.searchParams.get('dark') === '1');
	// None: asked again at most once an hour, so a letter bookmark costs no request on every new tab.
	if (!icon) return new Response('No icon', { status: 404, headers: { 'cache-control': 'public, max-age=3600' } });
	return new Response(new Uint8Array(icon.data), {
		headers: { ...INERT, 'content-type': icon.type, 'cache-control': 'public, max-age=86400', 'x-gro-icon': icon.source }
	});
}
