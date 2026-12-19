// Pictures kept apart from the dashboard (owner, 2026-10-06: "is there a way that doesn't make the whole gro
// heavier?"): a Board's pictures, a Picture module's photo, a bookmark's or folder's own picture or icon. They live
// in the SQLite file in their own table; the dashboard holds only their address (/api/images/<id>), so saving stays
// small. A picture's id comes from its bytes, so the same picture is kept once however often it is sent. Pictures
// go into the export file; one that neither the dashboard nor any snapshot mentions is cleared out at start.
import { createHash } from 'node:crypto';
import { db } from '#lib/server/db.js';
import { slim } from '#lib/modules/simple.js';

db.exec(`CREATE TABLE IF NOT EXISTS images (
	id TEXT PRIMARY KEY,
	type TEXT NOT NULL,
	data BLOB NOT NULL,
	created_at TEXT NOT NULL
)`);

export const MAX_IMAGE = 5 * 1024 * 1024;
export type Image = { id: string; type: string; data: Buffer };

export function putImage(type: string, data: Buffer): string {
	const id = createHash('sha256').update(type).update(data).digest('hex').slice(0, 32);
	db.prepare('INSERT OR IGNORE INTO images (id, type, data, created_at) VALUES (?, ?, ?, ?)').run(id, type, data, new Date().toISOString());
	return id;
}

/** Pictures written into something as data: addresses (data:image/…;base64,…), at least `min` characters long,
 * moved into the store and replaced by their address; anywhere in it, also inside a module's code. Small ones (a
 * tiny icon) stay where they are. Returns the thing with the pictures taken out. */
export function liftPictures<T>(value: T, min = 1024): T {
	const text = JSON.stringify(value);
	const out = text.replace(/data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)/gi, (all, type: string, b64: string) =>
		all.length < min ? all : `/api/images/${putImage(type.toLowerCase(), Buffer.from(b64, 'base64'))}`
	);
	return out === text ? value : JSON.parse(out);
}
export const getImage = (id: string) => db.prepare('SELECT type, data FROM images WHERE id = ?').get(id) as Omit<Image, 'id'> | undefined;
export const allImages = () => db.prepare('SELECT id, type, data FROM images').all() as Image[];
/** Put pictures from an export back; ones already here stay as they are. */
export function restoreImages(list: Image[]) {
	const put = db.prepare('INSERT OR IGNORE INTO images (id, type, data, created_at) VALUES (?, ?, ?, ?)');
	for (const i of list) put.run(i.id, i.type, i.data, new Date().toISOString());
}

/** Pictures already stored inside the dashboard and snapshots (from before the store) moved out, and what equals gro's
 * defaults left out (`slim`), at start.
 * Returns how many rows changed. */
export function liftStored(): number {
	let n = 0;
	for (const table of ['dashboards', 'snapshots']) {
		const update = db.prepare(`UPDATE ${table} SET data = ? WHERE id = ?`);
		for (const row of db.prepare(`SELECT id, data FROM ${table}`).all() as { id: string; data: string }[]) {
			const lifted = JSON.stringify(slim(liftPictures(JSON.parse(row.data))));
			if (lifted !== row.data) (update.run(lifted, row.id), n++);
		}
	}
	return n;
}

/** Clear out pictures nothing mentions: not the dashboard, not any snapshot. Returns how many went. */
export function sweepImages(): number {
	const ids = (db.prepare('SELECT id FROM images').all() as { id: string }[]).map((r) => r.id);
	if (!ids.length) return 0;
	db.exec(`CREATE TABLE IF NOT EXISTS bord (key TEXT PRIMARY KEY, value TEXT NOT NULL)`); // board's boards (server/boards.ts)
	const texts = [...(db.prepare('SELECT data FROM dashboards').all() as { data: string }[]), ...(db.prepare('SELECT data FROM snapshots').all() as { data: string }[]), ...(db.prepare('SELECT value AS data FROM bord').all() as { data: string }[])].map((r) => r.data);
	const gone = ids.filter((id) => !texts.some((t) => t.includes(id)));
	const del = db.prepare('DELETE FROM images WHERE id = ?');
	for (const id of gone) del.run(id);
	return gone.length;
}
