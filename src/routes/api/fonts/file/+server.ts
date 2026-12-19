// A Google font file, through gro and kept (src/lib/server/fonts.ts). Never the internet in browser tests.
import { error } from '@sveltejs/kit';
import { fontFile } from '#lib/server/fonts.js';

export async function GET({ url }) {
	if (process.env.GRO_TEST === '1') error(404);
	const f = await fontFile(url.searchParams.get('u') ?? '');
	if (!f) error(404, 'No such font file');
	return new Response(new Uint8Array(f.data), { headers: { 'content-type': f.type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
}
