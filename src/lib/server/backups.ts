// Backups, gro's side (owner, 2026-11-02; rules in src/lib/modules/backups.ts): backup jobs check in here when they
// finish, OK or failed. The last 50 check-ins of each job are kept. A check-in needs gro's own check-in key (made
// once, kept here), so nothing else on the network (or a web page) can say a backup went well. Check-ins are cleared
// by the test reset; the key stays.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { db } from '#lib/server/db.js';
import type { Checkin, JobLog } from '#lib/modules/backups.js';

db.exec(`CREATE TABLE IF NOT EXISTS backup_checkins (job TEXT NOT NULL, at INTEGER NOT NULL, ok INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '')`);
db.exec(`CREATE TABLE IF NOT EXISTS backup_key (id INTEGER PRIMARY KEY CHECK (id = 1), key TEXT NOT NULL)`);

const KEEP = 50;

/** gro's check-in key, made the first time it is asked for. */
export function checkinKey(): string {
	const row = db.prepare('SELECT key FROM backup_key WHERE id = 1').get() as { key: string } | undefined;
	if (row) return row.key;
	const key = randomBytes(15).toString('base64url');
	db.prepare('INSERT INTO backup_key (id, key) VALUES (1, ?)').run(key);
	return key;
}
export function keyMatches(given: string): boolean {
	const [a, b] = [Buffer.from(given), Buffer.from(checkinKey())];
	return a.length === b.length && timingSafeEqual(a, b);
}

/** A check-in kept; only that job's last 50 stay. */
export function checkIn(job: string, ok: boolean, note: string, at = Date.now()) {
	db.prepare('INSERT INTO backup_checkins (job, at, ok, note) VALUES (?, ?, ?, ?)').run(job, at, ok ? 1 : 0, note.slice(0, 200));
	db.prepare('DELETE FROM backup_checkins WHERE job = ? AND rowid NOT IN (SELECT rowid FROM backup_checkins WHERE job = ? ORDER BY at DESC, rowid DESC LIMIT ?)').run(job, job, KEEP);
}

/** Every job's check-ins, newest first. */
export function jobLogs(): JobLog[] {
	const rows = db.prepare('SELECT job, at, ok, note FROM backup_checkins ORDER BY at DESC, rowid DESC').all() as { job: string; at: number; ok: number; note: string }[];
	const by = new Map<string, Checkin[]>();
	for (const r of rows) by.set(r.job, [...(by.get(r.job) ?? []), { at: r.at, ok: !!r.ok, note: r.note }]);
	return [...by].map(([job, checkins]) => ({ job, checkins }));
}

/** A job's check-ins gone (the tile's Forget). */
export const forgetJob = (job: string) => db.prepare('DELETE FROM backup_checkins WHERE job = ?').run(job);
/** Only for the browser tests. */
export const clearCheckins = () => db.prepare('DELETE FROM backup_checkins').run();
