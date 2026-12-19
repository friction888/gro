// A Google font's stylesheet, through gro (src/lib/server/fonts.ts). Never the internet in browser tests.
import { error } from '@sveltejs/kit';
import { fontCss } from '#lib/server/fonts.js';

export async function GET({ url }) {
	if (process.env.GRO_TEST === '1') error(404);
	const css = await fontCss(url.searchParams.get('family') ?? '');
	if (!css) error(404, 'No such font');
	return new Response(css, { headers: { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'public, max-age=604800' } });
}
