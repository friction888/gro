import { error, json } from '@sveltejs/kit';
import { addFile, addText, listDrops, phoneAddresses } from '#lib/server/drops.js';

// LAN drop. GET → the drops, newest first, and this machine's addresses a phone can open. POST with JSON
// { text, keep, source } sends text; POST with the file itself as the body (?name=&type=&keep=&source=) sends a
// file (up to 200 MB). `keep`: hours; `source`: desktop or phone.
export function GET({ url }) {
	return json({ drops: listDrops(), phone: phoneAddresses(url.port, url.protocol) });
}

export async function POST({ request, url }) {
	const source = url.searchParams.get('source') === 'phone' ? 'phone' : 'desktop';
	try {
		if (request.headers.get('content-type')?.startsWith('application/json')) {
			const body = await request.json().catch(() => null);
			return json(addText(String(body?.text ?? ''), body?.source === 'phone' ? 'phone' : 'desktop', Number(body?.keep)));
		}
		if (!request.body) error(400, 'Nothing to send.');
		if (Number(request.headers.get('content-length') ?? 0) > 200 * 1024 * 1024) error(413, 'That file is bigger than 200 MB.');
		return json(await addFile(request.body, url.searchParams.get('name') ?? '', url.searchParams.get('type') ?? '', source, Number(url.searchParams.get('keep'))));
	} catch (e) {
		if (e && typeof e === 'object' && 'status' in e) throw e;
		error(400, e instanceof Error ? e.message : 'It could not be sent.');
	}
}
