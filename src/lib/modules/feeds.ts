// News, once RSS Feed (owner's calls, 2026-10-05): headlines on topics, from the countries picked, newest first. A topic
// is a phrase that must stand whole in the headline (owner: "Manchester United" must not bring every headline
// with Manchester or United in it), or one of its other names (Man Utd), and none of its words to leave out.
// News comes from Google News's search feed (free, no key), one per topic and country; a feed address (a
// site's own RSS or Atom) can stand in for a topic and gives all its headlines. Fetched by gro's server
// (/api/data); read here, so it is the same everywhere. Pure TypeScript.
//
// A name that is also an ordinary phrase (owner: the band The National, not the National Guard) is searched
// in one kind of site only ("Search in": Music, Football, Tech…, a Google site: search): tested with music
// sites, every headline was the band's.

/** `in`: where it is searched: all news, or one of CATEGORIES (its sites only). */
export type Topic = { q: string; not?: string[]; in?: string };
/** `site`: the publisher's address (bbc.co.uk), for its icon. `related`: how many other outlets Google News lists
 * with it (a measure of how big the story is). `image`: the feed's own picture for it (Google News gives none; gro's
 * server finds the article's, cardpics.ts). */
export type Item = { title: string; link: string; source: string; site: string; time: number; topic: number; related?: number; image?: string };
export type Edition = { id: string; name: string; hl: string; lang: string };

/** Google News editions: a country and its language. */
export const EDITIONS: Edition[] = [
	{ id: 'AU', name: 'Australia', hl: 'en-AU', lang: 'en' },
	{ id: 'BR', name: 'Brazil', hl: 'pt-BR', lang: 'pt-419' },
	{ id: 'CA', name: 'Canada', hl: 'en-CA', lang: 'en' },
	{ id: 'DK', name: 'Denmark', hl: 'da', lang: 'da' },
	{ id: 'FI', name: 'Finland', hl: 'fi', lang: 'fi' },
	{ id: 'FR', name: 'France', hl: 'fr', lang: 'fr' },
	{ id: 'DE', name: 'Germany', hl: 'de', lang: 'de' },
	{ id: 'IN', name: 'India', hl: 'en-IN', lang: 'en' },
	{ id: 'IE', name: 'Ireland', hl: 'en-IE', lang: 'en' },
	{ id: 'IT', name: 'Italy', hl: 'it', lang: 'it' },
	{ id: 'JP', name: 'Japan', hl: 'ja', lang: 'ja' },
	{ id: 'NL', name: 'Netherlands', hl: 'nl', lang: 'nl' },
	{ id: 'NO', name: 'Norway', hl: 'no', lang: 'no' },
	{ id: 'ES', name: 'Spain', hl: 'es', lang: 'es' },
	{ id: 'SE', name: 'Sweden', hl: 'sv', lang: 'sv' },
	{ id: 'GB', name: 'United Kingdom', hl: 'en-GB', lang: 'en' },
	{ id: 'US', name: 'United States', hl: 'en-US', lang: 'en' }
];
export const edition = (id: string) => EDITIONS.find((e) => e.id === id);

/** Kinds of sites a topic can be searched in instead of all news (English and Swedish sites; owner, 2026-10-05). */
export const CATEGORIES: Record<string, { name: string; sites: string[] }> = {
	music: { name: 'Music', sites: ['pitchfork.com', 'nme.com', 'rollingstone.com', 'stereogum.com', 'billboard.com', 'consequence.net', 'brooklynvegan.com', 'loudersound.com', 'thequietus.com', 'clashmusic.com', 'diymag.com', 'uncut.co.uk', 'gaffa.se', 'nojesguiden.se'] },
	football: { name: 'Football', sites: ['goal.com', 'skysports.com', 'espn.com', 'theathletic.com', 'football365.com', 'fourfourtwo.com', 'fotbollskanalen.se', 'fotbolldirekt.se', 'svenskfotboll.se'] },
	sport: { name: 'Sport', sites: ['espn.com', 'skysports.com', 'eurosport.com', 'theathletic.com', 'cbssports.com', 'si.com', 'sportbladet.se', 'svt.se', 'expressen.se'] },
	tech: { name: 'Tech', sites: ['theverge.com', 'arstechnica.com', 'techcrunch.com', 'wired.com', 'engadget.com', 'tomshardware.com', '9to5mac.com', 'idg.se', 'feber.se', 'sweclockers.com'] },
	gaming: { name: 'Gaming', sites: ['ign.com', 'gamespot.com', 'polygon.com', 'kotaku.com', 'eurogamer.net', 'pcgamer.com', 'rockpapershotgun.com', 'gamesindustry.biz', 'fz.se'] },
	film: { name: 'Film and TV', sites: ['variety.com', 'hollywoodreporter.com', 'deadline.com', 'indiewire.com', 'empireonline.com', 'screenrant.com', 'collider.com', 'moviezine.se'] },
	science: { name: 'Science', sites: ['nature.com', 'newscientist.com', 'scientificamerican.com', 'sciencealert.com', 'phys.org', 'space.com', 'livescience.com', 'forskning.se'] },
	business: { name: 'Business', sites: ['reuters.com', 'bloomberg.com', 'ft.com', 'cnbc.com', 'wsj.com', 'economist.com', 'di.se', 'placera.se', 'breakit.se'] },
	politics: { name: 'Politics', sites: ['politico.com', 'politico.eu', 'thehill.com', 'axios.com', 'apnews.com', 'reuters.com', 'svt.se', 'dn.se', 'svd.se'] },
	culture: { name: 'Books and art', sites: ['theguardian.com', 'newyorker.com', 'lithub.com', 'artnews.com', 'hyperallergic.com', 'dn.se', 'svd.se', 'kulturnytt.se'] },
	food: { name: 'Food', sites: ['eater.com', 'bonappetit.com', 'seriouseats.com', 'foodandwine.com', 'koket.se', 'tasteline.com'] }
};

/** How far back headlines go (Edit: Week / Month / Year), in days. */
export const SPANS: Record<string, number> = { week: 7, month: 30, year: 365 };

export const REFRESH = 15 * 60 * 1000; // ms; the server keeps each answer this long too
/** Each topic gets at most PER_TOPIC, so a busy one (a football club) never pushes a quiet one (a band) out. */
const PER_TOPIC = 20;

/** A topic that is a web address is a feed of its own. */
export const isFeed = (q: string) => /^https?:\/\//i.test(q.trim());

/** The stored topics (a JSON list in the module's values), never throwing on bad data. */
export function readTopics(raw: unknown): Topic[] {
	try {
		const list = JSON.parse(String(raw || '[]'));
		return Array.isArray(list) ? list.filter((t) => typeof t?.q === 'string' && t.q.trim()) : [];
	} catch {
		return [];
	}
}
export const readCountries = (raw: unknown) => String(raw ?? '').split(',').filter((id) => edition(id));

/** Lower case without accents, so "Hakan" finds "Håkan" and the other way round. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The phrase stands whole in the text: its words in order, each a whole word ("United" never matches "Reunited"). */
export function has(text: string, phrase: string): boolean {
	const words = fold(phrase).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
	if (!words.length) return false;
	const gap = '[^\\p{L}\\p{N}]+';
	return new RegExp(`(?<![\\p{L}\\p{N}])${words.map(escapeRe).join(gap)}(?![\\p{L}\\p{N}])`, 'u').test(fold(text));
}

/** A headline belongs to the topic: the phrase in it, and no word to leave out. */
export function matches(title: string, t: Topic): boolean {
	if ((t.not ?? []).some((n) => has(title, n))) return false;
	return isFeed(t.q) || has(title, t.q);
}

/** Google News's search feed for a topic in one country, from the last `days` (a kind of site: Google ignores the
 * date there, so loadTopics drops older headlines itself). */
export function newsUrl(t: Topic, e: Edition, days = 7): string {
	const quote = (p: string) => `"${p.replace(/"/g, '').trim()}"`;
	const kind = CATEGORIES[t.in ?? ''];
	const sites = kind ? ` (${kind.sites.map((s) => `site:${s}`).join(' OR ')})` : '';
	const q = quote(t.q) + sites + (t.not ?? []).map((n) => ` -${quote(n)}`).join('') + ` when:${days}d`;
	const gl = e.id;
	return `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=${e.hl}&gl=${gl}&ceid=${gl}:${e.lang}`;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s: string) =>
	s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) =>
		e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTITIES[e.toLowerCase()] ?? m)
	);
/** Plain text from an element's content: CDATA unwrapped, entities decoded, tags dropped. */
const plain = (s = '') =>
	decode(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))
		.replace(/<[^>]*>/g, '')
		.replace(/\s+/g, ' ')
		.trim();
const inner = (xml: string, name: string) => xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))?.[1];

const hostOf = (url: string) => {
	try {
		return new URL(url).hostname.replace(/^www\./, '');
	} catch {
		return '';
	}
};

/** An item's picture as its feed gives it: a media thumbnail or picture, an image enclosure, or the first picture in its text. */
function imageOf(x: string): string {
	const src =
		x.match(/<media:thumbnail\b[^>]*\burl=["']([^"']+)["']/i)?.[1] ??
		x.match(/<media:content\b(?![^>]*\b(?:medium|type)=["'](?:video|audio))[^>]*\burl=["']([^"']+)["']/i)?.[1] ??
		x.match(/<enclosure\b(?=[^>]*\btype=["']image)[^>]*\burl=["']([^"']+)["']/i)?.[1] ??
		decode(x.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i)?.[1];
	const url = src ? decode(src) : '';
	return /^https?:\/\//i.test(url) ? url : '';
}

/** The headlines in an RSS or Atom feed, for topic number `topic`. Links are web addresses only. */
export function readFeed(xml: string, topic = 0): Item[] {
	const head = xml.split(/<(?:item|entry)[\s>]/i)[0] ?? '';
	const feedName = plain(inner(head, 'title'));
	return (xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? []).flatMap((x) => {
		const source = plain(inner(x, 'source')) || feedName;
		const sourceUrl = x.match(/<source\b[^>]*\burl=["']([^"']+)["']/i)?.[1];
		let title = plain(inner(x, 'title'));
		// Google News ends every headline with " - Source"; the source is shown on its own.
		if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -source.length - 3);
		const atom = x.match(/<link\b(?=[^>]*\brel=["']alternate["'])[^>]*\bhref=["']([^"']+)["']/i) ?? x.match(/<link\b(?![^>]*\brel=)[^>]*\bhref=["']([^"']+)["']/i);
		const link = decode(atom?.[1] ?? plain(inner(x, 'link')));
		const time = Date.parse(plain(inner(x, 'pubDate') ?? inner(x, 'published') ?? inner(x, 'updated') ?? inner(x, 'dc:date')));
		const site = hostOf(sourceUrl ? decode(sourceUrl) : link);
		const image = imageOf(x);
		const related = Math.max(0, (inner(x, 'description')?.match(/&lt;li&gt;|<li>/gi)?.length ?? 0) - 1);
		return title && /^https?:\/\//i.test(link) ? [{ title, link, source, site: site === 'news.google.com' ? '' : site, time: Number.isNaN(time) ? 0 : time, topic, ...(related && { related }), ...(image && { image }) }] : [];
	});
}

/**
 * Every topic in every country (a feed address once), fetched with `get` (the page asks gro's server), kept
 * when it matches its topic, the same headline or link only once (the list is keyed by link), newest first. `counts`: headlines per topic.
 */
export async function loadTopics(topics: Topic[], countries: string[], get: (url: string) => Promise<string>, days = 30, now = Date.now()) {
	const editions = countries.map(edition).filter((e): e is Edition => !!e);
	const asks = topics.flatMap((t, i) => (isFeed(t.q) ? [{ i, url: t.q.trim() }] : editions.map((e) => ({ i, url: newsUrl(t, e, days) }))));
	const since = now - days * 86_400_000;
	const answers = await Promise.allSettled(asks.map((a) => get(a.url)));
	const seen = new Set<string>();
	const items: Item[] = [];
	answers.forEach((a, k) => {
		if (a.status !== 'fulfilled') return;
		const i = asks[k]!.i;
		for (const item of readFeed(a.value, i)) {
			const key = fold(item.title);
			if (!matches(item.title, topics[i]!) || seen.has(key) || seen.has(item.link) || (item.time && item.time < since)) continue;
			seen.add(key).add(item.link);
			items.push(item);
		}
	});
	items.sort((a, b) => b.time - a.time);
	const kept = topics.flatMap((_, i) => items.filter((it) => it.topic === i).slice(0, PER_TOPIC)).sort((a, b) => b.time - a.time);
	const failed = answers.find((a): a is PromiseRejectedResult => a.status === 'rejected');
	return {
		items: kept,
		counts: topics.map((_, i) => items.filter((it) => it.topic === i).length),
		problem: !items.length && failed ? String(failed.reason?.message ?? failed.reason) : ''
	};
}

/** Short: "now", "12m", "3h", "2d" (Swedish: "nu", "12 min", "3 tim", "2 d"). */
export function short(time: number, now: number, locale = 'en-GB'): string {
	if (!time) return '';
	const min = Math.max(0, Math.round((now - time) / 60_000));
	const sv = locale === 'sv-SE';
	if (min < 1) return sv ? 'nu' : 'now';
	if (min < 60) return sv ? `${min} min` : `${min}m`;
	if (min < 1440) return sv ? `${Math.round(min / 60)} tim` : `${Math.round(min / 60)}h`;
	return sv ? `${Math.round(min / 1440)} d` : `${Math.round(min / 1440)}d`;
}

/** Which day group a headline is in, by calendar day where the page is: today, yesterday, this week, earlier. */
export function dayGroup(time: number, now: number): 'today' | 'yesterday' | 'week' | 'earlier' {
	const day = (t: number) => Math.floor((t - new Date(t).getTimezoneOffset() * 60_000) / 86_400_000);
	const back = day(now) - day(time || now);
	return back <= 0 ? 'today' : back === 1 ? 'yesterday' : back < 7 ? 'week' : 'earlier';
}

/** "2 h ago", "3 d ago" (or in Swedish), from a time and now. */
export function ago(time: number, now: number, locale = 'en-GB'): string {
	if (!time) return '';
	const min = Math.max(0, Math.round((now - time) / 60_000));
	const fmt = new Intl.RelativeTimeFormat(locale, { style: 'narrow', numeric: 'always' });
	return min < 60 ? fmt.format(-min, 'minute') : min < 1440 ? fmt.format(-Math.round(min / 60), 'hour') : fmt.format(-Math.round(min / 1440), 'day');
}

/** A topic's label on the tile: its phrase, or a feed's site. */
export const topicName = (t: Topic) => (isFeed(t.q) ? t.q.trim().replace(/^https?:\/\/(www\.)?/i, '').split('/')[0]! : t.q.trim());

/** Each topic's colour, from the palette by turns (like Network's Spiral), so it follows the theme. */
// --tile-accent on a tile, --accent in the Modules window.
// Accent is often Primary itself (Auto), so Primary comes last.
export const TOPIC_COLOURS = ['var(--tile-accent, var(--accent))', 'var(--secondary)', 'color-mix(in srgb, var(--primary) 50%, var(--secondary))', 'color-mix(in srgb, var(--tile-accent, var(--accent)) 55%, var(--text))', 'var(--primary)'];
export const topicColour = (i: number) => TOPIC_COLOURS[i % TOPIC_COLOURS.length]!;

/** The page's way to fetch a feed: through gro's server, which refuses what modules may not reach. */
export async function viaGro(url: string): Promise<string> {
	const res = await fetch(`/api/data?url=${encodeURIComponent(url)}&ttl=${REFRESH}`);
	const text = await res.text();
	if (!res.ok) throw new Error((() => { try { return JSON.parse(text).error; } catch { return ''; } })() || 'The feed could not be read.');
	return text;
}

// Kinds of news (owner's calls, 2026-10-14): ticked like topics. Each its own How much (everything new, or today's
// or the week's biggest, gro's server keeping the list, src/lib/server/news.ts), its own number for the biggest and
// its own countries (or the World, in English); with no countries of its own, the tile's News from. Good news is
// always the world's. Own topics and feeds always show everything.
// Music and Tabloid were kinds the first day (owner: "that's basically entertainment"); stored ones are passed over.
export type KindId = 'regular' | 'local' | 'good' | 'sports' | 'entertainment' | 'science' | 'tech' | 'business' | 'health' | 'gaming';
export const NEWS_KINDS: { id: KindId; name: string; sv: string }[] = [
	{ id: 'regular', name: 'News', sv: 'Nyheter' },
	{ id: 'local', name: 'Local', sv: 'Lokalt' },
	{ id: 'good', name: 'Good news', sv: 'Goda nyheter' },
	{ id: 'sports', name: 'Sports', sv: 'Sport' },
	{ id: 'entertainment', name: 'Entertainment', sv: 'Nöje' },
	{ id: 'science', name: 'Science', sv: 'Vetenskap' },
	{ id: 'tech', name: 'Tech', sv: 'Teknik' },
	{ id: 'business', name: 'Business', sv: 'Ekonomi' },
	{ id: 'health', name: 'Health', sv: 'Hälsa' },
	{ id: 'gaming', name: 'Gaming', sv: 'Spel' }
];
export type Amount = 'all' | 'day' | 'week';
export const AMOUNTS: [Amount, string][] = [['all', 'Everything new'], ['day', 'Today’s biggest'], ['week', 'Week’s biggest']];
/** Of each kind, when only the biggest are shown and no number was set. */
export const PER_KIND = 3;
/** "From" the world: international news in English. */
export const WORLD = 'WORLD';
/** A ticked kind: `from` its own countries (edition ids, or WORLD); empty: the tile's News from. `city`: Local's. */
export type Kind = { id: KindId; n: number; how: Amount; from: string[]; city?: string };

const isAmount = (v: unknown): v is Amount => v === 'all' || v === 'day' || v === 'week';
/** The ticked kinds, in NEWS_KINDS' order. Stored as `{"regular":{"n":5,"how":"week","from":["SE"]}}`; an older
 * bare number (`{"regular":5}`) is the number, with How much from the old `amount` for every kind. */
export function readKinds(raw: unknown, amount?: unknown): Kind[] {
	let o: Record<string, any> = {};
	try {
		o = JSON.parse(String(raw || '{}')) ?? {};
	} catch {
		// nothing ticked
	}
	return NEWS_KINDS.filter((k) => k.id in o).map((k) => {
		const v = typeof o[k.id] === 'object' && o[k.id] ? o[k.id] : { n: o[k.id] };
		const from = Array.isArray(v.from) ? v.from.filter((f: unknown) => f === WORLD || edition(String(f))) : [];
		const city = typeof v.city === 'string' ? v.city.trim().slice(0, 60) : '';
		return { id: k.id, n: Math.min(20, Math.max(1, Math.round(Number(v.n) || PER_KIND))), how: isAmount(v.how) ? v.how : isAmount(amount) ? amount : 'all', from: k.id === 'good' ? [WORLD] : from, ...(k.id === 'local' && { city }) };
	});
}
export const writeKinds = (kinds: Kind[]) =>
	JSON.stringify(Object.fromEntries(kinds.map((k) => [k.id, { n: k.n, how: k.how, ...(k.from.length && k.id !== 'good' && { from: k.from }), ...(k.city && { city: k.city }) }])));
export const kindName = (id: KindId, sv = false) => NEWS_KINDS.find((k) => k.id === id)![sv ? 'sv' : 'name'];
/** Where a kind's news comes from: its own countries, else the tile's. Local: its city, in the first country
 * ("SE:Göteborg"), none without a city. */
export function placesOf(k: Kind, countries: string[]): string[] {
	const places = k.from.length ? k.from : countries;
	if (k.id !== 'local') return places;
	const country = places.find((p) => p !== WORLD) ?? 'US';
	return k.city ? [`${country}:${k.city}`] : [];
}
export const placeName = (p: string) => (p === WORLD ? 'World' : (edition(p)?.name ?? p));
/** A place as sent (WORLD, "SE", or Local's "SE:Göteborg") is one gro knows. */
export const knownPlace = (p: string) => p === WORLD || !!edition(p.split(':')[0]!);

/** Live blogs: one page updated all day under a changing headline (DN Direkt), always on top, never one story. */
const LIVE = /^(?:DN|SvD|GP|HD|Expressen|Aftonbladet)?\s*Direkt\b|\blive:|\blive(?:\s+updates?|\s*blog|\s*-?\s*rapport)\b|\bsenaste nytt\b|\b(?:minut för minut|as it happened)\b/i;
export const isLive = (title: string) => LIVE.test(title);
/** A kind's headlines from one of its feeds, live blogs left out. */
export function readKindFeed(xml: string, _url: string, topic = 0): Item[] {
	return readFeed(xml, topic).filter((it) => !isLive(it.title));
}
const GOOD = ['https://www.goodnewsnetwork.org/feed/', 'https://www.positive.news/feed/', 'https://reasonstobecheerful.world/feed/'];
const US = { id: 'US', name: 'United States', hl: 'en-US', lang: 'en' };
const tail = (e: Edition) => `hl=${e.hl}&gl=${e.id}&ceid=${e.id}:${e.lang}`;
const section = (topic: string, e: Edition) => `https://news.google.com/rss/headlines/section/topic/${topic}?${tail(e)}`;

/** Google News's own sections for the kinds that have one. */
const SECTIONS: Partial<Record<KindId, string>> = { sports: 'SPORTS', entertainment: 'ENTERTAINMENT', science: 'SCIENCE', tech: 'TECHNOLOGY', business: 'BUSINESS', health: 'HEALTH' };

/** Where a kind's news comes from, for its places (edition ids, WORLD, or Local's "SE:Göteborg"): `key` names one list
 * for gro's count. */
export function kindSources(id: KindId, places: string[]): { key: string; url: string }[] {
	if (id === 'good') return GOOD.map((url) => ({ key: `good|${WORLD}`, url }));
	return places.flatMap((p) => {
		const [code, city] = p.split(':') as [string, string?];
		const world = code === WORLD;
		const e = world ? US : edition(code);
		if (!e) return [];
		const at = (urls: string[]) => urls.map((url) => ({ key: `${id}|${p}`, url }));
		if (SECTIONS[id]) return at(id === 'science' && world ? [section('SCIENCE', e), 'https://www.sciencealert.com/feed'] : [section(SECTIONS[id]!, e)]);
		switch (id) {
			case 'regular':
				return at([world ? section('WORLD', e) : `https://news.google.com/rss?${tail(e)}`]);
			case 'local':
				return city ? at([`https://news.google.com/rss/headlines/section/geo/${encodeURIComponent(city)}?${tail(e)}`]) : [];
			case 'gaming': {
				const sites = `(${CATEGORIES.gaming!.sites.map((s) => `site:${s}`).join(' OR ')}) when:2d`;
				return at([`https://news.google.com/rss/search?q=${encodeURIComponent(sites)}&${tail(e)}`]);
			}
			default:
				return [];
		}
	});
}

/** How big a story looks in one reading of a list: higher up, and more outlets on it, count more. */
export const points = (position: number, total: number, related = 0) => Math.max(1, total - position) + 2 * related;

/** Everything new of these kinds (How much: Everything new), as items numbered from `first`, in the kinds' order. */
export async function loadKinds(kinds: { id: KindId; places: string[] }[], get: (url: string) => Promise<string>, first: number[], days = 7, now = Date.now()) {
	const since = now - days * 86_400_000;
	const lists = await Promise.all(
		kinds.map(async (k, j) => {
			const sources = kindSources(k.id, k.places);
			const got = await Promise.allSettled(sources.map((s) => get(s.url)));
			return got.flatMap((g, i) => (g.status === 'fulfilled' ? readKindFeed(g.value, sources[i]!.url, first[j]) : [])).filter((it) => !it.time || it.time >= since);
		})
	);
	return lists.map((l) => l.sort((a, b) => b.time - a.time).slice(0, PER_TOPIC));
}

/** Each story once (by link and by headline), the first one kept. */
export function once<T extends Item>(items: T[]): T[] {
	const seen = new Set<string>();
	return items.filter((it) => {
		const key = fold(it.title);
		if (seen.has(key) || seen.has(it.link)) return false;
		seen.add(key).add(it.link);
		return true;
	});
}
/** Items from several lists once each, newest first. */
export const mix = (lists: Item[][]): Item[] => once(lists.flat()).sort((a, b) => b.time - a.time);

