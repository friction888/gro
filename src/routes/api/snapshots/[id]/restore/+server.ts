import { error, json } from '@sveltejs/kit';
import { restoreSnapshot } from '#lib/server/snapshots.js';

export function POST({ params }) {
	const d = restoreSnapshot(params.id);
	if (!d) error(404, 'No such snapshot');
	return json(d);
}
