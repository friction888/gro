// Bookmark icons, fetched once and kept (owner's call): Simple Icons first (free brand logos, one colour,
// so they take the palette's colours), then the site's own icon, then nothing and the letter is drawn.
// The copy lives in the same SQLite file as everything else, so a backup still covers it, and icons keep
// working offline. A site is asked again at most once a week.
//
// One copy per site (speed review, 2026-11-22): a Simple Icons logo is one colour, so it is kept once and painted in
// the colour asked for here; a site's own icon is the same in every colour. A new theme or tile colour therefore
// never sends a bookmark to the internet (it did: 3 406 kept icons for 448 sites, 0.6–17.5 s each).
import { db } from '#lib/server/db.js';
import { fetchBytes, fetchForModule } from '#lib/server/fetcher.js';
import { brandNames, iconsInPage, pickIcon, simpleIconUrl } from '#lib/modules/icons.js';

db.exec(`CREATE TABLE IF NOT EXISTS icons (
	key TEXT PRIMARY KEY,
	type TEXT NOT NULL,
	data BLOB NOT NULL,
	source TEXT NOT NULL,
	fetched_at TEXT NOT NULL
)`);

// Before 2026-11-22 an icon was kept per site, colour and light/dark (`site|colour|light`). Each site's newest
// copy is kept as `site|light` (`site|dark`), the rest dropped.
{
	const old = db.prepare(`SELECT key, fetched_at FROM icons WHERE key LIKE '%|%|%' ORDER BY fetched_at`).all() as { key: string }[];
	if (old.length)
		db.transaction(() => {
			const copy = db.prepare(`INSERT OR REPLACE INTO icons (key, type, data, source, fetched_at) SELECT ?, type, data, source, fetched_at FROM icons WHERE key = ?`);
			for (const { key } of old) {
				const [site, , mode] = key.split('|');
				copy.run(`${site}|${mode}`, key); // newest last, so it wins
			}
			db.prepare(`DELETE FROM icons WHERE key LIKE '%|%|%'`).run();
		})();
}

const WEEK = 7 * 24 * 60 * 60 * 1000;
const MAX_ICON = 200 * 1024;
type Row = { type: string; data: Buffer; source: string; fetched_at: string };
export type Icon = { type: string; data: Buffer; source: string };

/** One address as a picture; null when it is not one (an error page, nothing, or far too big). */
async function bytes(url: string): Promise<{ type: string; body: Buffer } | null> {
	const r = await fetchBytes(url, MAX_ICON, true);
	if (!r || r.status !== 200 || !r.body.length || r.type.startsWith('text/html')) return null;
	return { type: r.type, body: r.body };
}

/**
 * The icon for `site`, in `colour` when it comes from Simple Icons, and the version for dark tiles when the
 * site offers one. Null when the site has no usable icon.
 */
export async function iconFor(site: string, colour: string, dark: boolean): Promise<Icon | null> {
	const key = `${site}|${dark ? 'dark' : 'light'}`;
	const row = db.prepare('SELECT type, data, source, fetched_at FROM icons WHERE key = ?').get(key) as Row | undefined;
	// Kept: answered at once; once a week old, looked up again behind it, so opening a folder never waits on the internet.
	if (row && Date.now() - new Date(row.fetched_at).getTime() >= WEEK) void refresh(key, site, dark).catch(() => {});
	const icon = row ? (row.source === 'none' ? null : row) : await refresh(key, site, dark);
	return icon && painted(icon, colour);
}

/** A Simple Icons logo in `colour` (its one fill, on the <svg>); any other icon as it is. */
export function painted(icon: Icon, colour: string): Icon {
	if (!icon.source.startsWith('simple-icons:')) return icon;
	const svg = icon.data.toString('utf8').replace(/<svg\b[^>]*>/, (tag) => tag.replace(/\sfill="[^"]*"/, '').replace(/^<svg/, `<svg fill="#${colour}"`));
	return { ...icon, data: Buffer.from(svg) };
}

/** Look a site up and keep the answer; one look-up at a time per icon, however many tiles ask. */
const looking = new Map<string, Promise<Icon | null>>();
function refresh(key: string, site: string, dark: boolean): Promise<Icon | null> {
	const running = looking.get(key);
	if (running) return running;
	const next = (async () => {
		const row = db.prepare('SELECT type, data, source FROM icons WHERE key = ?').get(key) as Row | undefined;
		const found = await lookUp(site, dark);
		// Nothing found: keep the older copy rather than showing a letter where an icon used to be.
		const keep = found ?? (row && row.source !== 'none' ? row : null);
		db.prepare(
			`INSERT INTO icons (key, type, data, source, fetched_at) VALUES (?, ?, ?, ?, ?)
			 ON CONFLICT(key) DO UPDATE SET type = excluded.type, data = excluded.data, source = excluded.source, fetched_at = excluded.fetched_at`
		).run(key, keep?.type ?? '', keep?.data ?? Buffer.alloc(0), keep?.source ?? 'none', new Date().toISOString());
		return keep;
	})().finally(() => looking.delete(key));
	looking.set(key, next);
	return next;
}

async function lookUp(site: string, dark: boolean): Promise<Icon | null> {
	// 1. Simple Icons, by the brand name guessed from the address.
	for (const name of brandNames(site)) {
		const got = await bytes(simpleIconUrl(name, '000000')); // painted when asked for (`painted`)
		if (got?.type.includes('svg')) return { type: got.type, data: got.body, source: `simple-icons:${name}` };
	}
	// 2. The site's own: what its page declares, else the usual place.
	const page = await fetchForModule(`https://${site}/`, 0, true);
	if (page.status === 200) {
		const href = pickIcon(iconsInPage(page.body, `https://${site}/`), dark);
		const got = href ? await bytes(href) : null;
		if (got) return { type: got.type, data: got.body, source: href! };
	}
	const fallback = await bytes(`https://${site}/favicon.ico`);
	return fallback ? { type: fallback.type, data: fallback.body, source: 'favicon.ico' } : null;
}

