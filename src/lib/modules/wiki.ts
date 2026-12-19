// Wikipedia (owner's calls, 2026-10-14; Wikipedia.svelte): search, read a whole article in a gro window (its
// opening section in the tile until 2026-10-15), a link to it on Wikipedia; a few random articles as cards when nothing is searched, so the tile is
// never empty. Wikipedia's own free API (no key), through gro's server (/api/data). Pure.

export type Page = { title: string; description: string; extract: string; thumb: string; url: string };

export const LANGUAGES: [code: string, name: string][] = [
	['en', 'English'], ['sv', 'Swedish'], ['no', 'Norwegian'], ['da', 'Danish'], ['fi', 'Finnish'], ['de', 'German'],
	['fr', 'French'], ['es', 'Spanish'], ['it', 'Italian'], ['nl', 'Dutch']
];
export const CARDS = 6;

const api = (lang: string, more: string, pic = 400, intro = true) =>
	`https://${LANGUAGES.some(([c]) => c === lang) ? lang : 'en'}.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=extracts|pageimages|description|info&inprop=url${intro ? '&exintro=1' : '&exsectionformat=wiki'}&explaintext=1&piprop=thumbnail&pithumbsize=${pic}${more}`;

/** Random articles, more than shown: the ones with a picture and a real opening are kept (`seed` makes each ask new). */
export const randomUrl = (lang: string, seed: number) => api(lang, `&generator=random&grnnamespace=0&grnlimit=20&exsentences=3&gro=${seed}`);
export const searchUrl = (lang: string, q: string) => api(lang, `&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=8&exsentences=2`, 160);
/** One whole article, as plain text with its headings as == Heading == (a redirect followed: "Goteborg" gives Göteborg). */
export const pageUrl = (lang: string, title: string) => api(lang, `&redirects=1&titles=${encodeURIComponent(title)}`, 960, false);

/** The pages in an answer, in the order Wikipedia ranked them (a search's `index`). */
export function readPages(json: any): Page[] {
	const pages: any[] = Array.isArray(json?.query?.pages) ? json.query.pages : [];
	return pages
		.filter((p) => p && !p.missing && typeof p.title === 'string')
		.sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
		.map((p) => ({ title: p.title, description: String(p.description ?? ''), extract: String(p.extract ?? '').trim(), thumb: String(p.thumbnail?.source ?? ''), url: String(p.fullurl ?? '') }));
}

/** Random ones worth a card: a picture and an opening of some length first, then the rest; at most `n`. */
export const goodOnes = (pages: Page[], n = CARDS) =>
	[...pages.filter((p) => p.thumb && p.extract.length > 120), ...pages.filter((p) => !(p.thumb && p.extract.length > 120))].slice(0, n);

/** The opening section as paragraphs. */
export const paragraphs = (extract: string) => extract.split(/\n+/).map((p) => p.trim()).filter(Boolean);

export type Block = { kind: 'h'; level: 2 | 3 | 4; text: string } | { kind: 'p'; text: string };
/** Where an article's reading ends: the lists after it (references, links), in the languages offered. */
const END = /^(references|notes|see also|external links|further reading|bibliography|sources|citations|footnotes|referenser|noter|källor|se även|externa länkar|referanser|kilder|se også|eksterne lenker|eksterne henvisninger|lähteet|viitteet|aiheesta muualla|katso myös|einzelnachweise|literatur|weblinks|siehe auch|références|notes et références|voir aussi|liens externes|referencias|véase también|enlaces externos|note|bibliografia|voci correlate|collegamenti esterni|referenties|zie ook|externe links|bronnen)$/i;

/** A whole article (`pageUrl`'s text) as headings and paragraphs to read: up to the references and links, empty
 * sections left out. */
export function blocks(extract: string): Block[] {
	const out: Block[] = [];
	for (const raw of extract.split(/\n+/)) {
		const line = raw.trim();
		if (!line) continue;
		const h = /^(={2,})\s*(.+?)\s*=+$/.exec(line);
		if (!h) {
			out.push({ kind: 'p', text: line });
			continue;
		}
		const level = Math.min(4, h[1]!.length) as 2 | 3 | 4;
		if (level === 2 && END.test(h[2]!)) break;
		while (out.length && out.at(-1)!.kind === 'h' && (out.at(-1) as { level: number }).level >= level) out.pop(); // a heading with nothing under it
		out.push({ kind: 'h', level, text: h[2]! });
	}
	while (out.length && out.at(-1)!.kind === 'h') out.pop();
	return out;
}
