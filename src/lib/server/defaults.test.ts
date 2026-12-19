import { expect, it } from 'vitest';

process.env.DATABASE_PATH = ':memory:'; // never the real gro.db
delete process.env.GRO_TEST;

it('a new install: the START dashboard without a Dashboards tile, its pictures stored, and gro’s themes in order', async () => {
	const { loadDashboard } = await import('./dashboards');
	const { getImage } = await import('./images');
	const { seedThemes, listThemes, deleteTheme } = await import('./themes');
	const d = loadDashboard('home');
	const text = JSON.stringify(d);
	expect(text).not.toContain('"id":"dashboards"');
	const pics = [...text.matchAll(/\/api\/images\/([0-9a-f]{32})/g)].map((m) => m[1]!);
	expect(pics.length).toBeGreaterThan(0);
	for (const id of pics) expect(getImage(id)).toBeTruthy();
	expect(d.settings.look).toMatchObject({ palette: 'gro', solid: 100, yourName: '' });
	seedThemes();
	expect(listThemes().map((t) => t.name)).toEqual(['gro theme', 'gro light', 'Papaya', 'Deep', 'Mono', 'Cream']);
	for (const t of listThemes()) deleteTheme(t.id);
	expect(listThemes().map((t) => t.name)).toEqual(['gro theme']);
});
