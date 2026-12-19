import { beforeAll, describe, expect, it, vi } from 'vitest';

process.env.DATABASE_PATH = ':memory:';
// The internet, as the icon look-up sees it: GitHub's logo from Simple Icons, slowly; nothing else.
let asked = 0;
vi.mock('./fetcher', () => ({
	fetchBytes: async (url: string) => {
		asked++;
		await new Promise((r) => setTimeout(r, 20));
		return url.includes('simpleicons.org/github/') ? { status: 200, type: 'image/svg+xml', body: Buffer.from('<svg/>') } : null;
	},
	fetchForModule: async () => ({ status: 404, body: '', type: '', cached: false })
}));
let icons: typeof import('./icons');
let db: typeof import('./db').db;
beforeAll(async () => {
	icons = await import('./icons');
	db = (await import('./db')).db;
});

describe('bookmark icons', () => {
	it('asks the internet once when several tiles want the same icon at once', async () => {
		const all = await Promise.all([1, 2, 3].map(() => icons.iconFor('github.com', 'ffffff', false)));
		expect(all.map((i) => i?.source)).toEqual(['simple-icons:github', 'simple-icons:github', 'simple-icons:github']);
		expect(asked).toBe(1);
	});

	it('answers a week-old icon at once and looks it up again behind it', async () => {
		db.prepare(`UPDATE icons SET fetched_at = ?`).run(new Date(Date.now() - 8 * 86_400_000).toISOString());
		asked = 0;
		const started = performance.now();
		expect((await icons.iconFor('github.com', 'ffffff', false))?.source).toBe('simple-icons:github');
		expect(performance.now() - started).toBeLessThan(15); // did not wait for the look-up
		await vi.waitFor(() => expect(asked).toBe(1));
		await vi.waitFor(() => expect(new Date((db.prepare('SELECT fetched_at FROM icons').get() as { fetched_at: string }).fetched_at).getTime()).toBeGreaterThan(Date.now() - 60_000));
	});

	it('keeps one copy per site: another colour is painted from it, with no new look-up', async () => {
		asked = 0;
		const blue = await icons.iconFor('github.com', '0000ff', false);
		expect(blue?.data.toString()).toBe('<svg fill="#0000ff"/>');
		expect(asked).toBe(0);
		expect(icons.painted({ type: 'image/svg+xml', data: Buffer.from('<svg fill="#181717" viewBox="0 0 24 24"><path/></svg>'), source: 'simple-icons:x' }, 'ff0000').data.toString()).toBe('<svg fill="#ff0000" viewBox="0 0 24 24"><path/></svg>');
		expect(icons.painted({ type: 'image/png', data: Buffer.from('png'), source: 'favicon.ico' }, 'ff0000').data.toString()).toBe('png');
	});
});
