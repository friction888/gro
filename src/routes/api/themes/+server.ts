// Themes (src/lib/server/themes.ts): GET lists them; POST {name, look, dashboard} saves the look as a theme (with
// the dashboard's background picture, if it shows one).
import { error, json } from '@sveltejs/kit';
import { ZodError } from 'zod';
import { listThemes, saveTheme } from '#lib/server/themes.js';

export const GET = () => json(listThemes());

export async function POST({ request }) {
	try {
		return json(saveTheme(await request.json()));
	} catch (e) {
		error(400, e instanceof ZodError ? 'Give the theme a name.' : 'That theme could not be saved.');
	}
}
