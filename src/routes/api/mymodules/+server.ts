import { error, json } from '@sveltejs/kit';
import { fromFile } from '#lib/modules/own.js';
import { deleteOwn, listOwn, saveOwn } from '#lib/server/mymodules.js';

// Your own modules (src/lib/server/mymodules.ts). GET the list; POST { module } keeps one (new or changed); POST
// { file } imports a `.gro-module` file's text (it runs sealed off); DELETE ?id= takes one away.
export const GET = () => json(listOwn());

export async function POST({ request }) {
	const body = (await request.json().catch(() => null)) as { module?: unknown; file?: unknown } | null;
	try {
		if (typeof body?.file === 'string') {
			const read = fromFile(body.file);
			return json(saveOwn({ ...read, id: `m-${crypto.randomUUID().slice(0, 8)}`, imported: true, created: Date.now() }));
		}
		return json(saveOwn(body?.module));
	} catch (e) {
		error(400, e instanceof Error && e.message.includes('gro module') ? e.message : 'That module is not right.');
	}
}

export function DELETE({ url }) {
	deleteOwn(url.searchParams.get('id') ?? '');
	return new Response(null, { status: 204 });
}
