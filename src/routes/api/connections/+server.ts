import { error, json } from '@sveltejs/kit';
import { ZodError } from 'zod';
import { listConnections, saveConnection } from '#lib/server/connections.js';

// Connections (Settings → Connections): the list (never the keys), and adding one.
export const GET = () => json(listConnections());

export async function POST({ request }) {
	try {
		return json(saveConnection(await request.json()), { status: 201 });
	} catch (e) {
		if (e instanceof ZodError) error(400, e.issues[0]?.message ?? 'That connection is not right.');
		throw e;
	}
}
