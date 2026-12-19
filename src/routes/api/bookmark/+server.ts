import { error, json } from '@sveltejs/kit';
import { addAt } from '#lib/board.js';
import { landOnBoard } from '#lib/server/boards.js';
import { linkPiece } from '#lib/modules/pinboard.js';
import { preset, safeUrl } from '#lib/modules/simple.js';
import { DEFAULT_MODULE_LOOK } from '#lib/schema.js';
import { dashboardExists, loadDashboard, saveDashboard } from '#lib/server/dashboards.js';

// The browser extension saves the page you are on: a bookmark in the first free spot of the dashboard or a
// folder. A web page cannot call this from another site (a JSON request from elsewhere is refused by the
// browser unless gro allows it, and it does not); the extension can, because it is given gro's address.
// POST /api/bookmark  { url, title, path }; a path starting "@<id>" is in that dashboard (else Home); the path
// ["#board"] is board's Landing board (owner, 2026-10-23): a link card there (one board for every board tile).
export async function POST({ request }) {
	const body = (await request.json().catch(() => null)) as { url?: unknown; title?: unknown; path?: unknown } | null;
	const url = safeUrl(String(body?.url ?? ''));
	if (!url) error(400, 'Only web pages can be saved.');
	const whole = Array.isArray(body?.path) ? body.path.map(String) : [];
	if (whole[0] === '#bord') { // board's old name, kept: browser extensions already installed send it
		const title = String(body?.title ?? '').trim().slice(0, 200);
		landOnBoard([linkPiece(crypto.randomUUID(), url, title)]);
		return json({ saved: title || url });
	}
	const id = whole[0]?.startsWith('@') ? whole[0].slice(1) : 'home';
	const path = id === 'home' ? whole : whole.slice(1);
	if (!dashboardExists(id)) error(404, 'That dashboard is gone. Pick another one.');
	const title = String(body?.title ?? '').trim().slice(0, 80);
	const dash = loadDashboard(id);
	const m = { id: crypto.randomUUID(), type: 'module', look: DEFAULT_MODULE_LOOK, config: preset('bookmark', { url, title }, title) };
	let next;
	try {
		next = addAt(dash, path, m);
	} catch {
		error(404, 'That folder is gone. Pick another one.');
	}
	saveDashboard({ ...dash, ...next });
	return json({ saved: title || url });
}
