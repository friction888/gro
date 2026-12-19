import { beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_PATH = ':memory:';
let n: typeof import('./news');
let db: typeof import('./db').db;
beforeAll(async () => {
	n = await import('./news');
	db = (await import('./db')).db;
});

describe("News's biggest stories", () => {
	it('ranks by points over the span, the biggest of all countries first, one story once; lists just read are not read again', async () => {
		const now = Date.now();
		const item = db.prepare('INSERT INTO news_items (key, link, title, source, site, time) VALUES (?, ?, ?, ?, ?, ?)');
		const hit = db.prepare('INSERT INTO news_hits (key, link, at, points) VALUES (?, ?, ?, ?)');
		for (const key of ['regular|SE', 'regular|GB']) db.prepare('INSERT INTO news_lists (key, asked, read) VALUES (?, ?, ?)').run(key, now, now);
		item.run('regular|SE', 'https://se/1', 'Small but new', 'DN', 'dn.se', now);
		item.run('regular|SE', 'https://se/2', 'Big all week', 'SVT', 'svt.se', now - 5 * 86_400_000);
		item.run('regular|GB', 'https://gb/1', 'Big in Britain', 'BBC', 'bbc.co.uk', now - 86_400_000);
		item.run('regular|GB', 'https://gb/2', 'big all week', 'Guardian', 'theguardian.com', now - 5 * 86_400_000);
		hit.run('regular|SE', 'https://se/1', now - 3600_000, 12);
		for (let d = 1; d < 6; d++) hit.run('regular|SE', 'https://se/2', now - d * 86_400_000, 30);
		hit.run('regular|GB', 'https://gb/1', now - 2 * 3600_000, 40);
		hit.run('regular|GB', 'https://gb/2', now - 2 * 86_400_000, 10);
		item.run('regular|GB', 'https://gb/3', 'Old story again', 'BBC', 'bbc.co.uk', now - 40 * 86_400_000);
		hit.run('regular|GB', 'https://gb/3', now - 3600_000, 99);
		const week = await n.biggest([{ id: 'regular', n: 3, span: 'week', places: ['SE', 'GB'], first: 2 }], now);
		// By turns: Sweden's biggest, Britain's biggest, Sweden's next (Britain's own "big all week" is the same story
		// as Sweden's, and the old story is left out).
		expect(week.map((i) => i.title)).toEqual(['Big all week', 'Big in Britain', 'Small but new']);
		expect(week.every((i) => i.topic === 2)).toBe(true);
		const day = await n.biggest([{ id: 'regular', n: 2, span: 'day', places: ['SE', 'GB'], first: 0 }], now);
		expect(day.map((i) => i.title)).toEqual(['Small but new', 'Big in Britain']); // by turns, Sweden first
	});
});
