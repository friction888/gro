// Themes, gro's side (owner, 2026-10-14; rules in src/lib/themes.ts): each a name and a look, its background picture
// (if any) kept beside the dashboards' own pictures under "theme:<id>". Shared by every dashboard; in the export file.
import { z } from 'zod';
import { themeLook, type ThemeInfo, type ThemeLook } from '#lib/themes.js';
import { Look } from '#lib/schema.js';
import { db } from '#lib/server/db.js';
import { getBackground, setBackground, clearBackground } from '#lib/server/background.js';
import { loadDashboard, saveDashboard } from '#lib/server/dashboards.js';
import { THEMES } from '#lib/server/defaults.js';

db.exec(`CREATE TABLE IF NOT EXISTS themes (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, look TEXT NOT NULL, created INTEGER NOT NULL)`);

const pictureKey = (id: string) => `theme:${id}`;
const picture = (id: string) => db.prepare('SELECT type, data FROM pictures WHERE key = ?').get(pictureKey(id)) as { type: string; data: Buffer } | undefined;
const keepPicture = (id: string, p: { type: string; data: Buffer } | undefined) => {
	db.prepare('DELETE FROM pictures WHERE key = ?').run(pictureKey(id));
	if (p) db.prepare('INSERT INTO pictures (key, type, data, set_at) VALUES (?, ?, ?, ?)').run(pictureKey(id), p.type, p.data, new Date().toISOString());
};
/** A stored look, checked (a damaged one comes back as the default look). */
const readLook = (raw: string): ThemeLook => {
	try {
		return themeLook(Look.parse(JSON.parse(raw)));
	} catch {
		return themeLook(Look.parse({}));
	}
};

type Row = { id: string; name: string; look: string; created: number };
export function listThemes(): ThemeInfo[] {
	return (db.prepare('SELECT * FROM themes ORDER BY created').all() as Row[]).map((r) => ({ id: r.id, name: r.name, look: readLook(r.look), picture: !!picture(r.id) }));
}

export const ThemeInput = z.object({ name: z.string().trim().min(1).max(40), look: z.unknown(), dashboard: z.string().default('home') });

/** Save the look under `name` (one of that name already is replaced), with the dashboard's picture if it shows one. */
export function saveTheme(input: unknown): ThemeInfo {
	const { name, look, dashboard } = ThemeInput.parse(input);
	const kept = themeLook(Look.parse(look));
	const was = db.prepare('SELECT id, created FROM themes WHERE name = ?').get(name) as { id: string; created: number } | undefined;
	const id = was?.id ?? crypto.randomUUID();
	db.transaction(() => {
		db.prepare('INSERT OR REPLACE INTO themes (id, name, look, created) VALUES (?, ?, ?, ?)').run(id, name, JSON.stringify(kept), was?.created ?? Date.now());
		keepPicture(id, kept.picture ? getBackground(dashboard) : undefined);
	})();
	return listThemes().find((t) => t.id === id)!;
}

/** Put a theme's picture on a dashboard (or take the dashboard's off when the theme has none). Returns the theme's
 * look and when its picture was set there. */
export function useTheme(id: string, dashboard: string): { look: ThemeLook; picture?: string } | null {
	const row = db.prepare('SELECT look FROM themes WHERE id = ?').get(id) as { look: string } | undefined;
	if (!row) return null;
	const p = picture(id);
	if (!p) clearBackground(dashboard);
	return { look: readLook(row.look), picture: p ? setBackground(p.type, p.data, dashboard) : undefined };
}

/** Delete a theme; the gro theme stays (owner, 2026-11-24). */
export function deleteTheme(id: string) {
	db.transaction(() => {
		if ((db.prepare('SELECT name FROM themes WHERE id = ?').get(id) as { name: string } | undefined)?.name === 'gro theme') return;
		db.prepare('DELETE FROM themes WHERE id = ?').run(id);
		keepPicture(id, undefined);
	})();
}

/** For the export file: every theme with its picture. */
export const allThemes = () =>
	(db.prepare('SELECT * FROM themes ORDER BY created').all() as Row[]).map((r) => {
		const p = picture(r.id);
		return { ...r, picture: p ? { type: p.type, data: p.data.toString('base64') } : undefined };
	});
/** From an export file: themes put back (one with the same name is replaced). */
export function restoreThemes(list: { id: string; name: string; look: string; created: number; picture?: { type: string; data: string } }[]) {
	for (const t of list) {
		db.prepare('DELETE FROM themes WHERE name = ? AND id != ?').run(t.name, t.id);
		db.prepare('INSERT OR REPLACE INTO themes (id, name, look, created) VALUES (?, ?, ?, ?)').run(t.id, t.name, JSON.stringify(readLook(t.look)), t.created);
		keepPicture(t.id, t.picture ? { type: t.picture.type, data: Buffer.from(t.picture.data, 'base64') } : undefined);
	}
}
/** Forget them all (the browser tests). */
export const clearThemes = () => {
	db.prepare("DELETE FROM pictures WHERE key LIKE 'theme:%'").run();
	db.prepare('DELETE FROM themes').run();
	db.prepare('DELETE FROM palettes_hidden').run();
};

// Built-in palettes the owner deleted (owner, 2026-11-18: palettes deletable like themes): they stay in gro's code,
// left out of Settings for every dashboard; "Bring back" shows them again. gro's own cannot be deleted.
// In the export file (2026-11-25), so a restore doesn't bring deleted palettes back.
db.exec('CREATE TABLE IF NOT EXISTS palettes_hidden (name TEXT PRIMARY KEY)');
export const hiddenPalettes = () => (db.prepare('SELECT name FROM palettes_hidden ORDER BY name').all() as { name: string }[]).map((r) => r.name);
export function hidePalette(name: string, hidden: boolean) {
	if (name === 'gro') return;
	db.prepare(hidden ? 'INSERT OR IGNORE INTO palettes_hidden (name) VALUES (?)' : 'DELETE FROM palettes_hidden WHERE name = ?').run(name);
}
export const showAllPalettes = () => db.prepare('DELETE FROM palettes_hidden').run();
/** From an export file: the deleted palettes, as they were. */
export function restoreHiddenPalettes(names: string[]) {
	showAllPalettes();
	for (const n of names) hidePalette(n, true);
}

/** Saved palettes are themes now (owner, 2026-11-18: Themes the one place to save a look). Each dashboard's saved
 * palettes become themes with that dashboard's look in those colours (a theme of the same name is left as it is),
 * and the list is emptied. Run when gro's server starts. */
export function palettesToThemes(): number {
	let moved = 0;
	for (const { id } of db.prepare('SELECT id FROM dashboards').all() as { id: string }[]) {
		const d = loadDashboard(id);
		if (!d.settings.palettes.length) continue;
		for (const p of d.settings.palettes) {
			if (db.prepare('SELECT 1 FROM themes WHERE name = ?').get(p.name)) continue;
			saveTheme({ name: p.name, look: { ...d.settings.look, custom: p.colours, picture: undefined }, dashboard: id });
			moved++;
		}
		saveDashboard({ ...d, settings: { ...d.settings, palettes: [] } });
	}
	return moved;
}

/** gro's own themes on a new install (no Home stored yet, no theme yet), oldest first so the gro theme leads. Run when
 * gro's server starts; not for the browser tests, which start with none. */
export function seedThemes() {
	if (process.env.GRO_TEST === '1' || db.prepare("SELECT 1 FROM dashboards WHERE id = 'home'").get() || db.prepare('SELECT 1 FROM themes').get()) return;
	const now = Date.now();
	THEMES.forEach((t, i) => db.prepare('INSERT INTO themes (id, name, look, created) VALUES (?, ?, ?, ?)').run(crypto.randomUUID(), t.name, JSON.stringify(t.look), now + i));
}
