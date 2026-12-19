import { beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_PATH = ':memory:';
let t: typeof import('./themes');
let bg: typeof import('./background');
beforeAll(async () => {
	t = await import('./themes');
	bg = await import('./background');
});

describe('Themes on the server', () => {
	it('saves a look with the dashboard’s picture, puts it on another dashboard, replaces by name, deletes', () => {
		const set = bg.setBackground('image/png', Buffer.from('pic'), 'home');
		const saved = t.saveTheme({ name: 'Dark', look: { palette: 'Nocturne', corners: 20, picture: set, yourName: 'P' }, dashboard: 'home' });
		expect(saved).toMatchObject({ name: 'Dark', picture: true, look: { corners: 20 } });
		const used = t.useTheme(saved.id, 'work')!;
		expect(used.look.corners).toBe(20);
		expect(bg.getBackground('work')!.data.toString()).toBe('pic');
		// The same name again replaces it; no picture shown: none kept.
		const again = t.saveTheme({ name: 'Dark', look: { corners: 2 }, dashboard: 'home' });
		expect(again.id).toBe(saved.id);
		expect(t.listThemes()).toHaveLength(1);
		expect(t.listThemes()[0]!.picture).toBe(false);
		t.useTheme(saved.id, 'work');
		expect(bg.getBackground('work')).toBe(undefined); // a theme with no picture takes the dashboard's off
		// Into the export file and back.
		const all = t.allThemes();
		t.deleteTheme(saved.id);
		expect(t.listThemes()).toEqual([]);
		t.restoreThemes(all);
		expect(t.listThemes().map((x) => x.name)).toEqual(['Dark']);
		expect(() => t.saveTheme({ name: ' ', look: {} })).toThrow();
	});
});
