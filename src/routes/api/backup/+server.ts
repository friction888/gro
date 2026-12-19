import { error, json } from '@sveltejs/kit';
import { ZodError } from 'zod';
import { exportAll, importAll } from '#lib/server/backup.js';

// Export (GET: one file to download) and import (POST: such a file back), Settings → Snapshots.
export function GET() {
	const day = new Date().toISOString().slice(0, 10);
	return new Response(JSON.stringify(exportAll()), {
		headers: { 'content-type': 'application/json', 'content-disposition': `attachment; filename="gro-${day}.json"` }
	});
}

// `?own=1`: the owner said the file is their own, so its code runs as theirs; otherwise it runs sealed off.
export async function POST({ request, url }) {
	try {
		return json(importAll(await request.json(), url.searchParams.get('own') === '1'));
	} catch (e) {
		if (e instanceof ZodError || e instanceof SyntaxError) error(400, 'That file is not a gro export.');
		if (e instanceof Error && e.message === 'Background picture too big') error(413, 'Its background picture is too big.');
		throw e;
	}
}
