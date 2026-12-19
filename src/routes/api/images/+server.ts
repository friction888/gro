import { error, json } from '@sveltejs/kit';
import { MAX_IMAGE, putImage } from '#lib/server/images.js';

// Keep a picture (a Board's, a Picture module's photo, a bookmark's own icon), sent as its bytes; answers its
// address. The same picture twice gets the same address. POST /api/images
// Another website cannot send one: a picture's type is not a type a page may send elsewhere without asking.
export async function POST({ request }) {
	const type = request.headers.get('content-type') ?? '';
	// And Lottie files (motion, owner 2026-11-02), JSON: another site cannot send that type without asking either.
	if (!type.startsWith('image/') && type !== 'application/json') error(415, 'Only pictures.');
	const data = Buffer.from(await request.arrayBuffer());
	if (!data.length || data.length > MAX_IMAGE) error(413, 'That picture is too big.');
	return json({ url: `/api/images/${putImage(type, data)}` });
}
