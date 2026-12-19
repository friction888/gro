// Dashboards are stored whole, as one JSON document per row (SPEC section 4: no ORM).
// Everything is checked against the shared schema on the way in and on the way out.
import { liftPictures } from '#lib/server/images.js';
import { fill, slim } from '#lib/modules/simple.js';
import { db } from '#lib/server/db.js';
import { Dashboard } from '#lib/schema.js';
import { defaultDashboard, newDashboard } from '#lib/server/defaults.js';
import { getBackground, setBackground } from '#lib/server/background.js';
import { migrateDashboard } from '#lib/migrate.js';

db.exec(`CREATE TABLE IF NOT EXISTS dashboards (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	data TEXT NOT NULL,
	updated_at TEXT NOT NULL
)`);
// Several dashboards (owner, 2026-10-12): their order. "home" is the first and always there (served from the
// starting one until saved); the others are made from the Dashboards tile.
if (!(db.prepare('PRAGMA table_info(dashboards)').all() as { name: string }[]).some((c) => c.name === 'pos'))
	db.exec('ALTER TABLE dashboards ADD COLUMN pos INTEGER NOT NULL DEFAULT 0');
// A dashboard's name, icon and colour live in their own columns, apart from its tiles (owner, 2026-10-12: a tile
// jumped back to an old size after changing an icon). Changing them never rewrites the tiles, and a page saving
// its tiles never undoes them. Ones set before then are in the data: read from there until set again.
for (const col of ['icon', 'colour', 'show'])
	if (!(db.prepare('PRAGMA table_info(dashboards)').all() as { name: string }[]).some((c) => c.name === col)) db.exec(`ALTER TABLE dashboards ADD COLUMN ${col} TEXT`);

export type DashboardInfo = { id: string; name: string; icon?: string; colour?: Dashboard['colour']; show?: Dashboard['show'] };
type Row = { id: string; name: string; icon: string | null; colour: string | null; show?: string | null; data: string };
const info = (row: Row): DashboardInfo => {
	const old = row.icon === null || row.colour === null ? (JSON.parse(row.data) as Partial<Dashboard>) : {};
	const icon = row.icon ?? old.icon ?? '';
	const colour = (row.colour ?? old.colour ?? '') as Dashboard['colour'] | '';
	const show = row.show === 'icon' || row.show === 'text' ? row.show : undefined;
	return { id: row.id, name: row.name, ...(icon && { icon }), ...(colour && { colour }), ...(show && { show }) };
};
/** Every dashboard, in order: "home" first (whether stored or not), then the rest as they were made. */
export function listDashboards(): DashboardInfo[] {
	const rows = (db.prepare("SELECT id, name, icon, colour, show, data FROM dashboards WHERE id != 'home' ORDER BY pos, rowid").all() as Row[]).map(info);
	const home = db.prepare("SELECT id, name, icon, colour, show, data FROM dashboards WHERE id = 'home'").get() as Row | undefined;
	return [home ? info(home) : { id: 'home', name: 'Home' }, ...rows];
}
export const dashboardExists = (id: string) => id === 'home' || !!db.prepare('SELECT 1 FROM dashboards WHERE id = ?').get(id);

/** A short address-friendly id from a name ("Home Lab" → "home-lab"), made unique. */
export function dashboardId(name: string, taken: string[]): string {
	const base = name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'dashboard';
	let id = base, n = 2;
	while (taken.includes(id)) id = `${base}-${n++}`;
	return id;
}

type Mod = { type: string; config: { simple?: { template?: string; values?: Record<string, unknown> }; modules?: Mod[] } };
/** Every Dashboards tile in a dashboard, folders included. */
const switchers = (modules: Mod[]): Mod[] => modules.flatMap((m) => (m.type === 'folder' ? switchers(m.config.modules ?? []) : m.config.simple?.template === 'dashboards' ? [m] : []));

/** Switching (owner, 2026-10-12: it "doesn't slide back"): one animation for every dashboard, so a change in any
 * Dashboards tile is written into all the others (`except`: the one the page saves itself). */
export function shareSwitching(animation: string, except = '', speed?: number) {
	for (const { id } of listDashboards()) {
		if (id === except || !db.prepare('SELECT 1 FROM dashboards WHERE id = ?').get(id)) continue;
		const d = loadDashboard(id);
		const tiles = switchers(d.modules as unknown as Mod[]);
		if (!tiles.length) continue;
		for (const t of tiles) t.config.simple!.values = { ...t.config.simple!.values, animation, ...(speed !== undefined && { speed }) };
		saveDashboard(d);
	}
}

/** Make a dashboard named `name` with the look of dashboard `from`, its background picture copied too, and its
 * Dashboards tile set like `from`'s (style, size, switching). Returned whole, so the page can show it at once. */
export function createDashboard(name: string, from = 'home'): Dashboard {
	const clean = name.trim().slice(0, 60) || 'Dashboard';
	const id = dashboardId(clean, listDashboards().map((d) => d.id));
	const source = dashboardExists(from) ? from : 'home';
	const look = loadDashboard(source).settings.look;
	const pic = look.picture ? getBackground(source) : undefined;
	const fresh = newDashboard(id, clean, { ...look, picture: pic ? setBackground(pic.type, pic.data, id) : undefined });
	const like = switchers(loadDashboard(source).modules as unknown as Mod[])[0]?.config.simple?.values;
	if (like) (fresh.modules[0]!.config as Mod['config']).simple!.values = { ...like };
	const d = saveDashboard(fresh);
	const pos = (db.prepare('SELECT MAX(pos) AS p FROM dashboards').get() as { p: number | null }).p ?? 0;
	db.prepare('UPDATE dashboards SET pos = ? WHERE id = ?').run(pos + 1, id);
	return d;
}

/** A dashboard's name, icon, colour and what its buttons show (each only when given; an empty one removes it). */
export function renameDashboard(id: string, name?: string, icon?: string, colour?: string, show?: string) {
	if (colour && !Dashboard.shape.colour.safeParse(colour).success) throw new Error('That is not a colour gro has.');
	if (show && !Dashboard.shape.show.safeParse(show).success) throw new Error('A button shows its icon, its name, or both.');
	if (!db.prepare('SELECT 1 FROM dashboards WHERE id = ?').get(id)) saveDashboard(loadDashboard(id)); // Home, not stored yet
	const now = listDashboards().find((d) => d.id === id)!;
	db.prepare('UPDATE dashboards SET name = ?, icon = ?, colour = ?, show = ? WHERE id = ?').run(
		name?.trim().slice(0, 60) || now.name,
		icon === undefined ? (now.icon ?? '') : icon,
		colour === undefined ? (now.colour ?? '') : colour,
		show === undefined ? (now.show ?? '') : show,
		id
	);
}

/** Delete a dashboard for good (not "home", which is always there). */
export function deleteDashboard(id: string) {
	if (id === 'home') throw new Error('Home is always there; rename it instead.');
	db.prepare('DELETE FROM dashboards WHERE id = ?').run(id);
}

/** The stored dashboard, or the starting one if nothing is stored yet. Stored data that fails the schema throws. */
export function loadDashboard(id = 'home'): Dashboard {
	const row = db.prepare('SELECT id, name, icon, colour, show, data FROM dashboards WHERE id = ?').get(id) as Row | undefined;
	// The starting dashboard goes through the schema too, so it comes back with every default filled in.
	const d = fill(Dashboard.parse(migrateDashboard(row ? JSON.parse(row.data) : liftPictures(defaultDashboard(id)))));
	if (!row) return d;
	const meta = info(row);
	return { ...d, name: meta.name, icon: meta.icon, colour: meta.colour, show: meta.show };
}

/** Check and store a dashboard. Throws (ZodError) when it does not match the schema; nothing is written then. */
/** `meta`: also take its name, icon and colour (a new dashboard, an imported file); otherwise those stay as set
 * from the Dashboards tile, whatever the page sends. */
export function saveDashboard(input: unknown, meta = false): Dashboard {
	// Pictures go to their own store (the dashboard keeps the address); only what differs from gro's defaults is kept.
	const d = slim(liftPictures(Dashboard.parse(input)));
	db.prepare(
		`INSERT INTO dashboards (id, name, icon, colour, show, data, updated_at) VALUES (@id, @name, @icon, @colour, @show, @data, @at)
		 ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
		 ${meta ? ', name = excluded.name, icon = excluded.icon, colour = excluded.colour, show = excluded.show' : ''}`
	).run({ id: d.id, name: d.name, icon: d.icon ?? '', colour: d.colour ?? '', show: d.show ?? '', data: JSON.stringify(d), at: new Date().toISOString() });
	return { ...fill(d), ...(meta ? {} : listDashboards().find((x) => x.id === d.id)) };
}

/** Forget every stored dashboard, so the starting one is served again. Used by the browser tests. */
export function resetDashboards() {
	db.prepare('DELETE FROM dashboards').run();
}
