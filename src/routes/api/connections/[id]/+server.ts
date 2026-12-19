import { error, json } from '@sveltejs/kit';
import { ZodError } from 'zod';
import { getConnection, removeConnection, saveConnection } from '#lib/server/connections.js';

// One connection: change it (a key left out stays as it was) or remove it.
export async function PUT({ params, request }) {
	if (!getConnection(params.id)) error(404, 'No such connection.');
	try {
		return json(saveConnection(await request.json(), params.id));
	} catch (e) {
		if (e instanceof ZodError) error(400, e.issues[0]?.message ?? 'That connection is not right.');
		error(400, e instanceof Error ? e.message : 'That connection is not right.'); // the address changed with no new key
	}
}

export function DELETE({ params }) {
	removeConnection(params.id);
	return new Response(null, { status: 204 });
}
