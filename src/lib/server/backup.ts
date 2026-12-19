// Export and import (owner's call, 2026-10-01): the whole dashboard as one file to keep somewhere else. Snapshots
// live inside gro's database file and go with it; this file does not, and loads into any gro (a new machine,
// the home server). It holds every dashboard (Home as `dashboard`, the others in `dashboards`), every snapshot,
// the background pictures, the connections (with
// their keys: it is the owner's own file, and without them a restore would lose them) and the themes.
import { z } from 'zod';
import { db } from '#lib/server/db.js';
import { Dashboard, Snapshot } from '#lib/schema.js';
import { migrateDashboard, migrateSnapshot } from '#lib/migrate.js';
import { listDashboards, loadDashboard, saveDashboard } from '#lib/server/dashboards.js';
import { createSnapshot } from '#lib/server/snapshots.js';
import { getBackground, MAX_PICTURE, setBackground } from '#lib/server/background.js';
import { allConnections, restoreConnections, type Connection } from '#lib/server/connections.js';
import { allImages, MAX_IMAGE, restoreImages } from '#lib/server/images.js';
import { allThemes, hiddenPalettes, restoreHiddenPalettes, restoreThemes } from '#lib/server/themes.js';
import { boardsForBackup, restoreBoards } from '#lib/server/boards.js';
import { ownForBackup, restoreOwn } from '#lib/server/mymodules.js';
import { sealBoard } from '#lib/sealing.js';

const Backup = z.object({
	gro: z.literal('export'),
	version: z.literal(1),
	exportedAt: z.string(),
	/** Home (every export has it, so an older gro can still read the file). */
	dashboard: z.unknown(),
	/** Several dashboards (2026-10-12): every other one, with its background picture. */
	dashboards: z.array(z.object({ dashboard: z.unknown(), background: z.object({ type: z.string().startsWith('image/'), data: z.string() }).optional() })).default([]),
	snapshots: z.array(z.object({ auto: z.boolean().optional(), snapshot: z.unknown() })).default([]),
	background: z.object({ type: z.string().startsWith('image/'), data: z.string() }).optional(),
	connections: z.array(z.object({ id: z.string(), kind: z.string(), name: z.string(), url: z.string(), secret: z.string() })).default([]),
	/** Board pictures (src/lib/server/images.ts), kept apart from the dashboard. */
	images: z.array(z.object({ id: z.string(), type: z.string().startsWith('image/'), data: z.string() })).default([]),
	/** Themes (2026-10-14), each with its picture. */
	themes: z.array(z.object({ id: z.string(), name: z.string().min(1).max(40), look: z.string(), created: z.number(), picture: z.object({ type: z.string().startsWith('image/'), data: z.string() }).optional() })).default([]),
	/** The built-in palettes deleted (2026-11-25); a file from before has none, and leaves them as they are. */
	hiddenPalettes: z.array(z.string().max(60)).max(500).optional(),
	/** board's boards (2026-10-23), one for every board tile; a file from before keeps them in its board tiles. */
	bord: z.string().optional(), // board's old name, kept so backup files from before and after the rename (2026-11-25) both work
	/** Your own modules (2026-10-27). */
	mymodules: z.array(z.unknown()).default([])
});

/** Everything worth keeping, as one JSON document. */
export function exportAll() {
	const rows = db.prepare('SELECT data, auto FROM snapshots ORDER BY created_at').all() as { data: string; auto: number }[];
	const pic = getBackground();
	return {
		gro: 'export',
		version: 1,
		exportedAt: new Date().toISOString(),
		dashboard: loadDashboard(),
		dashboards: listDashboards()
			.filter((d) => d.id !== 'home')
			.map((d) => {
				const bg = getBackground(d.id);
				return { dashboard: loadDashboard(d.id), background: bg ? { type: bg.type, data: bg.data.toString('base64') } : undefined };
			}),
		snapshots: rows.map((r) => ({ auto: r.auto === 1, snapshot: JSON.parse(r.data) })),
		background: pic ? { type: pic.type, data: pic.data.toString('base64') } : undefined,
		connections: allConnections(),
		images: allImages().map((i) => ({ id: i.id, type: i.type, data: i.data.toString('base64') })),
		themes: allThemes(),
		hiddenPalettes: hiddenPalettes(),
		bord: boardsForBackup(),
		mymodules: ownForBackup()
	};
}

/**
 * Load an exported file: it becomes the dashboard (the current one is snapshotted first, so the import can be
 * undone), its snapshots are added (ones already here are left as they are), and its background picture is
 * used. Throws when the file is not a gro export or its dashboard does not check out; nothing is changed then.
 * `own`: the owner said it is their own file. Otherwise its code runs sealed off (security review #3): every module
 * with code of its own, in every dashboard and snapshot, and its My modules come in as imported.
 */
export function importAll(input: unknown, own = false): Dashboard {
	const b = Backup.parse(input);
	const safe = <T extends { modules: unknown[] }>(d: T): T => (own ? d : sealBoard(d));
	let dashboard = safe(Dashboard.parse(migrateDashboard(b.dashboard as Record<string, unknown>)));
	const snapshots = b.snapshots.flatMap((s) => {
		const r = Snapshot.safeParse(migrateSnapshot(s.snapshot as Record<string, unknown>));
		return r.success ? [{ auto: !!s.auto, s: { ...r.data, dashboard: safe(r.data.dashboard) } }] : []; // a damaged snapshot is left out, not the whole file
	});
	const picture = b.background && Buffer.from(b.background.data, 'base64');
	if (picture && picture.length > MAX_PICTURE) throw new Error('Background picture too big');
	const images = b.images.map((i) => ({ id: i.id, type: i.type, data: Buffer.from(i.data, 'base64') })).filter((i) => i.data.length <= MAX_IMAGE);
	const others = b.dashboards.flatMap((o) => {
		const r = Dashboard.safeParse(migrateDashboard(o.dashboard as Record<string, unknown>));
		const pic = o.background && Buffer.from(o.background.data, 'base64');
		return r.success && r.data.id !== 'home' ? [{ d: safe(r.data), type: o.background?.type, pic: pic && pic.length <= MAX_PICTURE ? pic : undefined }] : [];
	});
	db.transaction(() => {
		createSnapshot(loadDashboard(dashboard.id), 'Before importing a file');
		const add = db.prepare('INSERT OR IGNORE INTO snapshots (id, name, created_at, data, auto) VALUES (?, ?, ?, ?, ?)');
		for (const { auto, s } of snapshots) add.run(s.id, s.name, s.createdAt, JSON.stringify(s), auto ? 1 : 0);
		// The picture is kept anew, so the dashboard points at it by its new time (a browser keeps the old one).
		const set = picture ? setBackground(b.background!.type, picture) : undefined;
		dashboard = { ...dashboard, settings: { ...dashboard.settings, look: { ...dashboard.settings.look, picture: set } } };
		saveDashboard(dashboard, true);
		// The other dashboards: each one already here is snapshotted first too, then replaced.
		const existing = listDashboards().map((d) => d.id);
		for (const o of others) {
			if (existing.includes(o.d.id)) createSnapshot(loadDashboard(o.d.id), 'Before importing a file');
			const at = o.pic && o.type ? setBackground(o.type, o.pic, o.d.id) : undefined;
			saveDashboard({ ...o.d, settings: { ...o.d.settings, look: { ...o.d.settings.look, picture: at } } }, true);
		}
		restoreConnections(b.connections as Connection[]);
		restoreImages(images);
		restoreThemes(b.themes.filter((t) => !t.picture || Buffer.from(t.picture.data, 'base64').length <= MAX_PICTURE));
		if (b.hiddenPalettes) restoreHiddenPalettes(b.hiddenPalettes);
		if (b.bord) restoreBoards(b.bord);
		restoreOwn(own ? b.mymodules : b.mymodules.map((m) => ({ ...(m as object), imported: true })));
	})();
	return dashboard;
}
