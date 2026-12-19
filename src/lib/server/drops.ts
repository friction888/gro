// LAN drop (owner's calls, 2026-10-12): text or a file passed between the desktop and a phone (or anyone at home)
// through gro, both ways. Each drop is kept a day by default (the tile's Edit sets the hours), then swept. Files
// up to 200 MB live as plain files in data/drops/ (next to the database, so they are on the Docker volume), the
// rest in the database. Not in the backup file: drops are for passing things over, not keeping them.
import { createWriteStream, mkdirSync, rmSync, statSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { db } from '#lib/server/db.js';

export const MAX_FILE = 200 * 1024 * 1024;
export const MAX_TEXT = 100_000;
/** All files together (security review, 2026-11-22): one device cannot fill the server's disk. */
export const MAX_ALL = 2 * 1024 * 1024 * 1024;
const DB = process.env.DATABASE_PATH ?? 'data/gro.db';
// gro.db's drops in data/drops; another database (the browser tests', the preview's) keeps its own folder.
export const DIR = DB === ':memory:' ? join(tmpdir(), `gro-drops-${process.pid}`) : join(dirname(DB), basename(DB) === 'gro.db' ? 'drops' : `drops-${basename(DB, '.db')}`);
mkdirSync(DIR, { recursive: true });

db.exec(`CREATE TABLE IF NOT EXISTS drops (
	id TEXT PRIMARY KEY,
	kind TEXT NOT NULL,
	name TEXT NOT NULL,
	type TEXT NOT NULL DEFAULT '',
	size INTEGER NOT NULL DEFAULT 0,
	text TEXT,
	source TEXT NOT NULL,
	created INTEGER NOT NULL,
	expires INTEGER NOT NULL
)`);

/** `source`: where it was dropped from, the desktop's tile or the phone page. */
export type Drop = { id: string; kind: 'text' | 'file'; name: string; type: string; size: number; text: string | null; source: 'desktop' | 'phone'; created: number; expires: number };

/** A file name made safe to keep and to send back (no folders, no control characters), never empty. */
export const safeName = (s: unknown) => String(s ?? '').replace(/[/\\\0-\x1f"]/g, '_').replace(/^\.+/, '').slice(0, 200).trim() || 'file';
/** Hours a drop is kept: 1 to 168 (a week), a day when not given. */
export const keepHours = (h: unknown) => {
	const n = Number(h);
	return n > 0 ? Math.min(168, Math.max(1, Math.round(n))) : 24;
};

/** Drop the ones whose time is up (their files too). */
export function sweep(now = Date.now()) {
	for (const d of db.prepare('SELECT id, kind FROM drops WHERE expires <= ?').all(now) as { id: string; kind: string }[]) removeDrop(d.id);
}

export function listDrops(now = Date.now()): Drop[] {
	sweep(now);
	return db.prepare('SELECT * FROM drops ORDER BY created DESC').all() as Drop[];
}
export const getDrop = (id: string) => db.prepare('SELECT * FROM drops WHERE id = ?').get(id) as Drop | undefined;
/** A drop's file: its id is always a UUID, so a made-up one (`../gro.db`) never names another file (security review, 2026-11-22). */
export function filePath(id: string) {
	if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) throw new Error('No such drop.');
	return join(DIR, id);
}

export function removeDrop(id: string) {
	db.prepare('DELETE FROM drops WHERE id = ?').run(id);
	try {
		rmSync(filePath(id), { force: true });
	} catch {
		// not a drop's id: nothing on disk to remove
	}
}

export function addText(text: string, source: Drop['source'], hours: number, now = Date.now()): Drop {
	const t = text.slice(0, MAX_TEXT);
	if (!t.trim()) throw new Error('Nothing to send.');
	const d: Drop = { id: crypto.randomUUID(), kind: 'text', name: t.trim().split('\n')[0]!.slice(0, 80), type: 'text/plain', size: t.length, text: t, source, created: now, expires: now + keepHours(hours) * 3_600_000 };
	db.prepare('INSERT INTO drops VALUES (@id, @kind, @name, @type, @size, @text, @source, @created, @expires)').run(d);
	return d;
}

/** A file streamed straight to disk, stopped (and nothing kept) past MAX_FILE. */
export async function addFile(body: ReadableStream<Uint8Array>, name: string, type: string, source: Drop['source'], hours: number, now = Date.now()): Promise<Drop> {
	sweep(now);
	const kept = (db.prepare(`SELECT COALESCE(SUM(size), 0) AS n FROM drops WHERE kind = 'file'`).get() as { n: number }).n;
	if (kept >= MAX_ALL) throw new Error('LAN drop is full (2 GB): delete some drops first.');
	const id = crypto.randomUUID();
	let size = 0;
	const counted = Readable.fromWeb(body as import('node:stream/web').ReadableStream).on('data', (chunk: Buffer) => {
		size += chunk.length;
		if (size > MAX_FILE) counted.destroy(new Error('That file is bigger than 200 MB.'));
		else if (kept + size > MAX_ALL) counted.destroy(new Error('LAN drop is full (2 GB): delete some drops first.'));
	});
	try {
		await pipeline(counted, createWriteStream(filePath(id)));
	} catch (e) {
		rmSync(filePath(id), { force: true });
		throw e instanceof Error && /200 MB|2 GB/.test(e.message) ? e : new Error('The file did not arrive whole.');
	}
	if (!statSync(filePath(id)).size) {
		rmSync(filePath(id), { force: true });
		throw new Error('That file is empty.');
	}
	const d: Drop = { id, kind: 'file', name: safeName(name), type: /^[\w.+-]+\/[\w.+-]+$/.test(type) ? type : 'application/octet-stream', size, text: null, source, created: now, expires: now + keepHours(hours) * 3_600_000 };
	db.prepare('INSERT INTO drops VALUES (@id, @kind, @name, @type, @size, @text, @source, @created, @expires)').run(d);
	return d;
}

/** This machine's addresses a phone can reach (home network first, then Tailscale), with gro's port. */
export function phoneAddresses(port: string, proto = 'http:'): string[] {
	const ips = Object.values(networkInterfaces())
		.flat()
		.filter((a): a is NonNullable<typeof a> => !!a && a.family === 'IPv4' && !a.internal)
		.map((a) => a.address)
		.filter((ip) => !/^172\.(1[6-9]|2\d|3[01])\./.test(ip)); // Docker's own networks
	const rank = (ip: string) => (/^192\.168\.|^10\./.test(ip) ? 0 : ip.startsWith('100.') ? 1 : 2);
	return ips.sort((a, b) => rank(a) - rank(b)).map((ip) => `${proto}//${ip}${port ? `:${port}` : ''}`);
}
