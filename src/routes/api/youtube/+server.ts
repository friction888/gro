// YouTube through gro (src/lib/server/youtube.ts): `?find=` a channel by name, @handle or link; `?video=` a
// thumbnail; `?avatar=` a channel's picture (never the internet in browser tests); `?channels` the owner's
// remembered channels (PUT to keep them); `?lengths=<ids>` the videos' lengths known so far (the rest looked up slowly).
import { error, json } from '@sveltejs/kit';
import { isVideoId } from '#lib/modules/youtube.js';
import { findChannels, lengths, picture, saveChannels, savedChannels } from '#lib/server/youtube.js';

export async function GET({ url }) {
	const q = url.searchParams;
	if (q.has('channels')) return json(savedChannels());
	if (process.env.GRO_TEST === '1') error(404);
	if (q.has('lengths')) return json(lengths((q.get('lengths') ?? '').split(',')));
	if (q.has('find')) {
		try {
			return json(await findChannels(q.get('find') ?? ''));
		} catch {
			error(502, 'YouTube could not be reached.');
		}
	}
	const video = q.get('video');
	const got = await picture(isVideoId(video) ? `https://i.ytimg.com/vi/${video}/mqdefault.jpg` : (q.get('avatar') ?? ''));
	if (!got) error(404);
	return new Response(new Uint8Array(got.body), { headers: { 'content-type': got.type, 'cache-control': 'public, max-age=604800' } });
}

export async function PUT({ request }) {
	saveChannels(await request.json().catch(() => []));
	return json({ ok: true });
}
