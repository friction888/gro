import { beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_PATH = ':memory:';
let d: typeof import('./dashboards');
let s: typeof import('./snapshots');
let b: typeof import('./backup');
let bg: typeof import('./background');
beforeAll(async () => {
	d = await import('./dashboards');
	s = await import('./snapshots');
	b = await import('./backup');
	bg = await import('./background');
});

describe('export and import', () => {
	it('round-trips the dashboard, its snapshots and the background picture, keeping what was there as a snapshot', () => {
		d.saveDashboard({ ...d.loadDashboard(), name: 'Mine' });
		s.createSnapshot(d.loadDashboard(), 'Kept');
		bg.setBackground('image/png', Buffer.from([1, 2, 3]));
		const file = JSON.parse(JSON.stringify(b.exportAll())); // as it would be written and read back

		// Elsewhere things changed; the file brings it all back.
		d.saveDashboard({ ...d.loadDashboard(), name: 'Changed' });
		s.clearSnapshots();
		bg.clearBackground();
		const back = b.importAll(file);
		expect(back.name).toBe('Mine');
		expect(d.loadDashboard().name).toBe('Mine');
		expect(s.listSnapshots().map((x) => x.name).sort()).toEqual(['Before importing a file', 'Kept']);
		expect([...bg.getBackground()!.data]).toEqual([1, 2, 3]);
		expect(back.settings.look.picture).toBeTruthy();
	});

	it('keeps the deleted palettes deleted; a file from before leaves them as they are', async () => {
		const t = await import('./themes');
		t.hidePalette('Stormy', true);
		const file = JSON.parse(JSON.stringify(b.exportAll()));
		t.showAllPalettes();
		b.importAll(file);
		expect(t.hiddenPalettes()).toEqual(['Stormy']);
		delete file.hiddenPalettes;
		t.hidePalette('Papaya', true);
		b.importAll(file);
		expect(t.hiddenPalettes()).toEqual(['Papaya', 'Stormy']);
	});

	it('refuses a file that is not a gro export, and changes nothing', () => {
		const before = s.listSnapshots().length;
		expect(() => b.importAll({ hello: 1 })).toThrow();
		expect(() => b.importAll({ gro: 'export', version: 1, exportedAt: 'x', dashboard: { nope: true } })).toThrow();
		expect(s.listSnapshots()).toHaveLength(before);
	});

	it('carries every dashboard, each with its own background picture', () => {
		const work = d.createDashboard('Work');
		bg.setBackground('image/png', Buffer.from([7, 7]), work.id);
		d.saveDashboard({ ...d.loadDashboard(work.id), settings: { ...d.loadDashboard(work.id).settings, look: { ...d.loadDashboard(work.id).settings.look, picture: 'x' } } });
		const file = JSON.parse(JSON.stringify(b.exportAll()));
		expect(file.dashboards.map((x: { dashboard: { name: string } }) => x.dashboard.name)).toEqual(['Work']);

		d.deleteDashboard(work.id);
		bg.clearBackground(work.id);
		b.importAll(file);
		expect(d.listDashboards().map((x) => x.name)).toContain('Work');
		expect([...bg.getBackground(work.id)!.data]).toEqual([7, 7]);
		expect(d.loadDashboard(work.id).settings.look.picture).not.toBe('x'); // pointed at the picture kept anew
	});

	it("runs a file's code sealed off unless the owner says the file is their own (security review #3)", () => {
		const code = { id: 'adv', type: 'module', look: {}, config: { name: 'Mine', edited: true, code: { html: '<p>hi</p>', css: '', js: '' } } };
		const file = JSON.parse(JSON.stringify(b.exportAll()));
		file.dashboard.modules.push(code);
		file.dashboard.layouts.lg.push({ moduleId: 'adv', x: 0, y: 40, w: 2, h: 2 });
		file.mymodules = [{ id: 'm1', name: 'M', code: { html: '', css: '', js: '' }, imported: false }];
		const sealed = (dash: { modules: { id: string; config: Record<string, unknown> }[] }) => dash.modules.find((m) => m.id === 'adv')!.config.sealed;
		expect(sealed(b.importAll(file))).toBe(true);
		expect(b.exportAll().mymodules.find((m: { id: string }) => m.id === 'm1')?.imported).toBe(true);
		expect(sealed(b.importAll(file, true))).toBeUndefined();
	});
});
