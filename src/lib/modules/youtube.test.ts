import { describe, expect, it } from 'vitest';
import { channelPage, feedUrl, hide, merge, readChannelPage, readChannels, readSearch, readVideos } from './youtube';

const ID = 'UCHnyfMqiRRG1u-2MsSQLbXA';
const entry = (id: string, title: string, at: string) => `<entry><id>yt:video:${id}</id><yt:videoId>${id}</yt:videoId><title>${title}</title><published>${at}</published></entry>`;

describe('YouTube', () => {
	it("reads a channel's long-videos feed", () => {
		expect(feedUrl(ID)).toBe('https://www.youtube.com/feeds/videos.xml?playlist_id=UULFHnyfMqiRRG1u-2MsSQLbXA');
		const xml = `<feed><title>Veritasium</title>${entry('NiCgcUTL9_Q', 'Why &amp; how', '2026-10-12T17:11:45+00:00')}${entry('bad', 'x', '2026-10-12T00:00:00Z')}</feed>`;
		expect(readVideos(xml, 'Veritasium')).toEqual([{ id: 'NiCgcUTL9_Q', title: 'Why & how', channel: 'Veritasium', time: Date.parse('2026-10-12T17:11:45Z') }]);
	});
	it('mixes channels newest first, without hidden ones or repeats', () => {
		const a = [{ id: 'aaaaaaaaaaa', title: 'A', channel: 'One', time: 3 }, { id: 'bbbbbbbbbbb', title: 'B', channel: 'One', time: 1 }];
		const b = [{ id: 'ccccccccccc', title: 'C', channel: 'Two', time: 2 }, a[0]!];
		expect(merge([a, b], ['bbbbbbbbbbb']).map((v) => v.title)).toEqual(['A', 'C']);
		expect(merge([a, b], [], 2)).toHaveLength(2);
		expect(hide(['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'aaaaaaaaaaa')).toEqual(['bbbbbbbbbbb', 'aaaaaaaaaaa']);
	});
	it('turns what was typed into a page: a link, an @handle, an id, or a search for channels', () => {
		expect(channelPage('@veritasium')).toBe('https://www.youtube.com/@veritasium');
		expect(channelPage('https://www.youtube.com/@LinusTechTips/videos')).toBe('https://www.youtube.com/@LinusTechTips');
		expect(channelPage(`youtube.com/channel/${ID}`)).toBe(`https://www.youtube.com/channel/${ID}`);
		expect(channelPage(ID)).toBe(`https://www.youtube.com/channel/${ID}`);
		expect(channelPage('tom scott')).toBe('https://www.youtube.com/results?search_query=tom%20scott&sp=EgIQAg%253D%253D');
	});
	it("reads a channel page and a search page's channels", () => {
		const page = `<link rel="canonical" href="https://www.youtube.com/channel/${ID}"><meta property="og:title" content="Veritasium"><meta property="og:image" content="https://yt3.googleusercontent.com/abc=s900">"canonicalBaseUrl":"/@veritasium"`;
		expect(readChannelPage(page)).toEqual([{ id: ID, name: 'Veritasium', handle: '@veritasium', avatar: 'https://yt3.googleusercontent.com/abc=s900' }]);
		const data = { contents: [{ channelRenderer: { channelId: ID, title: { simpleText: 'Veritasium' }, thumbnail: { thumbnails: [{ url: '//yt3.ggpht.com/x=s88' }] }, navigationEndpoint: { browseEndpoint: { canonicalBaseUrl: '/@veritasium' } } } }] };
		expect(readSearch(`<script>var ytInitialData = ${JSON.stringify(data)};</script>`)).toEqual([{ id: ID, name: 'Veritasium', handle: '@veritasium', avatar: 'https://yt3.ggpht.com/x=s88' }]);
		expect(readChannels(JSON.stringify([{ id: ID, name: 'V' }, { id: 'nope' }]))).toEqual([{ id: ID, name: 'V' }]);
	});
});

describe('lengths', () => {
	it('reads a watch page and writes a length as on a thumbnail', async () => {
		const { readLength, lengthText } = await import('./youtube');
		expect(readLength('..."videoId":"x","lengthSeconds":"634","keywords"...')).toBe(634);
		expect(readLength('<html>no player</html>')).toBe(null);
		expect([lengthText(245), lengthText(754), lengthText(3723), lengthText(0), lengthText(null)]).toEqual(['4:05', '12:34', '1:02:03', '', '']);
	});
});
