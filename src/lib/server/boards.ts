// board's boards (owner, 2026-10-23: one board, many doors): every board tile on every dashboard opens these same boards,
// kept here apart from the dashboards, so Notes dropped on board, Save to board and the browser extension write here
// and never against a page saving its dashboard. The first time, the boards the board tiles kept are made one
// (`mergeBoards`). In the backup file; its pictures are in the picture store (images.ts).
import { db } from '#lib/server/db.js';
import { listDashboards, loadDashboard } from '#lib/server/dashboards.js';
import { boardValues } from '#lib/board.js';
import { LANDING, land, mergeBoards, readBoards, readPieces, withLanding, type Piece } from '#lib/modules/pinboard.js';

// The table keeps board's old name, bord, so databases made before the rename (2026-11-25) still work.
db.exec(`CREATE TABLE IF NOT EXISTS bord (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
const get = (key: string) => (db.prepare('SELECT value FROM bord WHERE key = ?').get(key) as { value: string } | undefined)?.value;
const put = (key: string, value: string) => db.prepare('INSERT INTO bord (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);

// Which board is open, for each dashboard (owner, 2026-10-23: Work opens on its own tab), kept by the board's name.
const atKey = (dash: string) => `at:${dash}`;
const okDash = (dash: unknown) => (typeof dash === 'string' && /^[a-z0-9-]{1,60}$/.test(dash) ? dash : '');

/** The boards (as `boards` in a board tile's values once was) and which is open on dashboard `dash`. */
export function loadBoards(dash?: unknown): { boards: string; at: string } {
	let boards = get('boards');
	if (boards === undefined) {
		const tiles = listDashboards().flatMap((d) => boardValues(loadDashboard(d.id)));
		boards = JSON.stringify(mergeBoards(tiles.map((v) => readBoards(v))));
		put('boards', boards);
	}
	// That dashboard's board, by name; not chosen yet (or gone): Landing when something waits there, else the next.
	const sheets = readBoards({ boards });
	const d = okDash(dash);
	const named = d ? sheets.findIndex((s) => s.name === get(atKey(d))) : -1;
	return { boards, at: String(named >= 0 ? named : sheets[0]?.pieces.length ? 0 : 1) };
}

/** Keep the boards (checked, Landing first) and which is open on dashboard `dash`. */
export function saveBoards(change: { boards?: unknown; at?: unknown; dash?: unknown }) {
	if (change.boards !== undefined) put('boards', JSON.stringify(withLanding(readBoards({ boards: String(change.boards) }))));
	const d = okDash(change.dash);
	const name = change.at !== undefined && readBoards({ boards: loadBoards().boards })[Math.max(0, Math.round(Number(change.at)) || 0)]?.name;
	if (d && name) put(atKey(d), name);
}

/** Pieces put on the Landing board, which board opens on next on dashboard `dash` (where they were sent from). */
export function landOnBoard(pieces: unknown, dash?: unknown) {
	const add = readPieces(JSON.stringify(Array.isArray(pieces) ? pieces.map((p) => ({ x: 0, y: 0, ...p })) : [])).map(({ x: _x, y: _y, ...p }) => p as Omit<Piece, 'x' | 'y'>);
	if (!add.length) return 0;
	put('boards', land({ boards: loadBoards().boards }, add));
	if (okDash(dash)) put(atKey(okDash(dash)), LANDING);
	return add.length;
}

/** Everything in it, for the backup file; and putting it back. */
export const boardsForBackup = () => loadBoards().boards;
export const restoreBoards = (boards: string) => put('boards', JSON.stringify(withLanding(readBoards({ boards }))));

/** Only for the browser tests: forget it (made again from the board tiles when next asked). */
export const clearBoards = () => db.prepare('DELETE FROM bord').run();
