import { error, json } from '@sveltejs/kit';
import { ZodError } from 'zod';
import { createSnapshot, listSnapshots } from '#lib/server/snapshots.js';

// GET ?d=<dashboard id>: that dashboard's snapshots ("home" when not given).
export const GET = ({ url }) => json(listSnapshots(url.searchParams.get('d') || 'home'));

/** Body: { name, dashboard }. The page sends its current dashboard, so unsaved changes are included. */
export async function POST({ request }) {
	try {
		const { name, dashboard } = await request.json();
		return json(createSnapshot(dashboard, String(name ?? '')), { status: 201 });
	} catch (e) {
		if (e instanceof ZodError || e instanceof SyntaxError) error(400, 'Not a valid dashboard');
		throw e;
	}
}
