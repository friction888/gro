// News's reader (owner's calls, 2026-10-14): an article read in a gro window instead of on its site. Most news
// sites refuse to be shown inside another page, so gro's server fetches the article and keeps only its text and
// pictures (Firefox's reader view, @mozilla/readability, on a page read by linkedom), made safe: only plain article
// tags, links out, pictures through gro. A Google News link is a detour: its real address is asked of Google first
// (its own page's signature, then the address; can break if Google changes it, and Google limits how often it is
// asked: gro then waits an hour). Paywalled sites give their free
// opening only. Same address rules as module fetches; kept an hour.
import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import { outFetch, readCapped, refuse } from '#lib/server/fetcher.js';

export type Article = { url: string; title: string; site: string; byline: string; published: string; image: string; html: string; words: number };

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const TIMEOUT = 10_000;
const MAX = 4 * 1024 * 1024;

const get = (url: string, init: RequestInit = {}) => outFetch(url, { signal: AbortSignal.timeout(TIMEOUT), ...init, headers: { 'user-agent': UA, 'accept-language': 'sv,en;q=0.8', ...init.headers } });

export const isGoogleNews = (url: string) => /^https:\/\/news\.google\.com\/(rss\/)?articles\//.test(url);

/** Google limits how often it is asked (a "429, unusual traffic" page); while it does, gro does not ask again for an
 * hour, which would only make the block last longer. */
let blockedUntil = 0;
const BLOCKED = 'Google News is not saying where this article is right now (it limits how often gro may ask; try again in an hour).';
const addresses = new Map<string, string>();

/** Google is refusing gro right now. */
export const googleBlocked = () => Date.now() < blockedUntil;
/** Finding this link's real address means asking Google (a Google News link not asked before). */
export const asksGoogle = (url: string) => isGoogleNews(url) && !addresses.has(new URL(url).pathname.split('/').pop()!);

/** A Google News article's real address. */
export async function realAddress(url: string): Promise<string> {
	const id = new URL(url).pathname.split('/').pop()!;
	if (addresses.has(id)) return addresses.get(id)!;
	if (Date.now() < blockedUntil) throw new Error(BLOCKED);
	const res = await get(`https://news.google.com/articles/${id}`, { headers: { cookie: 'SOCS=CAI' } });
	if (res.status === 429 || res.url.includes('/sorry/')) {
		blockedUntil = Date.now() + 3600_000;
		throw new Error(BLOCKED);
	}
	const page = (await readCapped(res, MAX)).bytes.toString('utf8');
	const sg = page.match(/data-n-a-sg="([^"]+)"/)?.[1];
	const ts = page.match(/data-n-a-ts="([^"]+)"/)?.[1];
	if (!sg || !ts) throw new Error('Google News did not give the article’s address.');
	const req = [[['Fbv4je', `["garturlreq",[["X","X",["X","X"],null,null,1,1,"US:en",null,1,null,null,null,null,null,0,1],"X","X",1,[1,1,1],1,1,null,0,0,null,0],"${id}",${ts},"${sg}"]`, null, 'generic']]];
	const answer = await get('https://news.google.com/_/DotsSplashUi/data/batchexecute', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body: 'f.req=' + encodeURIComponent(JSON.stringify(req)) });
	if (answer.status === 429) {
		blockedUntil = Date.now() + 3600_000;
		throw new Error(BLOCKED);
	}
	const real = (await answer.text()).match(/garturlres\\",\\"([^"\\]+)/)?.[1];
	if (!real) throw new Error('Google News did not give the article’s address.');
	if (addresses.size >= 500) addresses.delete(addresses.keys().next().value!);
	addresses.set(id, real);
	return real;
}

/** Tags kept from an article; everything else is unwrapped (its text kept) or, for these, dropped whole. */
const KEEP = new Set(['P', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'FIGURE', 'FIGCAPTION', 'IMG', 'A', 'STRONG', 'EM', 'B', 'I', 'BR', 'SPAN', 'PICTURE']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'SVG', 'NOSCRIPT', 'VIDEO', 'AUDIO', 'SOURCE', 'LINK', 'META']);
/** A picture's address through gro (pictures from the article's site are fetched by gro, not the page). */
export const picture = (src: string) => `/api/reader?img=${encodeURIComponent(src)}`;

/** Article HTML made safe: only KEEP tags, no attributes but a link's address (https, opening a new tab) and a
 * picture's (through gro). Exported for the tests. */
export function clean(html: string, base: string): string {
	const { document } = parseHTML(`<!doctype html><html><body><div id="r">${html}</div></body></html>`);
	const root = document.getElementById('r')!;
	const abs = (u: string | null) => {
		try {
			const a = new URL(u ?? '', base);
			return a.protocol === 'https:' || a.protocol === 'http:' ? a.href : '';
		} catch {
			return '';
		}
	};
	const walk = (el: Element) => {
		for (const child of [...el.children]) {
			if (DROP.has(child.tagName)) {
				child.remove();
				continue;
			}
			walk(child);
			if (!KEEP.has(child.tagName)) {
				child.replaceWith(...child.childNodes);
				continue;
			}
			const href = child.tagName === 'A' ? abs(child.getAttribute('href')) : '';
			const src = child.tagName === 'IMG' ? abs(child.getAttribute('src') || child.getAttribute('data-src')) : '';
			for (const a of [...child.attributes]) child.removeAttribute(a.name);
			if (child.tagName === 'A') {
				if (!href) child.replaceWith(...child.childNodes);
				else (child.setAttribute('href', href), child.setAttribute('target', '_blank'), child.setAttribute('rel', 'noreferrer'));
			}
			if (child.tagName === 'IMG') {
				if (!src || refuse(src)) child.remove();
				else (child.setAttribute('src', picture(src)), child.setAttribute('alt', ''), child.setAttribute('loading', 'lazy'));
			}
		}
	};
	walk(root);
	return root.innerHTML.replace(/<p>\s*<\/p>/g, '');
}

/** A page's own picture for sharing (og:image, else twitter:image), as written. */
export function metaImage(html: string): string {
	const { document } = parseHTML(html);
	const meta = (p: string) => document.querySelector(`meta[property="${p}"], meta[name="${p}"]`)?.getAttribute('content')?.trim() ?? '';
	return meta('og:image') || meta('og:image:url') || meta('twitter:image');
}

/** The picture of the article at `link` (a Google News link or the site's own), a full address; '' for none. */
export async function articleImage(link: string): Promise<string> {
	const url = isGoogleNews(link) ? await realAddress(link) : link;
	if (refuse(url)) return '';
	const res = await get(url);
	if (!res.ok || !res.headers.get('content-type')?.includes('html')) return '';
	const src = metaImage((await readCapped(res, MAX)).bytes.toString('utf8').split(/<\/head>/i)[0]!);
	if (!src) return '';
	const abs = new URL(src, res.url || url);
	return /^https?:$/.test(abs.protocol) && !refuse(abs.href) ? abs.href : '';
}

const kept = new Map<string, { at: number; article: Article }>();

/** The article at `link` (a Google News link or the site's own), read. */
export async function readArticle(link: string): Promise<Article> {
	const hit = kept.get(link);
	if (hit && Date.now() - hit.at < 3600_000) return hit.article;
	const url = isGoogleNews(link) ? await realAddress(link) : link;
	if (refuse(url)) throw new Error('That address cannot be read.');
	const res = await get(url);
	if (!res.ok) throw new Error(`The site answered ${res.status}.`);
	if (!res.headers.get('content-type')?.includes('html')) throw new Error('That is not an article page.');
	const html = (await readCapped(res, MAX)).bytes.toString('utf8');
	const { document } = parseHTML(html);
	const meta = (p: string) => document.querySelector(`meta[property="${p}"], meta[name="${p}"]`)?.getAttribute('content') ?? '';
	const image = meta('og:image');
	const found = new Readability(document as unknown as Document).parse();
	if (!found?.content || (found.textContent ?? '').trim().length < 200) throw new Error('This page has no article gro can read.');
	const article: Article = {
		url: res.url || url,
		title: found.title || meta('og:title'),
		site: found.siteName || meta('og:site_name') || new URL(url).hostname.replace(/^www\./, ''),
		byline: (found.byline ?? '').trim().slice(0, 120),
		published: found.publishedTime || meta('article:published_time'),
		image: image && !refuse(new URL(image, url).href) ? picture(new URL(image, url).href) : '',
		html: clean(found.content, url),
		words: (found.textContent ?? '').trim().split(/\s+/).length
	};
	if (kept.size >= 100) kept.delete(kept.keys().next().value!); // ponytail: a plain map, one person's reading
	kept.set(link, { at: Date.now(), article });
	return article;
}
