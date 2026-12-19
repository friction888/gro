import { describe, expect, it } from 'vitest';
import { brandNames, iconsInPage, pickIcon, simpleIconUrl, siteOf } from './icons';

describe('bookmark icons', () => {
	it('reads the site out of an address', () => {
		expect(siteOf('https://www.github.com/alex')).toBe('github.com');
		expect(siteOf('https://kit.svelte.dev/docs?x=1')).toBe('kit.svelte.dev');
		expect(siteOf('not a url')).toBe('');
	});

	it('guesses the brand name for Simple Icons', () => {
		expect(brandNames('github.com')).toEqual(['github', 'githubcom']);
		expect(brandNames('kit.svelte.dev')[0]).toBe('svelte');
		expect(brandNames('news.ycombinator.com')[0]).toBe('ycombinator');
		expect(brandNames('bbc.co.uk')[0]).toBe('bbc');
		expect(simpleIconUrl('github', '#ebe4da')).toBe('https://cdn.simpleicons.org/github/ebe4da');
	});

	it('finds the icons a page declares, biggest first', () => {
		const html = `<html><head>
			<link rel="icon" href="/small.png" sizes="16x16">
			<link rel="apple-touch-icon" href="/apple.png">
			<link rel='icon' href='/big.png' sizes='192x192'>
			<link rel="stylesheet" href="/style.css">
		</head>`;
		const found = iconsInPage(html, 'https://example.com/page');
		expect(found.map((i) => i.href)).toEqual(['https://example.com/big.png', 'https://example.com/apple.png', 'https://example.com/small.png']);
	});

	it('keeps the version a site offers for dark backgrounds', () => {
		const html = `
			<link rel="icon" href="/light.svg" media="(prefers-color-scheme: light)">
			<link rel="icon" href="/dark.svg" media="(prefers-color-scheme: dark)">`;
		const found = iconsInPage(html, 'https://example.com/');
		expect(pickIcon(found, true)).toBe('https://example.com/dark.svg');
		expect(pickIcon(found, false)).toBe('https://example.com/light.svg');
	});

	it('falls back to whatever there is, and says when there is nothing', () => {
		const one = iconsInPage('<link rel="icon" href="/only.ico">', 'https://example.com/');
		expect(pickIcon(one, true)).toBe('https://example.com/only.ico');
		expect(pickIcon([], true)).toBeNull();
	});
});
