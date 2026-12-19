import { json } from '@sveltejs/kit';
import { isUp } from '#lib/server/fetcher.js';

// Does a bookmark's site answer? For its status dot (Settings → Tiles). Same rules as all outside fetches.
// GET /api/status?url=https://example.com  →  { "up": true | false | null }   (null: not checked, see refuse())
export async function GET({ url }) {
	// The browser tests never reach the internet (they stub this route).
	if (process.env.GRO_TEST === '1') return json({ up: null });
	return json({ up: await isUp(url.searchParams.get('url') ?? '') });
}
