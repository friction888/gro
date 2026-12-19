import { describe, expect, it } from 'vitest';
import { ago, dayGroup, short, edition, topicName, has, isFeed, loadTopics, matches, newsUrl, readCountries, readFeed, readTopics, readKinds, writeKinds, kindSources, readKindFeed, points, mix, placesOf } from './feeds';

const rss = (titles: [string, string, string?][]) =>
	`<?xml version="1.0"?><rss><channel><title>"Manchester United" - Google News</title>${titles
		.map(([t, s, d]) => `<item><title>${t} - ${s}</title><link>https://news.google.com/rss/articles/${encodeURIComponent(t)}</link><pubDate>${d ?? 'Sat, 03 Oct 2026 15:31:38 GMT'}</pubDate><source url="https://www.${s.toLowerCase()}.com">${s}</source></item>`)
		.join('')}</channel></rss>`;

describe('feeds', () => {
	it('matches the whole phrase only (the owner\'s Manchester United problem)', () => {
		const mu = { q: 'Manchester United' };
		expect(matches('Manchester United 2-1 Chelsea', mu)).toBe(true);
		expect(matches("Manchester United's new striker", mu)).toBe(true);
		expect(matches('Manchester United-spelaren skadad', mu)).toBe(true);
		expect(matches('Visit Manchester this autumn', mu)).toBe(false);
		expect(matches('United Airlines strike in Manchester', mu)).toBe(false);
		expect(matches('Reunited in Manchester', mu)).toBe(false);
		expect(has('Håkan Hellström släpper skiva', 'Hakan Hellstrom')).toBe(true);
	});

	it('leaves out words', () => {
		const mu = { q: 'Manchester United', not: ['women'] };
		expect(matches('Manchester United sign new striker', mu)).toBe(true);
		expect(matches('Manchester United women beat Liverpool', mu)).toBe(false);
		expect(matches('Anything at all', { q: 'https://example.com/rss', not: ['ad'] })).toBe(true);
		expect(matches('An ad for you', { q: 'https://example.com/rss', not: ['ad'] })).toBe(false);
	});

	it('asks Google News for the phrases in quotes, per country', () => {
		const url = newsUrl({ q: 'Manchester United', not: ['WSL'] }, edition('SE')!);
		expect(url.startsWith('https://news.google.com/rss/search?q=')).toBe(true);
		expect(decodeURIComponent(url)).toContain('q="Manchester United" -"WSL" when:7d&hl=sv&gl=SE&ceid=SE:sv');
		// The band, not the National Guard: searched in music sites only; football in football sites.
		const band = decodeURIComponent(newsUrl({ q: 'The National', in: 'music' }, edition('US')!, 30));
		expect(band).toContain('q="The National" (site:pitchfork.com OR site:nme.com OR ');
		expect(band).toContain('site:gaffa.se OR site:nojesguiden.se) when:30d&hl=en-US');
		expect(decodeURIComponent(newsUrl({ q: 'IFK Göteborg', in: 'football' }, edition('SE')!))).toContain('"IFK Göteborg" (site:goal.com OR ');
		expect(isFeed(' https://pitchfork.com/feed/feed-news/rss')).toBe(true);
		expect(isFeed('Pitchfork')).toBe(false);
	});

	it('reads RSS (source split off the headline) and Atom', () => {
		const items = readFeed(rss([['Amorim: &quot;We need patience&quot;', 'BBC']]), 2);
		expect(items).toEqual([{ title: 'Amorim: "We need patience"', link: expect.stringMatching(/^https:\/\/news\.google\.com\//), source: 'BBC', site: 'bbc.com', time: Date.parse('2026-10-03T15:31:38Z'), topic: 2 }]);
		const atom = `<feed><title>Blog</title><entry><title type="html"><![CDATA[New <b>album</b>]]></title><link rel="alternate" href="https://blog.example/a?x=1&amp;y=2"/><updated>2026-10-04T10:00:00Z</updated></entry><entry><title>Bad link</title><link href="javascript:alert(1)"/></entry></feed>`;
		expect(readFeed(atom)).toEqual([{ title: 'New album', link: 'https://blog.example/a?x=1&y=2', source: 'Blog', site: 'blog.example', time: Date.parse('2026-10-04T10:00:00Z'), topic: 0 }]);
	});

	it('loads every topic in every country, keeps matches once, newest first', async () => {
		const asked: string[] = [];
		const got = await loadTopics([{ q: 'Manchester United' }, { q: 'https://broken.example/rss' }], ['SE', 'GB'], async (url) => {
			asked.push(url);
			if (url.includes('broken')) throw new Error('The site could not be reached.');
			return url.includes('gl=SE')
				? rss([['Manchester United vann', 'Expressen', 'Sun, 04 Oct 2026 10:00:00 GMT'], ['Visselblåsaren hotad', 'Aftonbladet']])
				: rss([['Manchester United 2-1 Chelsea', 'BBC'], ['Manchester United vann', 'Other'], ['Manchester United in 2024', 'Old', 'Mon, 01 Jan 2024 10:00:00 GMT']]);
		}, 30, Date.parse('2026-10-05T12:00:00Z'));
		expect(asked).toHaveLength(3);
		expect(got.items.map((i) => i.title)).toEqual(['Manchester United vann', 'Manchester United 2-1 Chelsea']);
		expect(got.counts).toEqual([2, 0]);
		expect(got.problem).toBe('');
	});

	it('keeps a link once, even under two headlines (Google News, 2026-10-11: two cards with one key stopped the page)', async () => {
		const item = (t: string) => `<item><title>${t} - BBC</title><link>https://news.google.com/rss/articles/same</link><source url="https://www.bbc.com">BBC</source></item>`;
		const got = await loadTopics([{ q: 'Manchester United' }], ['GB'], async () => `<rss><channel>${item('Manchester United win')}${item('Manchester United win again')}</channel></rss>`);
		expect(got.items.map((i) => i.title)).toEqual(['Manchester United win']);
	});

	it('reads stored settings safely and says how long ago', () => {
		expect(readTopics('not json')).toEqual([]);
		expect(readTopics(JSON.stringify([{ q: 'F1' }, { q: ' ' }, {}]))).toEqual([{ q: 'F1' }]);
		expect(readCountries('SE,XX,GB')).toEqual(['SE', 'GB']);
		expect(topicName({ q: ' Manchester United ' })).toBe('Manchester United');
		expect(topicName({ q: 'https://www.pitchfork.com/rss/news' })).toBe('pitchfork.com');
		const now = Date.parse('2026-10-05T12:00:00Z');
		expect(ago(now - 5 * 60_000, now)).toBe('5 min ago');
		expect(ago(now - 3 * 3600_000, now)).toBe('3 hr ago');
		expect(ago(now - 2 * 86400_000, now)).toBe('2 days ago');
		expect([short(now, now), short(now - 12 * 60_000, now), short(now - 3 * 3600_000, now), short(now - 2 * 86400_000, now)]).toEqual(['now', '12m', '3h', '2d']);
		expect(short(now - 3 * 3600_000, now, 'sv-SE')).toBe('3 tim');
		expect(dayGroup(now - 60_000, now)).toBe('today');
		expect(dayGroup(now - 86400_000, now)).toBe('yesterday');
		expect(dayGroup(now - 3 * 86400_000, now)).toBe('week');
		expect(dayGroup(now - 20 * 86400_000, now)).toBe('earlier');
	});
	it('ticks kinds, each with its own number, How much and countries; reads the older bare numbers too', () => {
		expect(readKinds('{"sports":{"n":1,"how":"day","from":["GB","XX"]},"regular":{"n":"5"},"good":{"n":99,"from":["SE"]}}')).toEqual([
			{ id: 'regular', n: 5, how: 'all', from: [] },
			{ id: 'good', n: 20, how: 'all', from: ['WORLD'] },
			{ id: 'sports', n: 1, how: 'day', from: ['GB'] }
		]);
		expect(readKinds('{"regular":4}', 'week')).toEqual([{ id: 'regular', n: 4, how: 'week', from: [] }]);
		expect(readKinds('nonsense')).toEqual([]);
		expect(JSON.parse(writeKinds(readKinds('{"science":{"n":2,"how":"week","from":["WORLD"]},"good":{"n":3}}')))).toEqual({ good: { n: 3, how: 'all' }, science: { n: 2, how: 'week', from: ['WORLD'] } });
	});
	it('knows where each kind comes from, per country or the world', () => {
		expect(kindSources('regular', ['SE'])).toEqual([{ key: 'regular|SE', url: 'https://news.google.com/rss?hl=sv&gl=SE&ceid=SE:sv' }]);
		expect(kindSources('regular', ['WORLD'])[0]!.url).toBe('https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en');
		expect(kindSources('sports', ['GB'])[0]!.url).toBe('https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-GB&gl=GB&ceid=GB:en');
		expect(kindSources('good', ['SE', 'GB']).every((s) => s.key === 'good|WORLD')).toBe(true);
		expect(kindSources('tech', ['SE'])[0]!.url).toBe('https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=sv&gl=SE&ceid=SE:sv');
		expect(kindSources('gaming', ['SE'])[0]!.url).toContain('site%3Aign.com');
		expect(kindSources('local', ['SE:Göteborg'])).toEqual([{ key: 'local|SE:Göteborg', url: 'https://news.google.com/rss/headlines/section/geo/G%C3%B6teborg?hl=sv&gl=SE&ceid=SE:sv' }]);
		expect(placesOf({ id: 'local', n: 3, how: 'all', from: [], city: 'Göteborg' }, ['WORLD', 'SE'])).toEqual(['SE:Göteborg']);
		expect(placesOf({ id: 'local', n: 3, how: 'all', from: [] }, ['SE'])).toEqual([]);
		expect(readKinds('{"music":3,"tabloid":2,"local":{"city":" Uppsala "}}')).toEqual([{ id: 'local', n: 3, how: 'all', from: [], city: 'Uppsala' }]); // music and tabloid were dropped
		expect(kindSources('science', ['SE']).map((s) => s.key)).toEqual(['science|SE']);
		expect(kindSources('science', ['WORLD']).map((s) => s.url)).toContain('https://www.sciencealert.com/feed');
	});
	it('leaves live blogs out of the kinds (one page updated all day, always on top)', () => {
		const xml = ['DN Direkt – Talmannen: ledigheten inte beviljad - Dagens Nyheter', 'LIVE: Election night', 'Ukraine war live: latest updates', 'Svensk EM-medalj säkrad - Aftonbladet']
			.map((t, i) => `<item><title>${t}</title><link>https://a.se/${i}</link></item>`)
			.join('');
		expect(readKindFeed(`<rss><channel>${xml}</channel></rss>`, 'https://news.google.com/rss').map((it) => it.title)).toEqual(['Svensk EM-medalj säkrad - Aftonbladet']);
	});
	it('reads how many outlets Google lists with a story, and scores higher up and wider covered as bigger', () => {
		const li = (n: number) => '&lt;ol&gt;' + '&lt;li&gt;x&lt;/li&gt;'.repeat(n) + '&lt;/ol&gt;';
		const xml = `<rss><channel><item><title>Big - DN</title><link>https://a.se/1</link><description>${li(5)}</description></item><item><title>Small</title><link>https://a.se/2</link></item></channel></rss>`;
		expect(readFeed(xml).map((it) => it.related)).toEqual([4, undefined]);
		expect(points(0, 10, 4)).toBe(18);
		expect(points(9, 10)).toBe(1);
		expect(points(20, 10)).toBe(1);
	});
	it('mixes lists newest first, each story once', () => {
		const it = (title: string, link: string, time: number) => ({ title, link, source: '', site: '', time, topic: 0 });
		expect(mix([[it('A', 'l1', 1), it('B', 'l2', 3)], [it('a', 'l3', 2), it('C', 'l2', 5)]]).map((x) => x.title)).toEqual(['B', 'A']);
	});
	it("keeps a feed's own picture for its card", () => {
		const item = (inner: string) => readFeed(`<rss><channel><title>S</title><item><title>T</title><link>https://s.se/1</link>${inner}</item></channel></rss>`)[0]!.image;
		expect(item('<media:thumbnail url="https://s.se/t.jpg"/>')).toBe('https://s.se/t.jpg');
		expect(item('<media:content medium="video" url="https://s.se/v.mp4"/><enclosure type="image/jpeg" url="https://s.se/e.jpg?a=1&amp;b=2"/>')).toBe('https://s.se/e.jpg?a=1&b=2');
		expect(item('<description>&lt;img src="https://s.se/d.png"&gt; Text</description>')).toBe('https://s.se/d.png');
		expect(item('<description>Text</description>')).toBeUndefined();
	});
});

