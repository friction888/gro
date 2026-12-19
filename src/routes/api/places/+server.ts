import { json } from '@sveltejs/kit';
import { firstBoard, places } from '#lib/board.js';
import { listDashboards, loadDashboard } from '#lib/server/dashboards.js';

// Where a bookmark can be saved, for the browser extension's menu: every dashboard and its folders, Home first.
// Another dashboard than Home starts its path with "@<id>", so the extension needs no change to save there.
// Last, when there is a board on any dashboard, board's Landing board (owner, 2026-10-23): path ["#board"], which an
// extension from before knows nothing about but shows and sends all the same.
// GET /api/places  →  [{ path: [], title: "Home", depth: 0 }, { path: ["<folder id>"], title: "Work", depth: 1 },
//                      { path: ["@work"], title: "Work", depth: 0 }, …, { path: ["#board"], title: "board · Landing", depth: 0 }]
export function GET() {
	const dashes = listDashboards().map((d) => ({ d, board: loadDashboard(d.id) }));
	const list = dashes.flatMap(({ d, board }) => places(board).map((p) => ({ ...p, path: d.id === 'home' ? p.path : [`@${d.id}`, ...p.path], title: p.depth === 0 ? d.name : p.title })));
	if (dashes.some(({ board }) => firstBoard(board))) list.push({ path: ['#bord'], title: 'board · Landing', depth: 0 });
	return json(list);
}
