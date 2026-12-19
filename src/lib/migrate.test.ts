import { describe, expect, it } from 'vitest';
import { migrateDashboard, migrateSnapshot } from './migrate';
import { Dashboard, Snapshot } from './schema';

const v1 = {
	id: 'home',
	name: 'Home',
	schemaVersion: 1,
	settings: { goo: true },
	modules: [
		{ id: 'h', type: 'header', config: { text: 'gro' } },
		{ id: 'b', type: 'bookmark', config: { url: 'https://example.com', title: 'Ex' } },
		{ id: 'c', type: 'custom', config: { name: 'Mine', code: { html: '<p>x</p>', css: '', js: '' }, edited: true } },
		{
			id: 'f',
			type: 'folder',
			config: { title: 'F', modules: [{ id: 'i', type: 'bookmark', config: { url: 'https://github.com' } }], layouts: { lg: [], md: [], sm: [] } }
		}
	],
	layouts: { lg: [], md: [], sm: [] },
	groups: []
};

describe('migrating version 1 data', () => {
	it('turns every module into the same kind, keeping what it showed, folders included', () => {
		const d = Dashboard.parse(migrateDashboard(v1));
		expect(d.schemaVersion).toBe(5); // and on to the latest
		expect(d.modules.map((m) => m.type)).toEqual(['module', 'module', 'module', 'folder']);
		expect(d.modules[0]!.config).toMatchObject({ name: 'Text', simple: { template: 'header', values: { text: 'gro' } }, edited: false });
		expect(d.modules[1]!.config).toMatchObject({ simple: { template: 'bookmark', values: { title: 'Ex', url: 'https://example.com' } } });
		expect(d.modules[2]!.config).toMatchObject({ name: 'Mine', edited: true });
		const inner = (d.modules[3]!.config as { modules: { type: string }[] }).modules;
		expect(inner[0]!.type).toBe('module');
	});

	it('migrates the dashboard inside an old snapshot', () => {
		const s = Snapshot.parse(migrateSnapshot({ id: 's', name: 'Old', createdAt: '2026-09-21T10:00:00Z', schemaVersion: 1, dashboard: v1 }));
		expect(s.dashboard.modules[0]!.type).toBe('module');
	});

	it('leaves current data alone', () => {
		const d = migrateDashboard(v1);
		expect(migrateDashboard(d)).toBe(d);
	});
});

describe('Panels were removed', () => {
	const mod = (id: string, template: string, extra = {}) => ({ id, type: 'module', look: { header: false, background: 'surface', locked: false, hidePhone: false }, config: { name: '', code: { html: '', css: '', js: '' }, simple: { template, values: {} }, edited: false, ...extra } });
	const withPanel = (layouts: object) => ({
		id: 'home', name: 'Home', schemaVersion: 2, settings: { goo: 20 },
		modules: [mod('t', 'header'), mod('p', 'panel', { parts: [mod('s', 'search'), mod('g', 'settings')], zones: { s: 'start', g: 'end' } })],
		layouts, groups: [{ id: 'gr', memberIds: ['t', 'p'] }]
	});
	it("takes a Panel apart: its parts become tiles at its spot, or the next free one down", () => {
		const d = Dashboard.parse(migrateDashboard(withPanel({ lg: [{ moduleId: 't', x: 0, y: 0, w: 48, h: 2 }, { moduleId: 'p', x: 0, y: 2, w: 12, h: 2 }], md: [], sm: [] })));
		expect(d.modules.map((m) => m.id)).toEqual(['t', 's', 'g']);
		expect(d.layouts.lg).toEqual([{ moduleId: 't', x: 0, y: 0, w: 48, h: 2 }, { moduleId: 's', x: 0, y: 2, w: 4, h: 4 }, { moduleId: 'g', x: 0, y: 6, w: 4, h: 4 }]);
		expect(d.layouts.md).toEqual([]); // still generated from desktop
		expect(d.groups).toEqual([]); // a group of one is no group
	});
	it('does it inside folders and snapshots too, and leaves a dashboard without Panels as it was', () => {
		const inFolder = { ...withPanel({ lg: [], md: [], sm: [] }), modules: [{ id: 'f', type: 'folder', config: { title: 'F', modules: withPanel({}).modules, layouts: { lg: [{ moduleId: 'p', x: 2, y: 2, w: 8, h: 2 }], md: [], sm: [] }, groups: [] } }], groups: [] };
		const s = Snapshot.parse(migrateSnapshot({ id: 's1', name: 'x', createdAt: '2026-10-01T00:00:00Z', schemaVersion: 2, dashboard: inFolder }));
		const f = s.dashboard.modules[0]!.config as { modules: { id: string }[]; layouts: { lg: object[] } };
		expect(f.modules.map((m) => m.id)).toEqual(['t', 's', 'g']);
		expect(f.layouts.lg).toEqual([{ moduleId: 's', x: 2, y: 2, w: 4, h: 4 }, { moduleId: 'g', x: 2, y: 6, w: 4, h: 4 }]);
		const plain = Dashboard.parse(migrateDashboard(v1));
		expect(migrateDashboard(plain)).toEqual(plain);
	});
});

describe('Countdown: its own kind (2026-10-03), then a Timer To a date again (2026-11-16)', () => {
	const mod = (id: string, values: Record<string, unknown>) => ({ id, type: 'module', look: {}, config: { name: '', code: { html: '', css: '', js: '' }, edited: false, simple: { template: 'timer', values } } });
	it('an old Timer set to Countdown counts down To a date; an old list keeps its first date and name; a real timer stays', () => {
		const d = migrateDashboard({
			schemaVersion: 2,
			modules: [
				mod('a', { mode: 'countdown', date: '2027-06-28', yearly: false, title: 'Vacation', endsAt: 0 }),
				mod('b', { mode: 'countdown', dates: '12-24 Christmas\n2027-06-28 Vacation' }),
				mod('c', { mode: 'timer', seconds: 300 }),
				{ id: 'f', type: 'folder', look: {}, config: { title: 'F', modules: [mod('d', { mode: 'countdown', date: '2026-12-24', yearly: true })], layouts: { lg: [], md: [], sm: [] } } }
			],
			layouts: { lg: [], md: [], sm: [] }
		});
		const simple = (i: number) => d.modules[i].config.simple;
		expect(simple(0)).toEqual({ template: 'timer', values: { date: '2027-06-28', yearly: false, title: 'Vacation', counts: 'date' } });
		expect(d.modules[0].look.header).toBe(true); // its name in the band now (version 3)
		expect(simple(1)).toMatchObject({ template: 'timer', values: { counts: 'date' } });
		expect(simple(1).values).toMatchObject({ date: `${new Date().getFullYear()}-12-24`, yearly: true, title: 'Christmas' });
		expect(simple(2)).toEqual({ template: 'timer', values: { mode: 'timer', seconds: 300 } });
		expect(d.modules[3].config.modules[0].config.simple).toMatchObject({ template: 'timer', values: { counts: 'date' } });
	});
	it('a Countdown becomes a Timer counting down To a date, its date and name kept, in folders too', () => {
		const cd = (id: string) => ({ id, type: 'module', look: { header: true }, config: { name: 'Xmas', edited: false, simple: { template: 'countdown', values: { date: '2026-12-24', yearly: true } } } });
		const d = migrateDashboard({ schemaVersion: 5, modules: [cd('a'), { id: 'f', type: 'folder', config: { modules: [cd('b')] } }], layouts: {}, groups: [] });
		expect(d.modules[0].config).toMatchObject({ name: 'Xmas', simple: { template: 'timer', values: { date: '2026-12-24', yearly: true, counts: 'date' } } });
		expect(d.modules[0].look.header).toBe(true);
		expect(d.modules[1].config.modules[0].config.simple.template).toBe('timer');
	});
	it('a Public IP becomes a Network Monitor with its IP on, Blur kept; one that only showed it gets it on too', () => {
		const ip = { id: 'i', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'publicip', values: { blur: true } } } };
		const d = migrateDashboard({ schemaVersion: 5, modules: [ip], layouts: {}, groups: [] });
		expect(d.modules[0].config.simple).toEqual({ template: 'network', values: { ip: true, blur: true } });
		const net = (id: string, values: Record<string, unknown>) => ({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'network', values } } });
		const e = migrateDashboard({ schemaVersion: 5, modules: [net('a', { show: 'ip', place: false }), net('b', { show: 'speeds', bits: true })], layouts: {}, groups: [] });
		expect(e.modules.map((m: { config: { simple: { values: unknown } } }) => m.config.simple.values)).toEqual([{ ip: true }, { bits: true }]);
	});
	it("Icon mode's icons join Shapes' drawings; saved ones stay in the picker as own icons", () => {
		const shape = { kind: 'line', from: [0, 0], to: [4, 4], colour: '#000000', width: 1 };
		const icons = [{ cols: 24, rows: 24, mirror: 'none', shapes: [shape], id: 'star1', name: 'Star', saved: true }, { cols: 24, rows: 24, mirror: 'none', shapes: [shape], id: 'draft', name: '' }, { cols: 24, rows: 24, mirror: 'none', shapes: [], id: 'empty', name: '' }];
		const m = { id: 'd', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: { mode: 'icon', icons: JSON.stringify(icons), iconAt: '1', drawings: JSON.stringify([{ cols: 16, rows: 16, mirror: 'none', shapes: [] }]) } } } };
		const v = migrateDashboard({ schemaVersion: 5, modules: [m], layouts: {}, groups: [] }).modules[0].config.simple.values;
		expect(v.icons).toBeUndefined();
		expect(v.mode).toBe('grid');
		expect(JSON.parse(v.drawings).map((d: { id?: string }) => d.id)).toEqual([undefined, 'star1', 'draft']); // the empty one left out
		expect(JSON.parse(v.ownIcons)).toEqual([{ id: 'star1', name: 'Star', kind: 'grid', data: icons[0], box: [0, 0, 24] }]);
	});
	it('a print becomes a draw on its tab (Photo on Print), its print and poster kept', () => {
		const pr = (id: string, tab: string) => ({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'raster', values: { tab, raster: '{"effect":"riso"}', poster: '{"size":"a4"}' } } } });
		const d = migrateDashboard({ schemaVersion: 5, modules: [pr('a', 'poster'), pr('b', 'photo')], layouts: {}, groups: [] });
		expect(d.modules[0].config.simple).toEqual({ template: 'sketch', values: { raster: '{"effect":"riso"}', poster: '{"size":"a4"}', mode: 'poster' } });
		expect(d.modules[1].config.simple.values.mode).toBe('print');
	});
	it('a Checklist becomes a Note shown as a Checklist, a line each, done ones ticked', () => {
		const items = JSON.stringify([{ id: 'a', text: 'Milk' }, { id: 'b', text: 'Bread', done: 1 }]);
		const cl = { id: 'c', type: 'module', look: {}, config: { name: 'Shop', edited: false, simple: { template: 'checklist', values: { items, clear: 'hour' } } } };
		const d = migrateDashboard({ schemaVersion: 5, modules: [cl], layouts: {}, groups: [] });
		expect(d.modules[0].config).toMatchObject({ name: 'Shop', simple: { template: 'note', values: { text: 'Milk\n[x] Bread', showAs: 'checklist' } } });
	});
	it('an LED Sign becomes a Text in its LED sign appearance, scrolling, its lines its words', () => {
		const sign = (id: string, values: object) => ({ id, type: 'module', look: { background: '#0b0b0a' }, config: { name: 'Sign', edited: false, simple: { template: 'led', values } } });
		const d = migrateDashboard({ schemaVersion: 5, modules: [sign('a', { lines: 'Hi', caps: true, colour: 'amber', mark: 'star' }), sign('b', {})], layouts: {}, groups: [] });
		expect(d.modules[0].config).toMatchObject({ name: '', simple: { template: 'header', values: { text: 'Hi', appearance: 'led', scroll: true, case: 'upper', textColour: 'amber', mark: 'star' } } });
		expect(d.modules[0].look.background).toBe('#0b0b0a');
		// A sign never changed from its defaults keeps what it said and its colour.
		expect(d.modules[1].config.simple.values).toMatchObject({ text: 'Hello {name}!\n{time}  {weather}\n{quote}', textColour: 'primary', place: 'Stockholm' });
		expect(d.modules[1].config.simple.values).not.toHaveProperty('case');
	});
});

describe('Timer and Countdown names in the band (version 3, 2026-10-21)', () => {
	const mod = (id: string, template: string, values: Record<string, unknown>, look = {}) => ({ id, type: 'module', look, config: { name: '', edited: false, simple: { template, values } } });
	it('one that showed its name gets the band; one hidden or nameless stays without; once only', () => {
		const d = migrateDashboard({
			schemaVersion: 2,
			modules: [mod('a', 'countdown', { title: 'Christmas', date: '2026-12-24' }), mod('b', 'timer', { title: 'Tea', showName: false }), mod('c', 'timer', { title: '' }), mod('n', 'note', { text: 'x' })],
			layouts: { lg: [], md: [], sm: [] }
		});
		expect(d.schemaVersion).toBe(5);
		expect(d.modules.map((m: { look: { header?: boolean } }) => !!m.look.header)).toEqual([true, false, false, false]);
		expect(d.modules[1].config.simple.values).toEqual({ title: 'Tea' }); // its own Show gone
		// Already version 3: a band turned off stays off.
		const again = migrateDashboard({ ...d, modules: [{ ...d.modules[0], look: { header: false } }] });
		expect(again.modules[0].look.header).toBe(false);
	});
});

describe('Icon / Logo / Pic (version 4, 2026-10-21)', () => {
	const mod = (id: string, template: string, values: Record<string, unknown>) => ({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template, values } } });
	it('a Logo becomes one showing the same logo; a Plus one showing a "+" that opens New module; Settings clicks a window', () => {
		const d = migrateDashboard({
			schemaVersion: 3,
			modules: [mod('l', 'grologo', { logo: 'icon', logoColour: 'primary', click: 'settings' }), mod('o', 'grologo', { logo: 'file', iconPicture: 'x', logoSvg: true }), mod('p', 'add', { plusSize: 60 })],
			layouts: { lg: [], md: [], sm: [] }
		});
		expect(d.schemaVersion).toBe(5); // through 4 to 5: Show and Open
		const v = (i: number) => d.modules[i].config.simple;
		expect(v(0)).toEqual({ template: 'picture', values: { face: 'logo', iconSource: 'file', logo: 'icon', fit: 'fit', iconSize: 100, iconColour: 'primary', click: 'open', win: 'settings' } });
		expect(v(1).values).toMatchObject({ face: 'logo', logo: 'own', iconSource: 'file', iconPicture: 'x', logoSvg: true });
		expect(v(2)).toEqual({ template: 'picture', values: { face: 'icon', iconSource: 'icon', iconName: 'plus', iconMono: true, iconPicture: '/plus.svg', iconSize: 60, click: 'open', win: 'new' } });
	});
	it('version 5: A module becomes Open with the module, a photo stays a Picture', () => {
		const d = migrateDashboard({ schemaVersion: 4, modules: [mod('a', 'picture', { iconSource: 'picture', click: 'module', target: 'dice1' })], layouts: { lg: [], md: [], sm: [] } });
		expect(d.modules[0].config.simple.values).toEqual({ iconSource: 'picture', face: 'pic', click: 'open', win: 'module:dice1' });
	});
});


describe('ikon made part of draw (2026-10-29)', () => {
	it('an ikon module becomes a draw (its icons, in Icon mode until 2026-11-16, now in Shapes), in folders too', () => {
		const ikon = (id: string, name: string) => ({ id, type: 'module', look: {}, config: { name, edited: false, code: { html: '', css: '', js: '' }, simple: { template: 'ikon', values: { drawings: '[{"id":"a","cols":24,"rows":24,"mirror":"none","shapes":[{"kind":"line"}],"saved":true,"name":"A"}]', at: '1' } } } });
		const d = migrateDashboard({ schemaVersion: 5, modules: [ikon('i', 'ikon'), { id: 'f', type: 'folder', config: { modules: [ikon('j', 'My icons')] } }], layouts: {}, groups: [] });
		expect(d.modules[0].config).toMatchObject({ name: 'draw', simple: { template: 'sketch', values: { mode: 'grid' } } });
		expect(JSON.parse(d.modules[0].config.simple.values.drawings)[0].id).toBe('a');
		expect(JSON.parse(d.modules[0].config.simple.values.ownIcons)[0]).toMatchObject({ id: 'a', name: 'A', kind: 'grid' });
		expect(d.modules[1].config.modules[0].config).toMatchObject({ name: 'My icons', simple: { template: 'sketch' } });
	});
});

describe('weave, letter, brand and tune dropped (2026-11-16)', () => {
	it('their tiles go, with their places and groups, folders inside too; the rest stays', () => {
		const mod = (id: string, template: string) => ({ id, type: 'module', look: {}, config: { name: '', edited: false, code: { html: '', css: '', js: '' }, simple: { template, values: {} } } });
		const at = (moduleId: string, x: number) => ({ moduleId, x, y: 0, w: 4, h: 4 });
		const d = migrateDashboard({
			schemaVersion: 5,
			modules: [mod('w', 'noise'), mod('c', 'clock'), mod('t', 'tune'), { id: 'f', type: 'folder', config: { modules: [mod('l', 'letter'), mod('n', 'note')], layouts: { lg: [at('l', 0), at('n', 4)] }, groups: [] } }, mod('p', 'pattern')],
			layouts: { lg: [at('w', 0), at('c', 4), at('t', 8), at('f', 12), at('p', 16)] },
			groups: [{ id: 'g', memberIds: ['w', 'c'] }, { id: 'h', memberIds: ['c', 'f', 't'] }]
		});
		expect(d.modules.map((m: { id: string }) => m.id)).toEqual(['c', 'f']);
		expect(d.layouts.lg.map((p: { moduleId: string }) => p.moduleId)).toEqual(['c', 'f']);
		expect(d.groups).toEqual([{ id: 'h', memberIds: ['c', 'f'] }]); // a group of one is no group
		expect(d.modules[1].config.modules.map((m: { id: string }) => m.id)).toEqual(['n']);
		expect(d.modules[1].config.layouts.lg.map((p: { moduleId: string }) => p.moduleId)).toEqual(['n']);
	});
});

