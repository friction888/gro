import { error } from '@sveltejs/kit';
import { deleteSnapshot, renameSnapshot } from '#lib/server/snapshots.js';

/** Body: { name }. */
export async function PATCH({ params, request }) {
	const { name } = await request.json().catch(() => ({}));
	if (typeof name !== 'string') error(400, 'A name is needed');
	if (!renameSnapshot(params.id, name)) error(404, 'No such snapshot');
	return new Response(null, { status: 204 });
}

export function DELETE({ params }) {
	if (!deleteSnapshot(params.id)) error(404, 'No such snapshot');
	return new Response(null, { status: 204 });
}
