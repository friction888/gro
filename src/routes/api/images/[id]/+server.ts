import { error } from '@sveltejs/kit';
import { INERT } from '#lib/server/inert.js';
import { getImage } from '#lib/server/images.js';

// A Board picture by its id. It never changes, so browsers may keep it. GET /api/images/<id>
export function GET({ params }) {
	const img = getImage(params.id);
	if (!img) error(404, 'No such picture.');
	// A picture never runs anything, even an SVG opened on its own (sandboxed, no scripts, its type as given).
	return new Response(new Uint8Array(img.data), {
		headers: { 'content-type': img.type, 'cache-control': 'public, max-age=31536000, immutable', ...INERT }
	});
}
