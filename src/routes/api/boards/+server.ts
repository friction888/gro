import { json } from '@sveltejs/kit';
import { landOnBoard, loadBoards, saveBoards } from '#lib/server/boards.js';

// board's boards, one for every board tile (src/lib/server/boards.ts).
// GET /api/board?d=<dashboard> → { boards, at } (`at`: the board open on that dashboard); PUT { boards?, at?, dash? }
// keeps them; POST { pieces, dash? } puts pieces on the Landing board (which that dashboard opens on next).
export const GET = ({ url }) => json(loadBoards(url.searchParams.get('d')));

export async function PUT({ request }) {
	saveBoards(((await request.json().catch(() => null)) ?? {}) as { boards?: unknown; at?: unknown; dash?: unknown });
	return new Response(null, { status: 204 });
}

export async function POST({ request }) {
	const body = (await request.json().catch(() => null)) as { pieces?: unknown; dash?: unknown } | null;
	return json({ landed: landOnBoard(body?.pieces, body?.dash) });
}
