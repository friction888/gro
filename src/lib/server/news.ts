// News's biggest stories, gro's side (owner's calls, 2026-10-14; rules in src/lib/modules/feeds.ts): every 3 hours
// gro reads each kind's lists (top stories, sports… per country) that a News tile asked for in the last 8 days and
// notes where each story stands and how many outlets Google lists with it. A story's size over a span (today, the
// week) is the sum of those notes, so the biggest are the ones high up, widely covered and on top for long; with
// several countries, each country's biggest by turns. Until gro has read for a while, the biggest right now. Kept 8 days.
import { isLive, kindSources, once, points, readKindFeed, type Item, type KindId } from '#lib/modules/feeds.js';
import { db } from '#lib/server/db.js';
import { fetchForModule } from '#lib/server/fetcher.js';

db.exec(`CREATE TABLE IF NOT EXISTS news_items (key TEXT NOT NULL, link TEXT NOT NULL, title TEXT NOT NULL, source TEXT NOT NULL, site TEXT NOT NULL, time INTEGER NOT NULL, PRIMARY KEY (key, link));
CREATE TABLE IF NOT EXISTS news_hits (key TEXT NOT NULL, link TEXT NOT NULL, at INTEGER NOT NULL, points INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS news_hits_key ON news_hits (key, at);
CREATE TABLE IF NOT EXISTS news_lists (key TEXT PRIMARY KEY, asked INTEGER NOT NULL, read INTEGER NOT NULL DEFAULT 0);`);

const EVERY = 3 * 3600_000;
const KEEP = 8 * 86_400_000;
export const SPAN = { day: 86_400_000, week: 7 * 86_400_000 } as const;

/** Read one list now: each story's points from where it stands. */
async function readList(key: string, urls: string[], now: number) {
	const put = db.prepare('INSERT INTO news_items (key, link, title, source, site, time) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(key, link) DO UPDATE SET title = excluded.title, source = excluded.source');
	const hit = db.prepare('INSERT INTO news_hits (key, link, at, points) VALUES (?, ?, ?, ?)');
	for (const url of urls) {
		const got = await fetchForModule(url, 15 * 60_000);
		if (got.status >= 300) continue;
		const items = readKindFeed(got.body, url);
		db.transaction(() => {
			items.forEach((it, i) => {
				put.run(key, it.link, it.title, it.source, it.site, it.time || now);
				hit.run(key, it.link, now, points(i, items.length, it.related));
			});
		})();
	}
	db.prepare('INSERT INTO news_lists (key, asked, read) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET read = excluded.read').run(key, now, now);
}

/** Every list a kind needs for these places (countries or the world), grouped by key. */
function lists(id: KindId, places: string[]) {
	const by = new Map<string, string[]>();
	for (const s of kindSources(id, places)) by.set(s.key, [...(by.get(s.key) ?? []), s.url]);
	return by;
}
export type Ask = { id: KindId; n: number; span: keyof typeof SPAN; places: string[]; first: number };

/** The biggest of each kind over its span, from its places, as items numbered `first` (the kind's place among the
 * tile's labels). Lists not read in the last 3 hours are read first. */
export async function biggest(kinds: Ask[], now = Date.now()): Promise<Item[]> {
	const asked = db.prepare('INSERT INTO news_lists (key, asked) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET asked = excluded.asked');
	const lastRead = db.prepare('SELECT read FROM news_lists WHERE key = ?');
	const top = db.prepare(
		`SELECT i.link, i.title, i.source, i.site, i.time, SUM(h.points) AS size FROM news_hits h JOIN news_items i ON i.key = h.key AND i.link = h.link
		 WHERE h.key = ? AND h.at > ? AND i.time > ? GROUP BY i.link ORDER BY size DESC LIMIT ?`
	);
	const out: Item[][] = [];
	for (const k of kinds) {
		const span = k.span;
		const each: Item[][] = [];
		for (const [key, urls] of lists(k.id, k.places)) {
			asked.run(key, now);
			if (now - ((lastRead.get(key) as { read: number } | undefined)?.read ?? 0) > EVERY) await readList(key, urls, now);
			// Only stories out within the span (a day's grace): a feed may carry an old one.
			const rows = top.all(key, now - SPAN[span], now - SPAN[span] - 86_400_000, k.n * 3) as (Item & { size: number })[];
			each.push(rows.filter((it) => !isLive(it.title)).map(({ size: _, ...it }) => ({ ...it, topic: k.first })));
		}
		// Several countries (and the world): their biggest by turns, so a country with longer lists does not take
		// them all; one story once.
		const turns: Item[] = [];
		for (let i = 0; each.some((l) => l[i]); i++) for (const l of each) if (l[i]) turns.push(l[i]!);
		out.push(once(turns).slice(0, k.n));
	}
	return out.flat();
}

/** Every 3 hours: read again the lists a tile asked for in the last 8 days; forget what is older than that. */
async function round(now = Date.now()) {
	db.prepare('DELETE FROM news_hits WHERE at < ?').run(now - KEEP);
	db.prepare('DELETE FROM news_items WHERE NOT EXISTS (SELECT 1 FROM news_hits h WHERE h.key = news_items.key AND h.link = news_items.link)').run();
	db.prepare('DELETE FROM news_lists WHERE asked < ?').run(now - KEEP);
	for (const { key } of db.prepare('SELECT key FROM news_lists WHERE read < ?').all(now - EVERY + 60_000) as { key: string }[]) {
		const [id, where] = key.split('|') as [KindId, string];
		const urls = lists(id, [where]).get(key) ?? [];
		await readList(key, urls, now).catch(() => {});
	}
}

/** Start reading (once per process, not in the browser tests): ten minutes after gro starts, then every 3 hours. */
export function startNews() {
	const g = globalThis as { groNews?: boolean };
	if (g.groNews || process.env.GRO_TEST === '1') return;
	g.groNews = true;
	const go = () => round().catch((e) => console.error('gro: reading the news failed', e));
	setTimeout(go, 10 * 60_000);
	setInterval(go, EVERY);
}
