import { describe, expect, it } from 'vitest';
import { clean, isGoogleNews, metaImage } from './reader';

describe("News's reader", () => {
	it('keeps only plain article tags: links open a new tab, pictures come through gro, nothing runs', () => {
		const html = `<div class="x"><p onclick="steal()">Hi <a href="/more" style="color:red">more</a> <a href="javascript:alert(1)">bad</a></p><script>alert(1)</script><iframe src="https://evil"></iframe><img src="https://cdn.site/p.jpg" onerror="x()"><img src="http://localhost/x.png"><section><h2>Head</h2></section><p> </p></div>`;
		expect(clean(html, 'https://site.se/a/1')).toBe(
			'<p>Hi <a rel="noreferrer" target="_blank" href="https://site.se/more">more</a> bad</p><img loading="lazy" alt="" src="/api/reader?img=https%3A%2F%2Fcdn.site%2Fp.jpg"><h2>Head</h2>'
		);
	});
	it('knows a Google News link', () => {
		expect(isGoogleNews('https://news.google.com/rss/articles/CBMiabc?oc=5')).toBe(true);
		expect(isGoogleNews('https://www.svt.se/nyheter/1')).toBe(false);
	});
	it("finds a page's picture: og:image first, else twitter:image", () => {
		expect(metaImage('<head><meta name="twitter:image" content="https://a/t.jpg"><meta content="https://a/o.jpg?w=1&amp;h=2" property="og:image"></head>')).toBe('https://a/o.jpg?w=1&h=2');
		expect(metaImage('<meta name="twitter:image" content="/t.jpg">')).toBe('/t.jpg');
		expect(metaImage('<title>x</title>')).toBe('');
	});
});
