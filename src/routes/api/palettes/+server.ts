// Built-in palettes deleted from Settings (src/lib/server/themes.ts): GET the names; POST {name, hidden} deletes or
// brings one back; DELETE brings them all back.
import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { hiddenPalettes, hidePalette, showAllPalettes } from '#lib/server/themes.js';

export const GET = () => json(hiddenPalettes());

export async function POST({ request }) {
	const body = z.object({ name: z.string().min(1).max(60), hidden: z.boolean() }).safeParse(await request.json().catch(() => null));
	if (!body.success) error(400, 'Which palette?');
	hidePalette(body.data.name, body.data.hidden);
	return json(hiddenPalettes());
}

export function DELETE() {
	showAllPalettes();
	return json([]);
}
