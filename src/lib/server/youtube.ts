// YouTube, gro's side (owner's calls, 2026-10-14; rules in src/lib/modules/youtube.ts): finding a channel and the
// pictures. YouTube's pages are bigger than the module fetcher reads (512 KB), so this reads them itself, from
// youtube.com only, with the cookie that skips the "before you continue" page shown in Europe. The videos
// themselves come through the module fetcher (/api/data), as any feed.
import { channelPage, isAvatar, isVideoId, readChannelPage, readChannels, readLength, readSearch, type Channel } from '#lib/modules/youtube.js';
import { db } from '#lib/server/db.js';

// The owner's channels, kept apart from any YouTube tile (owner, 2026-10-14): a new tile starts with them, so
// deleting the tile does not lose them. One list for every dashboard.
db.exec(`CREATE TABLE IF NOT EXISTS youtube (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
export const savedChannels = (): Channel[] => readChannels((db.prepare(`SELECT value FROM youtube WHERE key = 'channels'`).get() as { value: string } | undefined)?.value);
export const saveChannels = (list: unknown) =>
	db.prepare(`INSERT INTO youtube (key, value) VALUES ('channels', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(JSON.stringify(readChannels(JSON.stringify(list))));

const HEADERS = { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36', 'accept-language': 'en', cookie: 'SOCS=CAI' };
const TIMEOUT = 10_000;

/** The channels for a name, @handle or link. */
export async function findChannels(typed: string): Promise<Channel[]> {
	if (!typed.trim()) return [];
	const url = channelPage(typed);
	const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT) });
	if (!res.ok) return [];
	const html = await res.text();
	return url.includes('/results?') ? readSearch(html) : readChannelPage(html);
}

const pictures = new Map<string, { type: string; body: Buffer }>();

/** A video's thumbnail (by id) or a channel's picture (its address on YouTube's picture servers), kept in memory. */
export async function picture(url: string): Promise<{ type: string; body: Buffer } | null> {
	if (!/^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\/mqdefault\.jpg$/.test(url) && !isAvatar(url)) return null;
	const hit = pictures.get(url);
	if (hit) return hit;
	try {
		const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
		if (!res.ok || !res.headers.get('content-type')?.startsWith('image/')) return null;
		const got = { type: res.headers.get('content-type')!, body: Buffer.from(await res.arrayBuffer()) };
		if (pictures.size >= 300) pictures.delete(pictures.keys().next().value!); // ponytail: a plain map, ~10 MB at most
		pictures.set(url, got);
		return got;
	} catch {
		return null;
	}
}

// Videos' lengths (owner, 2026-10-27): not in the channel feeds, so read once from each video's watch page and kept
// for good (a length never changes). Slowly, one page every 2 seconds, so YouTube is not asked too much at once; a
// tile asks again later for the ones still on their way.
const known = (ids: string[]) =>
	Object.fromEntries(
		(db.prepare(`SELECT key, value FROM youtube WHERE key IN (${ids.map(() => '?').join(',')})`).all(...ids.map((id) => `len:${id}`)) as { key: string; value: string }[]).map((r) => [r.key.slice(4), Number(r.value)])
	);
const queue: string[] = [];
let working = false;
async function work() {
	if (working) return;
	working = true;
	while (queue.length) {
		const id = queue.shift()!;
		try {
			const res = await fetch(`https://www.youtube.com/watch?v=${id}`, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT) });
			if (res.status === 429) break; // asked too much: stop for now, the next tile's question starts again
			const s = res.ok ? readLength(await res.text()) : null;
			if (s != null) db.prepare(`INSERT OR REPLACE INTO youtube (key, value) VALUES (?, ?)`).run(`len:${id}`, String(s));
		} catch {
			// not this time
		}
		await new Promise((r) => setTimeout(r, 2000));
	}
	queue.length = 0;
	working = false;
}

/** The lengths already known (seconds, by id); the others are looked up in the background. */
export function lengths(ids: string[]): Record<string, number> {
	const valid = [...new Set(ids.filter(isVideoId))].slice(0, 60);
	if (!valid.length) return {};
	const have = known(valid);
	for (const id of valid) if (!(id in have) && !queue.includes(id)) queue.push(id);
	work();
	return have;
}
