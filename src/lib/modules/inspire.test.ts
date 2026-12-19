import { expect, it } from 'vitest';
import { arenaPageUrl, arenaSlug, dayShown, potdUrl, randomDay, readArena, readPotd, seedFor, utcDay, words } from './inspire';

it('asks for the day\'s picture by UTC', () => {
	expect(utcDay(Date.parse('2026-10-29T23:30:00Z'))).toBe('2026-10-29');
	expect(potdUrl('2026-10-29')).toContain('titles=Template:Potd/2026-10-29&');
});

it('Reload: another day since 2010, kept for the rest of the day', () => {
	const now = Date.parse('2026-10-29T12:00:00Z');
	expect(randomDay(now, 0)).toBe('2010-01-01');
	expect(randomDay(now, 0.9999)).toBe('2026-10-27');
	expect(dayShown(JSON.stringify({ seed: 0, on: '2026-10-29' }), now)).toBe('2010-01-01');
	expect(dayShown(JSON.stringify({ seed: 0, on: '2026-10-28' }), now)).toBe('2026-10-29'); // a new day: today's
	expect(dayShown(undefined, now)).toBe('2026-10-29');
	// Are.na: a number for the day, the same all day, another the next; a Reload's for the rest of its day.
	expect(seedFor(undefined, now)).toBe(seedFor(undefined, now + 3_600_000));
	expect(seedFor(undefined, now)).not.toBe(seedFor(undefined, now + 86_400_000));
	expect(seedFor(JSON.stringify({ seed: 0.25, on: '2026-10-29' }), now)).toBe(0.25);
});

it('Are.na: a channel from its address, a page of ten from a place in it, the first picture there', () => {
	expect(arenaSlug('https://www.are.na/kim-doe/old-graphic-design?x=1')).toBe('old-graphic-design');
	expect(arenaSlug('old-graphic-design')).toBe('old-graphic-design');
	expect(arenaSlug('../etc')).toBe('');
	expect(arenaPageUrl('x', 37)).toBe('https://api.are.na/v2/channels/x/contents?per=10&page=4');
	const page = { contents: [{ id: 1, class: 'Text' }, { id: 2, class: 'Image', title: 'Swiss poster', image: { display: { url: 'https://images.are.na/d' }, large: { url: 'https://images.are.na/l' } }, source: { provider: { name: 'Example Gallery' } } }] };
	expect(readArena(page, 30)).toEqual({ src: 'https://images.are.na/l', page: 'https://www.are.na/block/2', title: 'Swiss poster', artist: 'Example Gallery', licence: 'via Are.na' });
	expect(readArena({ contents: [{ id: 1, class: 'Text' }] })).toBeNull();
	const file = readArena({ contents: [{ id: 3, title: 'rm2.width-1440.jpg', image: { display: { url: 'u' } }, source: { provider: { name: 'https://upload.wikimedia.org' } } }] })!;
	expect([file.title, file.artist]).toEqual(['', 'upload.wikimedia.org']);
});

it('reads the picture, its page and its credits', () => {
	const answer = { query: { pages: [{ title: 'File:Lake at dawn.jpg', imageinfo: [{ url: 'https://x/full.jpg', thumburl: 'https://x/1600.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:Lake_at_dawn.jpg', extmetadata: { Artist: { value: '<a href="//x">Kim &amp; Sam</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] }] } };
	expect(readPotd(answer)).toEqual({ src: 'https://x/1600.jpg', page: 'https://commons.wikimedia.org/wiki/File:Lake_at_dawn.jpg', title: 'Lake at dawn', artist: 'Kim & Sam', licence: 'CC BY-SA 4.0' });
	expect(readPotd({ query: { pages: [] } })).toBeNull();
	expect(readPotd(null)).toBeNull();
	expect(words('<p>A  <b>big</b>\nbird</p>')).toBe('A big bird');
});
