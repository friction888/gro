import { error } from '@sveltejs/kit';
import { INERT } from '#lib/server/inert.js';
import { icon, SETS, WEIGHTS, type IconSet, type Weight } from '#lib/server/iconsets.js';

// One icon's picture. GET /api/icons/phosphor/house?weight=bold
export async function GET({ params, url }) {
	const weight = url.searchParams.get('weight') ?? 'regular';
	if (!SETS.includes(params.set as IconSet) || !WEIGHTS.includes(weight as Weight)) error(404, 'No such icon');
	const found = await icon(params.set as IconSet, params.name, weight as Weight);
	if (!found) error(404, 'No such icon');
	return new Response(new Uint8Array(found.body), { headers: { ...INERT, 'content-type': found.type, 'cache-control': 'public, max-age=86400' } });
}
