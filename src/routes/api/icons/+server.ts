import { json } from '@sveltejs/kit';
import { search, SETS, type IconSet } from '#lib/server/iconsets.js';

// Search the icon sets for a bookmark's icon. GET /api/icons?q=home&set=all
export function GET({ url }) {
	const set = url.searchParams.get('set');
	const results = search(url.searchParams.get('q') ?? '', SETS.includes(set as IconSet) ? (set as IconSet) : 'all');
	return json(results);
}
