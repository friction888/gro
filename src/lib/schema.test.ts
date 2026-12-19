import { describe, expect, it } from 'vitest';
import { Dashboard, SCHEMA_VERSION, Snapshot } from './schema';

/** The dashboard look as stored once the defaults are filled in. */
const LOOK = { palette: 'gro', font: 'JetBrains Mono', depth: 'shadow' as const, blur: 8, corners: 12, dots: true, groupSnap: true, yourName: '', pictureDim: 30, space: 5, gap: 5, solid: 100, accent: 'mixed' as const, pairs: 'kind' as const, text: 100, border: 0, borderColour: 'auto' as const, hover: 'outline' as const, statusDots: false, readability: 'help' as const, ultrawide: false };
/** What a module keeps for itself when it follows the dashboard in everything. */
const MODULE_LOOK = { header: false, background: 'surface' as const, locked: false, hidePhone: false, hidden: false };

const dashboard = {
	id: 'd1',
	name: 'Home',
	schemaVersion: SCHEMA_VERSION,
	settings: { notePaper: 'palette' as const, autoSnapshots: 'weekly' as const, palettes: [], goo: 20, look: LOOK },
	modules: [
		{ id: 'm1', type: 'header', config: { text: 'gro' } },
		{ id: 'm2', type: 'bookmark', config: { url: 'https://example.com' } }
	],
	layouts: {
		lg: [
			{ moduleId: 'm1', x: 0, y: 0, w: 48, h: 2 },
			{ moduleId: 'm2', x: 0, y: 2, w: 2, h: 2 }
		],
		md: [],
		sm: []
	},
	groups: [{ id: 'g1', memberIds: ['m1', 'm2'] }]
};

describe('schema', () => {
	it('accepts a valid dashboard and snapshot', () => {
		expect(Dashboard.parse(dashboard)).toEqual({ ...dashboard, modules: dashboard.modules.map((m) => ({ ...m, look: MODULE_LOOK })) });
		const snap = { id: 's1', name: 'Before', createdAt: '2026-09-21T10:00:00Z', schemaVersion: SCHEMA_VERSION, dashboard };
		expect(Snapshot.safeParse(snap).success).toBe(true);
	});

	it('rejects non-integer, negative or zero-size placements', () => {
		const bad = (p: object) =>
			Dashboard.safeParse({ ...dashboard, layouts: { ...dashboard.layouts, lg: [{ moduleId: 'm1', x: 0, y: 0, w: 2, h: 2, ...p }] } }).success;
		expect(bad({ x: 1.5 })).toBe(false);
		expect(bad({ y: -1 })).toBe(false);
		expect(bad({ w: 0 })).toBe(false);
	});

	it('rejects an unknown schemaVersion', () => {
		expect(Dashboard.safeParse({ ...dashboard, schemaVersion: 99 }).success).toBe(false);
	});
});

describe('look settings', () => {
	it('older dashboards without a look get the default one', async () => {
		const { Dashboard } = await import('./schema');
		const old = { id: 'd', name: 'x', schemaVersion: SCHEMA_VERSION, settings: { goo: true }, modules: [], layouts: { lg: [], md: [], sm: [] }, groups: [] };
		expect(Dashboard.parse(old).settings.look).toEqual(LOOK);
	});
	it('Blur and Gooey saved as on/off become amounts', async () => {
		const { Dashboard } = await import('./schema');
		const old = (goo: boolean, blur: boolean) => ({ id: 'd', name: 'x', schemaVersion: SCHEMA_VERSION, settings: { goo, look: { blur } }, modules: [], layouts: { lg: [], md: [], sm: [] }, groups: [] });
		expect(Dashboard.parse(old(true, true)).settings).toMatchObject({ goo: 20, look: { blur: 8 } });
		expect(Dashboard.parse(old(false, false)).settings).toMatchObject({ goo: 0, look: { blur: 0 } });
	});
	it('a stored Tile shape becomes Corners', async () => {
		const { Look } = await import('./schema');
		expect([Look.parse({ shape: 'square' }).corners, Look.parse({ shape: 'round' }).corners, Look.parse({ shape: 'leaf' }).corners, Look.parse({}).corners]).toEqual([3, 24, 18, 12]);
		expect(Look.parse({ shape: 'round', corners: 7 }).corners).toBe(7);
	});
	it('own colours must be five hex colours', async () => {
		const { Look } = await import('./schema');
		expect(Look.safeParse({ custom: ['#000000'] }).success).toBe(false);
		expect(Look.safeParse({ custom: ['#000000', '#111111', '#222222', '#333333', '#fff'] }).success).toBe(false);
	});
});
