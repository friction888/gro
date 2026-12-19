import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => void (process.env.DATABASE_PATH = ':memory:')); // Own reads the dashboards: never the real gro.db
import { loadDashboard, saveDashboard } from './dashboards';
import { icon, search } from './iconsets';

describe('icon sets', () => {
	it('finds icons by name or tag in every set, the exact name first', () => {
		const home = search('house');
		expect(home[0]).toMatchObject({ name: 'house' });
		expect(search('house', 'all', 500).map((r) => r.set)).toEqual(expect.arrayContaining(['lucide', 'phosphor']));
		expect(search('github', 'brands')[0]).toMatchObject({ set: 'brands', name: 'github', label: 'GitHub' });
		expect(search('plex', 'apps')[0]).toMatchObject({ set: 'apps', name: 'plex' });
		expect(search('', 'all', 8).map((r) => r.set)).toEqual(['lucide', 'lucide', 'phosphor', 'phosphor', 'brands', 'brands', 'apps', 'apps']);
	});

	it('hands out an installed icon as SVG, in any Phosphor weight, and nothing for a made-up name', async () => {
		expect((await icon('lucide', 'house'))!.body.toString()).toContain('<svg');
		expect((await icon('phosphor', 'house', 'bold'))!.body.toString()).toContain('<svg');
		expect((await icon('brands', 'github'))!.type).toBe('image/svg+xml');
		expect(await icon('lucide', '../../package')).toBeNull();
	});
});

describe('Own: icons saved as gro icons in draw (Icon mode)', () => {
	it('are found by name, in one colour taking the icon colour, and handed out as SVG', async () => {
		const d = loadDashboard();
		const star = { cols: 24, rows: 24, mirror: 'none', id: 'abc123', name: 'Big star', saved: true, shapes: [{ kind: 'fill', cell: [3, 4], part: 'full', colour: '#000000' }] };
		const empty = { cols: 24, rows: 24, mirror: 'none', id: 'zzz', name: 'Nothing yet', saved: true, shapes: [] };
		const draft = { ...star, id: 'dr4ft', name: 'Star draft', saved: undefined };
		d.modules.push({ id: 'ik', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: { mode: 'icon', icons: JSON.stringify([star, empty, draft]) } } } } as never);
		saveDashboard(d);
		expect(search('star', 'own')).toEqual([{ set: 'own', name: 'abc123', label: 'Big star', mono: true }]);
		expect(search('nothing', 'own')).toEqual([]); // nothing drawn yet: not offered
		expect(search('draft', 'own')).toEqual([]); // not saved as a gro icon: a draft
		expect(search('', 'all', 10)[0]).toMatchObject({ set: 'own' }); // first when nothing is searched
		const svg = (await icon('own', 'abc123'))!.body.toString();
		expect(svg).toContain('viewBox="0 0 24 24"');
		expect(await icon('own', 'nope')).toBeNull();
	});
});
