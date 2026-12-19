import { error, json } from '@sveltejs/kit';
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { INERT } from '#lib/server/inert.js';
import { filePath, getDrop, removeDrop } from '#lib/server/drops.js';

// One drop: GET sends the file (to save) or the text; DELETE removes it.
export function GET({ params }) {
	const d = getDrop(params.id);
	if (!d || d.expires <= Date.now()) error(404, 'That drop is gone.');
	if (d.kind === 'text') return new Response(d.text, { headers: { ...INERT, 'content-type': 'text/plain; charset=utf-8' } });
	// A file is a download (attachment): not sandboxed, as Chromium may refuse a download from a sandboxed answer; never sniffed.
	return new Response(Readable.toWeb(createReadStream(filePath(d.id))) as ReadableStream, {
		headers: { 'x-content-type-options': 'nosniff', 'content-type': d.type, 'content-length': String(d.size), 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(d.name)}` }
	});
}

export function DELETE({ params }) {
	removeDrop(params.id);
	return json({ ok: true });
}
