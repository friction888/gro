import { error, json } from '@sveltejs/kit';
import { clearBackground, getBackground, MAX_PICTURE, setBackground } from '#lib/server/background.js';
import { fetchBytes } from '#lib/server/fetcher.js';

// The picture behind the dashboard (Settings → Look). GET serves it (the page asks with ?v=<when it was set>,
// so it can be kept for good); PUT takes a picture file (shrunk by the page first); POST {url} fetches one from
// the internet (same rules as every outside fetch, up to 10 MB); DELETE removes it. ?d=<dashboard id> on each:
// every dashboard has its own (Home's when not given).
export function GET({ url }) {
	const pic = getBackground(url.searchParams.get('d') || undefined);
	if (!pic) error(404, 'No background picture');
	return new Response(new Uint8Array(pic.data), { headers: { 'content-type': pic.type, 'cache-control': 'public, max-age=31536000, immutable' } });
}

export async function PUT({ request, url }) {
	const type = request.headers.get('content-type') ?? '';
	if (!type.startsWith('image/')) error(415, 'That is not a picture.');
	const data = Buffer.from(await request.arrayBuffer());
	if (!data.length || data.length > MAX_PICTURE) error(413, 'That picture is too big (10 MB at most).');
	return json({ set: setBackground(type, data, url.searchParams.get('d') || undefined) });
}

export async function POST({ request, url: page }) {
	// The browser tests never reach the internet.
	if (process.env.GRO_TEST === '1') error(404, 'No picture (test)');
	const { url } = (await request.json().catch(() => ({}))) as { url?: string };
	const got = await fetchBytes(String(url ?? ''), MAX_PICTURE);
	if (!got || got.status >= 400) error(404, 'That address gave no picture (or one over 10 MB).');
	if (!got.type.startsWith('image/')) error(415, 'That address is not a picture.');
	return json({ set: setBackground(got.type, got.body, page.searchParams.get('d') || undefined) });
}

export function DELETE({ url }) {
	clearBackground(url.searchParams.get('d') || undefined);
	return new Response(null, { status: 204 });
}
