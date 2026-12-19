// One theme: POST ?d=<dashboard> puts it on that dashboard (its picture kept there); DELETE removes it.
import { error, json } from '@sveltejs/kit';
import { deleteTheme, useTheme } from '#lib/server/themes.js';

export function POST({ params, url }) {
	const used = useTheme(params.id, url.searchParams.get('d') || 'home');
	if (!used) error(404, 'No such theme.');
	return json(used);
}

export function DELETE({ params }) {
	deleteTheme(params.id);
	return new Response(null, { status: 204 });
}
