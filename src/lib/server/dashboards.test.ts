import { fill, slim } from '../modules/simple';
import { beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_PATH = ':memory:';
let m: typeof import('./dashboards');
beforeAll(async () => {
	m = await import('./dashboards');
});

describe('dashboard storage', () => {
	it('serves the starting dashboard until one is saved', () => {
		expect(m.loadDashboard('x').name).toBe('Home');
	});

	it('saves and loads a dashboard', () => {
		const d = { ...m.loadDashboard('x'), name: 'Mine' };
		m.saveDashboard(d);
		expect(m.loadDashboard('x')).toEqual(fill(slim(d))); // kept without what equals the defaults, which come back
	});

	it('refuses data that does not match the schema, and keeps what was stored', () => {
		const before = m.loadDashboard('x');
		expect(() => m.saveDashboard({ ...before, layouts: { lg: [{ moduleId: 'a', x: -1, y: 0, w: 2, h: 2 }], md: [], sm: [] } })).toThrow();
		expect(m.loadDashboard('x')).toEqual(before);
	});

	it('reset serves the starting dashboard again', () => {
		m.resetDashboards();
		expect(m.loadDashboard('x').name).toBe('Home');
	});

	it('keeps several dashboards: Home first, new ones with the look they were made from, renamed, deleted', () => {
		m.resetDashboards();
		const home = m.loadDashboard('home');
		m.saveDashboard({ ...home, settings: { ...home.settings, look: { ...home.settings.look, gap: 20 } } });
		const work = m.createDashboard('Work');
		const lab = m.createDashboard('Home Lab', 'work');
		expect([work.id, lab.id]).toEqual(['work', 'home-lab']);
		// Switching is one for all: set in Work's tile, written into the others (Home has no tile: left alone).
		m.shareSwitching('slide', 'work', 8);
		expect((m.loadDashboard('home-lab').modules[0]!.config as { simple: { values: { animation: string } } }).simple.values.animation).toBe('slide');
		expect((m.loadDashboard('home-lab').modules[0]!.config as { simple: { values: { speed: number } } }).simple.values.speed).toBe(8); // the speed too
		expect((m.createDashboard('Again', 'home-lab').modules[0]!.config as { simple: { values: { animation: string } } }).simple.values.animation).toBe('slide');
		m.deleteDashboard('again');
		expect(m.createDashboard('Work').id).toBe('work-2');
		expect(m.listDashboards().map((d) => d.name)).toEqual(['Home', 'Work', 'Home Lab', 'Work']);
		expect(m.loadDashboard('home-lab').settings.look.gap).toBe(20); // the look it was made from
		expect(m.loadDashboard('home-lab').settings.look.picture).toBeUndefined(); // no picture to copy
		expect(m.loadDashboard('work').modules.map((x) => x.id)).toEqual(['dashboards']); // a way back
		m.renameDashboard('work', 'Job');
		m.deleteDashboard('work-2');
		expect(m.listDashboards().map((d) => d.name)).toEqual(['Home', 'Job', 'Home Lab']);
		expect(() => m.deleteDashboard('home')).toThrow();
		expect(m.dashboardExists('work-2')).toBe(false);
	});

	it('copies the background picture to a dashboard made from one with a picture', async () => {
		const bg = await import('./background');
		const home = m.loadDashboard('home');
		m.saveDashboard({ ...home, settings: { ...home.settings, look: { ...home.settings.look, picture: bg.setBackground('image/png', Buffer.from([4, 2])) } } });
		const pics = m.createDashboard('Pictures');
		expect([...bg.getBackground(pics.id)!.data]).toEqual([4, 2]);
		expect(m.loadDashboard(pics.id).settings.look.picture).toBeTruthy();
	});

	it('keeps an icon and a colour (a module colour) per dashboard, and refuses what is no colour', () => {
		const fun = m.createDashboard('Fun');
		m.renameDashboard(fun.id, undefined, 'palette', 'secondary');
		expect(m.listDashboards().find((x) => x.id === fun.id)).toMatchObject({ name: 'Fun', icon: 'palette', colour: 'secondary' });
		m.renameDashboard(fun.id, 'Games', '', undefined);
		expect(m.listDashboards().find((x) => x.id === fun.id)).toEqual({ id: fun.id, name: 'Games', colour: 'secondary' });
		m.renameDashboard(fun.id, undefined, undefined, '#ff0000/60');
		expect(m.listDashboards().find((x) => x.id === fun.id)?.colour).toBe('#ff0000/60');
		expect(() => m.renameDashboard(fun.id, undefined, undefined, 'red; x')).toThrow();
		m.renameDashboard(fun.id, undefined, undefined, undefined, 'icon');
		expect(m.listDashboards().find((x) => x.id === fun.id)?.show).toBe('icon'); // its buttons show the icon only
		expect(() => m.renameDashboard(fun.id, undefined, undefined, undefined, 'both')).toThrow();
	});

	it('keeps name, icon and colour apart from the tiles: neither undoes the other (the tile that jumped back)', () => {
		const d = m.createDashboard('Tiles');
		const page = m.loadDashboard(d.id); // what a page holds
		const moved = { ...page, layouts: { ...page.layouts, lg: page.layouts.lg.map((p) => ({ ...p, w: 4, h: 2 })) } };
		m.saveDashboard(moved); // the page saves a resized tile
		m.renameDashboard(d.id, 'Renamed', 'clock', 'primary'); // then an icon is changed from the tile
		expect(m.loadDashboard(d.id).layouts.lg[0]).toMatchObject({ w: 4, h: 2 }); // the tiles as the page left them
		m.saveDashboard(moved); // the page saves again, still with the old name
		expect(m.listDashboards().find((x) => x.id === d.id)).toMatchObject({ name: 'Renamed', icon: 'clock', colour: 'primary' });
	});
});
