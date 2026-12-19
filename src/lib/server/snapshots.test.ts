import { beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_PATH = ':memory:';
let d: typeof import('./dashboards');
let s: typeof import('./snapshots');
beforeAll(async () => {
	d = await import('./dashboards');
	s = await import('./snapshots');
});

describe('snapshots', () => {
	it('stores a copy, lists newest first, and restores it', () => {
		const original = d.loadDashboard();
		const first = s.createSnapshot(original, 'Tidy');
		d.saveDashboard({ ...original, name: 'Changed' });
		s.createSnapshot(d.loadDashboard(), 'Later');
		expect(s.listSnapshots().map((x) => x.name)).toEqual(['Later', 'Tidy']);

		expect(s.restoreSnapshot(first.id)?.name).toBe('Home');
		expect(d.loadDashboard().name).toBe('Home');
		// The state before restoring was kept, so the restore can be undone.
		expect(s.listSnapshots()[0]!.name).toBe('Before restoring “Tidy”');
	});

	it('refuses an invalid dashboard and unknown snapshots', () => {
		expect(() => s.createSnapshot({ name: 'nope' }, 'Bad')).toThrow();
		expect(s.restoreSnapshot('missing')).toBeNull();
	});

	it('renames and deletes', () => {
		const x = s.createSnapshot(d.loadDashboard(), 'Old name');
		expect(s.renameSnapshot(x.id, '  New name ')).toBe(true);
		expect(s.listSnapshots().find((y) => y.id === x.id)?.name).toBe('New name');
		expect(s.deleteSnapshot(x.id)).toBe(true);
		expect(s.listSnapshots().some((y) => y.id === x.id)).toBe(false);
		expect(s.renameSnapshot('missing', 'x')).toBe(false);
		expect(s.deleteSnapshot('missing')).toBe(false);
	});
});

describe('automatic snapshots', () => {
	it('are due once the chosen time has passed since the last one', () => {
		const day = 24 * 60 * 60 * 1000, at = new Date('2026-10-10T12:00:00Z');
		expect(s.autoDue('daily', undefined, at)).toBe(true); // none yet
		expect(s.autoDue('daily', new Date(at.getTime() - day + 1000).toISOString(), at)).toBe(false);
		expect(s.autoDue('weekly', new Date(at.getTime() - 6 * day).toISOString(), at)).toBe(false);
		expect(s.autoDue('weekly', new Date(at.getTime() - 7 * day).toISOString(), at)).toBe(true);
		expect(s.autoDue('monthly', new Date(at.getTime() - 29 * day).toISOString(), at)).toBe(false);
		expect(s.autoDue('off', undefined, at)).toBe(false);
	});

	it('are taken when due, keep only the newest seven, and never touch ones made by hand', () => {
		s.clearSnapshots();
		d.saveDashboard({ ...d.loadDashboard(), settings: { ...d.loadDashboard().settings, autoSnapshots: 'daily' } });
		const mine = s.createSnapshot(d.loadDashboard(), 'Mine');
		for (let i = 0; i < 10; i++) {
			const now = new Date(Date.UTC(2026, 0, 1 + i, 9));
			s.autoSnapshot('home', now);
			s.autoSnapshot('home', new Date(now.getTime() + 60 * 60 * 1000)); // an hour later: not due again
		}
		const list = s.listSnapshots();
		expect(list.filter((x) => x.name.startsWith('Automatic'))).toHaveLength(s.AUTO_KEEP);
		expect(list.some((x) => x.id === mine.id)).toBe(true);
		expect(list.find((x) => x.name.startsWith('Automatic'))!.name).toBe('Automatic, 10 January 2026'); // the newest automatic one
		d.saveDashboard({ ...d.loadDashboard(), settings: { ...d.loadDashboard().settings, autoSnapshots: 'off' } });
		s.autoSnapshot('home', new Date(Date.UTC(2026, 5, 1)));
		expect(s.listSnapshots()).toHaveLength(list.length); // Off: none
	});
});
