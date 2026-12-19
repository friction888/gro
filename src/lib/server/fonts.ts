// Google Fonts for the Font pairing tester (owner, 2026-10-07): fetched by gro's server and kept in the SQLite
// file, so the browser never calls Google, and a font once used works offline. Only fonts on gro's list
// (src/lib/modules/fontlist.ts), and only files from fonts.gstatic.com. The Latin letters only (å, ä, ö in them).
import { db } from '#lib/server/db.js';
import { fetchBytes } from '#lib/server/fetcher.js';
import { FONT_NAMES } from '#lib/modules/fontlist.js';

db.exec(`CREATE TABLE IF NOT EXISTS fonts (
	key TEXT PRIMARY KEY,
	type TEXT NOT NULL,
	data BLOB NOT NULL,
	fetched_at TEXT NOT NULL
)`);

// Google sends the small woff2 files only to browsers it knows.
const BROWSER = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const MAX_FONT = 2 * 1024 * 1024;
const GSTATIC = 'https://fonts.gstatic.com/';

const kept = (key: string) => db.prepare('SELECT type, data FROM fonts WHERE key = ?').get(key) as { type: string; data: Buffer } | undefined;
const keep = (key: string, type: string, data: Buffer) =>
	db.prepare('INSERT OR REPLACE INTO fonts (key, type, data, fetched_at) VALUES (?, ?, ?, ?)').run(key, type, data, new Date().toISOString());

/** Google's stylesheet for `family`, its Latin part only, its files pointing at gro (/api/fonts/file). */
export function latinOnly(css: string): string {
	return css
		.split(/(?=\/\* [a-z-]+ \*\/)/)
		.filter((block) => block.startsWith('/* latin */'))
		.join('')
		.replace(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g, (_, u: string) => `url(/api/fonts/file?u=${encodeURIComponent(u)})`);
}

/** The stylesheet for a font on the list, every weight it has (Google leaves out the ones it does not); null
 * when not on the list or Google cannot be reached the first time. */
export async function fontCss(family: string): Promise<string | null> {
	if (!FONT_NAMES.includes(family)) return null;
	const row = kept(`css-all:${family}`); // `css:` held regular and bold only (before weights, 2026-10-08)
	if (row) return row.data.toString();
	try {
		const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:wght@100;200;300;400;500;600;700;800;900&display=swap`;
		const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { 'user-agent': BROWSER } });
		if (!res.ok) return null;
		const css = latinOnly(await res.text());
		if (!css) return null;
		keep(`css-all:${family}`, 'text/css', Buffer.from(css));
		return css;
	} catch {
		return null;
	}
}

/** A font file from fonts.gstatic.com, kept once fetched; null for any other address. */
export async function fontFile(url: string): Promise<{ type: string; data: Buffer } | null> {
	if (!url.startsWith(GSTATIC)) return null;
	const row = kept(`file:${url}`);
	if (row) return row;
	const r = await fetchBytes(url, MAX_FONT);
	if (!r || r.status !== 200 || !r.body.length) return null;
	const type = r.type.startsWith('font/') ? r.type : 'font/woff2';
	keep(`file:${url}`, type, r.body);
	return { type, data: r.body };
}
