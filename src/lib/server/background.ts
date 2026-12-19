// The picture behind the dashboard (owner's call, 2026-10-01). Kept in the same SQLite file as everything else
// (so a backup covers it), not inside the dashboard: a photo would make every save heavy. One per dashboard.
import { db } from '#lib/server/db.js';

db.exec(`CREATE TABLE IF NOT EXISTS pictures (
	key TEXT PRIMARY KEY,
	type TEXT NOT NULL,
	data BLOB NOT NULL,
	set_at TEXT NOT NULL
)`);

export const MAX_PICTURE = 10 * 1024 * 1024;

// One per dashboard (owner, 2026-10-12: each dashboard its own look): Home's is "background", another's
// "background:<id>".
const key = (dashboard = 'home') => (dashboard === 'home' ? 'background' : `background:${dashboard}`);

export const getBackground = (dashboard?: string) => db.prepare('SELECT type, data FROM pictures WHERE key = ?').get(key(dashboard)) as { type: string; data: Buffer } | undefined;

/** Keep `data` as the background; returns when it was set, which the dashboard keeps so browsers fetch it fresh. */
export function setBackground(type: string, data: Buffer, dashboard?: string): string {
	const at = new Date().toISOString();
	db.prepare('INSERT OR REPLACE INTO pictures (key, type, data, set_at) VALUES (?, ?, ?, ?)').run(key(dashboard), type, data, at);
	return at;
}

export const clearBackground = (dashboard?: string) => db.prepare('DELETE FROM pictures WHERE key = ?').run(key(dashboard));
