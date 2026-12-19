import { beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_PATH = ':memory:';
let f: typeof import('./fonts');
beforeAll(async () => {
	f = await import('./fonts');
});

describe('Google fonts through gro', () => {
	it('keeps the Latin part, its files pointing at gro', () => {
		const css = `/* cyrillic */\n@font-face { src: url(https://fonts.gstatic.com/s/x/cyr.woff2) format('woff2'); }\n/* latin */\n@font-face { src: url(https://fonts.gstatic.com/s/x/lat.woff2) format('woff2'); }\n`;
		const out = f.latinOnly(css);
		expect(out).not.toContain('cyr.woff2');
		expect(out).toContain(`url(/api/fonts/file?u=${encodeURIComponent('https://fonts.gstatic.com/s/x/lat.woff2')})`);
	});

	it('only fonts on the list, only files from Google’s font address', async () => {
		expect(await f.fontCss('Comic Sans MS')).toBeNull();
		expect(await f.fontFile('https://example.com/evil.woff2')).toBeNull();
		expect(await f.fontFile('http://192.168.1.1/')).toBeNull();
	});

	it('reads which weights a font has, and the nearest one', async () => {
		const { weightsIn, nearest } = await import('../modules/fontlist');
		expect(weightsIn('@font-face { font-weight: 700; } @font-face { font-weight: 400; } @font-face { font-weight: 700; }')).toEqual([400, 700]);
		expect(weightsIn('')).toEqual([400, 700]);
		expect(nearest(700, [400])).toBe(400);
		expect(nearest(650, [400, 600, 900])).toBe(600);
	});
});
