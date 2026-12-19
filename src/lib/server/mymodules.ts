// Your own modules, gro's side (owner, 2026-10-27; rules in src/lib/modules/own.ts): kept here apart from the
// dashboards, so every copy on every dashboard runs the one code. In the backup file; cleared by the test reset.
import { db } from '#lib/server/db.js';
import { OwnModule } from '#lib/modules/own.js';

db.exec(`CREATE TABLE IF NOT EXISTS mymodules (id TEXT PRIMARY KEY, data TEXT NOT NULL)`);

/** Every own module, oldest first. */
export function listOwn(): OwnModule[] {
	return (db.prepare('SELECT data FROM mymodules').all() as { data: string }[])
		.flatMap((r) => {
			const p = OwnModule.safeParse(JSON.parse(r.data));
			return p.success ? [p.data] : [];
		})
		.sort((a, b) => a.created - b.created);
}

/** Keep one (new or changed), checked. */
export function saveOwn(input: unknown): OwnModule {
	const m = OwnModule.parse(input);
	db.prepare('INSERT INTO mymodules (id, data) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data').run(m.id, JSON.stringify(m));
	return m;
}

export const deleteOwn = (id: string) => db.prepare('DELETE FROM mymodules WHERE id = ?').run(id);

/** For the backup file, and putting them back (ones already here with the same id are replaced). */
export const ownForBackup = () => listOwn();
export const restoreOwn = (list: unknown[]) => list.forEach((m) => OwnModule.safeParse(m).success && saveOwn(m));

/** Only for the browser tests. */
export const clearOwn = () => db.prepare('DELETE FROM mymodules').run();
