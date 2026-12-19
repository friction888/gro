import { describe, expect, it } from 'vitest';
import { blocks, goodOnes, pageUrl, paragraphs, randomUrl, readPages, searchUrl } from './wiki';

const page = (title: string, extract: string, thumb = '', index?: number) => ({ title, extract, index, description: 'd', fullurl: `https://sv.wikipedia.org/wiki/${title}`, ...(thumb && { thumbnail: { source: thumb } }) });

describe('Wikipedia', () => {
	it('asks Wikipedia in the chosen language (English for one it does not know)', () => {
		expect(randomUrl('sv', 7)).toMatch(/^https:\/\/sv\.wikipedia\.org\/w\/api\.php\?.*generator=random.*&gro=7$/);
		expect(searchUrl('xx', 'svart stork')).toContain('https://en.wikipedia.org/');
		expect(searchUrl('en', 'svart stork')).toContain('gsrsearch=svart%20stork');
		expect(pageUrl('sv', 'Göteborg')).toContain('&redirects=1&titles=G%C3%B6teborg');
	});
	it('reads the pages in ranked order, missing ones left out', () => {
		const json = { query: { pages: [page('B', 'b', '', 2), page('A', 'a', 'https://up/a.jpg', 1), { title: 'Gone', missing: true }] } };
		expect(readPages(json).map((p) => p.title)).toEqual(['A', 'B']);
		expect(readPages(json)[0]).toEqual({ title: 'A', description: 'd', extract: 'a', thumb: 'https://up/a.jpg', url: 'https://sv.wikipedia.org/wiki/A' });
		expect(readPages(null)).toEqual([]);
	});
	it('puts random articles with a picture and a real opening first', () => {
		const long = 'x'.repeat(200);
		const pages = readPages({ query: { pages: [page('Stub', 'short', 'p'), page('Good', long, 'p'), page('No picture', long)] } });
		expect(goodOnes(pages, 2).map((p) => p.title)).toEqual(['Good', 'Stub']);
		expect(paragraphs('One.\n\nTwo.\n')).toEqual(['One.', 'Two.']);
	});
	it('reads a whole article as headings and paragraphs, up to the references, empty sections left out', () => {
		const text = 'Storks are birds.\nThey are large.\n\n== Taxonomy ==\nOrder Ciconiiformes.\n\n=== Fossils ===\n\n== Behaviour ==\n=== Feeding ===\nFrogs and fish.\n\n== See also ==\nHeron\n\n== References ==\nA book.';
		expect(blocks(text)).toEqual([
			{ kind: 'p', text: 'Storks are birds.' },
			{ kind: 'p', text: 'They are large.' },
			{ kind: 'h', level: 2, text: 'Taxonomy' },
			{ kind: 'p', text: 'Order Ciconiiformes.' },
			{ kind: 'h', level: 2, text: 'Behaviour' },
			{ kind: 'h', level: 3, text: 'Feeding' },
			{ kind: 'p', text: 'Frogs and fish.' }
		]);
		expect(blocks('Kort.\n\n== Referenser ==\nEn bok.')).toEqual([{ kind: 'p', text: 'Kort.' }]);
	});
	it('asks for the whole article, not only its opening', () => {
		expect(pageUrl('en', 'Stork')).not.toContain('exintro');
		expect(pageUrl('en', 'Stork')).toContain('exsectionformat=wiki');
	});
});
