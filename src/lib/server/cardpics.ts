// News cards' small pictures (owner, 2026-10-19): a card whose feed gives no picture (Google News never does) gets its
// article's own (og:image), found by gro's server in the background, one at a time and slowly: a Google News link
// needs Google asked for the real address first, and Google blocks gro for an hour when asked too often (which also
// stops the reader). Remembered for 30 days, a link with no picture too (''), so nothing is asked twice.
import { db } from '#lib/server/db.js';
import { articleImage, asksGoogle, googleBlocked } from '#lib/server/reader.js';

db.exec('CREATE TABLE IF NOT EXISTS news_pictures (link TEXT PRIMARY KEY, image TEXT NOT NULL, at INTEGER NOT NULL)');

// ponytail: Google's limit is unknown (about 20 quick asks got gro blocked, 2026-10-14); slower if it blocks again.
const GOOGLE_GAP = 30_000;
const SITE_GAP = 1_000;
const KEEP = 30 * 86_400_000;
const LONGEST = 300;

const waiting: string[] = [];
let busy = false;
let resume: ReturnType<typeof setTimeout> | undefined;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The pictures known for these links (a full address, or '' for none); the others are queued. `waiting`: how many of
 * these are still to be looked for. */
export function cardPictures(links: string[]): { pictures: Record<string, string>; waiting: number } {
	const known = db.prepare('SELECT image FROM news_pictures WHERE link = ?');
	const pictures: Record<string, string> = {};
	let left = 0;
	for (const link of links) {
		const row = known.get(link) as { image: string } | undefined;
		if (row) pictures[link] = row.image;
		else {
			left++;
			if (!waiting.includes(link) && waiting.length < LONGEST) waiting.push(link);
		}
	}
	void work();
	return { pictures, waiting: left };
}

async function work() {
	if (busy) return;
	busy = true;
	try {
		const put = db.prepare('INSERT OR REPLACE INTO news_pictures (link, image, at) VALUES (?, ?, ?)');
		db.prepare('DELETE FROM news_pictures WHERE at < ?').run(Date.now() - KEEP);
		while (waiting.length) {
			const link = waiting[0]!;
			const google = asksGoogle(link);
			if (google && googleBlocked()) {
				clearTimeout(resume);
				resume = setTimeout(work, 3600_000); // Google said no: try again in an hour, still in order
				return;
			}
			let image = '';
			try {
				image = await articleImage(link);
			} catch {
				if (google && googleBlocked()) continue; // it stays waiting; the loop's top waits the hour
			}
			waiting.shift();
			put.run(link, image, Date.now());
			await sleep(google ? GOOGLE_GAP : SITE_GAP);
		}
	} finally {
		busy = false;
	}
}
