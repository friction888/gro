// Snapshots: full copies of the dashboard at a point in time (SPEC section 4), one JSON document per row.
import { liftPictures } from '#lib/server/images.js';
import { slim } from '#lib/modules/simple.js';
import { db } from '#lib/server/db.js';
import { Dashboard, SCHEMA_VERSION, Snapshot } from '#lib/schema.js';
import { loadDashboard, saveDashboard } from '#lib/server/dashboards.js';
import { migrateSnapshot } from '#lib/migrate.js';

db.exec(`CREATE TABLE IF NOT EXISTS snapshots (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	created_at TEXT NOT NULL,
	data TEXT NOT NULL
)`);
// Automatic snapshots (owner's call, 2026-10-01) are marked, so only they are cleaned up.
if (!(db.prepare('PRAGMA table_info(snapshots)').all() as { name: string }[]).some((c) => c.name === 'auto'))
	db.exec('ALTER TABLE snapshots ADD COLUMN auto INTEGER NOT NULL DEFAULT 0');
// Several dashboards (owner, 2026-10-12): each snapshot belongs to one; older ones are Home's.
if (!(db.prepare('PRAGMA table_info(snapshots)').all() as { name: string }[]).some((c) => c.name === 'dashboard'))
	db.exec("ALTER TABLE snapshots ADD COLUMN dashboard TEXT NOT NULL DEFAULT 'home'");

export type SnapshotInfo = { id: string; name: string; createdAt: string };

/** Store a copy of `dashboard` (checked against the schema) under `name`. */
export function createSnapshot(dashboard: unknown, name: string, auto = false, at = new Date()): SnapshotInfo {
	const s = Snapshot.parse({
		id: crypto.randomUUID(),
		name: name.trim() || 'Snapshot',
		createdAt: at.toISOString(),
		schemaVersion: SCHEMA_VERSION,
		dashboard: liftPictures(Dashboard.parse(dashboard)) // pictures apart, as for the dashboard
	});
	s.dashboard = slim(s.dashboard); // only what differs from the defaults (after the schema, which fills them in)
	db.prepare('INSERT INTO snapshots (id, name, created_at, data, auto, dashboard) VALUES (?, ?, ?, ?, ?, ?)').run(s.id, s.name, s.createdAt, JSON.stringify(s), auto ? 1 : 0, s.dashboard.id);
	return { id: s.id, name: s.name, createdAt: s.createdAt };
}

/** How long between automatic snapshots, and how many of them are kept (the oldest go). */
export const AUTO_EVERY = { daily: 1, weekly: 7, monthly: 30 } as const; // days
export const AUTO_KEEP = 7;

/** Whether an automatic snapshot is due: `every` days since the last one (or there is none yet). */
export const autoDue = (every: keyof typeof AUTO_EVERY | 'off', last: string | undefined, now: Date) =>
	every !== 'off' && (!last || now.getTime() - new Date(last).getTime() >= AUTO_EVERY[every] * 24 * 60 * 60 * 1000);

/**
 * Snapshot the stored dashboard by itself when one is due (Settings → Snapshots: Off, Daily, Weekly, Monthly),
 * then keep only the newest AUTO_KEEP automatic ones. Called when the dashboard is opened or saved, so it needs
 * no timer: while gro is not used, nothing changes that needs keeping. Snapshots made by hand are never removed.
 */
export function autoSnapshot(id = 'home', now = new Date()) {
	if (!db.prepare('SELECT 1 FROM dashboards WHERE id = ?').get(id)) return; // nothing stored yet
	const d = loadDashboard(id);
	const last = (db.prepare('SELECT MAX(created_at) AS at FROM snapshots WHERE auto = 1 AND dashboard = ?').get(id) as { at: string | null }).at ?? undefined;
	if (!autoDue(d.settings.autoSnapshots, last, now)) return;
	createSnapshot(d, `Automatic, ${now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, true, now);
	db.prepare('DELETE FROM snapshots WHERE auto = 1 AND dashboard = ? AND id NOT IN (SELECT id FROM snapshots WHERE auto = 1 AND dashboard = ? ORDER BY created_at DESC, rowid DESC LIMIT ?)').run(id, id, AUTO_KEEP);
}

/** A dashboard's snapshots (every one without `dashboard`), newest first. */
export function listSnapshots(dashboard?: string): SnapshotInfo[] {
	const where = dashboard ? 'WHERE dashboard = ?' : '';
	return db.prepare(`SELECT id, name, created_at AS createdAt FROM snapshots ${where} ORDER BY created_at DESC, rowid DESC`).all(...(dashboard ? [dashboard] : [])) as SnapshotInfo[];
}
/** A deleted dashboard's snapshots go with it. */
export const deleteDashboardSnapshots = (dashboard: string) => void db.prepare('DELETE FROM snapshots WHERE dashboard = ?').run(dashboard);

/**
 * Make snapshot `id` the dashboard again. The current dashboard is snapshotted first ("Before restoring …"),
 * so a restore can always be undone. Returns the restored dashboard, or null if there is no such snapshot.
 */
export function restoreSnapshot(id: string): Dashboard | null {
	const row = db.prepare('SELECT data FROM snapshots WHERE id = ?').get(id) as { data: string } | undefined;
	if (!row) return null;
	const s = Snapshot.parse(migrateSnapshot(JSON.parse(row.data)));
	createSnapshot(loadDashboard(s.dashboard.id), `Before restoring “${s.name}”`);
	return saveDashboard(s.dashboard, true); // all of it, name, icon and colour too
}

/** Remove every snapshot. Used by the browser tests. */
export function clearSnapshots() {
	db.prepare('DELETE FROM snapshots').run();
}

/** Give snapshot `id` a new name. Returns false if there is no such snapshot. */
export function renameSnapshot(id: string, name: string): boolean {
	const row = db.prepare('SELECT data FROM snapshots WHERE id = ?').get(id) as { data: string } | undefined;
	if (!row) return false;
	const s = Snapshot.parse({ ...migrateSnapshot(JSON.parse(row.data)), name: name.trim() || 'Snapshot' });
	s.dashboard = slim(s.dashboard);
	db.prepare('UPDATE snapshots SET name = ?, data = ? WHERE id = ?').run(s.name, JSON.stringify(s), id);
	return true;
}

/** Remove snapshot `id` for good. Returns false if there is no such snapshot. */
export function deleteSnapshot(id: string): boolean {
	return db.prepare('DELETE FROM snapshots WHERE id = ?').run(id).changes > 0;
}
