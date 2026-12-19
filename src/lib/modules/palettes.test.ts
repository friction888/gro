import { describe, expect, it } from 'vitest';
import { clash, cleanHex, toggle, exportAs, FILTERS, generate, pairs, photoColours, readColours, readSaved, roles, toHex, toHsl, move } from './palettes';

/** The same "random" numbers every run. */
const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe('palettes', () => {
	it('converts colours both ways and reads typed hex', () => {
		expect(toHex([0, 100, 50])).toBe('#FF0000');
		expect(toHex(toHsl('#2F243A'))).toBe('#2F243A');
		expect(cleanHex(' fac ')).toBe('#FFAACC');
		expect(cleanHex('#2f243a')).toBe('#2F243A');
		expect(cleanHex('nope')).toBeNull();
	});

	it('generates the colours not locked, any number from 2 to 10', () => {
		const got = generate(5, [null, '#2F243A', null, null, null], [], seeded());
		expect(got).toHaveLength(5);
		expect(got[1]).toBe('#2F243A');
		expect(got.every((c) => /^#[0-9A-F]{6}$/.test(c))).toBe(true);
		expect(generate(10, [], [], seeded(3))).toHaveLength(10);
	});

	it('follows the filters', () => {
		for (let s = 1; s < 20; s++) {
			const dark = generate(5, [], ['Dark mode'], seeded(s)).map((c) => toHsl(c)[2]);
			expect(dark[0]).toBeLessThan(18); // a dark page…
			expect(dark[4]).toBeGreaterThan(85); // …and light text
			const grey = generate(4, [], ['Greyscale'], seeded(s));
			expect(grey.every((c) => toHsl(c)[1] < 1)).toBe(true);
			const neon = generate(3, [], ['Neon'], seeded(s));
			expect(neon.every((c) => toHsl(c)[1] > 90)).toBe(true);
			const ocean = generate(3, [], ['Ocean', 'Monochrome'], seeded(s)).map((c) => toHsl(c)[0]);
			expect(ocean.every((h) => h >= 170 && h <= 240)).toBe(true);
		}
		expect(FILTERS.flatMap(([, names]) => names)).toHaveLength(21);
	});

	it('lets only one of filters that clash be on, and says why', () => {
		expect(toggle(['Dark mode', 'Neon'], 'Light mode')).toEqual({ filters: ['Neon', 'Light mode'], dropped: [{ name: 'Dark mode', why: 'a page is either dark or light' }] });
		expect(toggle(['Pastel'], 'Neon').filters).toEqual(['Neon']);
		expect(toggle(['Warm', 'Neon', 'Analogous'], 'Greyscale').filters).toEqual(['Analogous', 'Greyscale']);
		expect(toggle(['Ocean'], 'Warm').dropped).toEqual([{ name: 'Ocean', why: 'a theme sets its own colours' }]);
		expect(toggle(['Neon', 'Dark mode', 'Cool', 'Triadic'], 'Neon').filters).toEqual(['Dark mode', 'Cool', 'Triadic']); // off again
		expect(clash('Dark mode', 'Neon')).toBeNull();
		expect(clash('Sunset', 'Forest')).toBe('one theme at a time');
	});

	it("finds a photo's main colours, different from each other, darkest first", () => {
		const px = new Uint8ClampedArray(4 * 300);
		for (let i = 0; i < 300; i++) px.set(i < 150 ? [250, 200, 180, 255] : i < 250 ? [20, 30, 60, 255] : [200, 40, 40, 255], i * 4);
		expect(photoColours(px, 3)).toEqual(['#141E3C', '#C82828', '#FAC8B4']);
		// Two shades a little off the navy and the red: five asked, five given without a gap; with one, only the three.
		const near = new Uint8ClampedArray(4 * 320);
		near.set(px);
		for (let i = 300; i < 320; i++) near.set(i < 310 ? [36, 46, 76, 255] : [216, 56, 56, 255], i * 4);
		expect(photoColours(near, 5)).toHaveLength(5);
		expect(photoColours(near, 5, 35)).toEqual(['#141E3C', '#C82828', '#FAC8B4']);
	});

	it('checks every pair for contrast, best first', () => {
		const got = pairs(['#000000', '#FFFFFF', '#777777']);
		expect(got.map((p) => p.level)).toEqual(['AAA', 'AA', 'Large']);
		expect(got[0]).toMatchObject({ fg: '#FFFFFF', bg: '#000000' });
		expect(got[0]!.ratio).toBeCloseTo(21);
	});

	it("guesses gro's roles: dark page, light text, colourful accents", () => {
		const coolors = ['#BEBBBB', '#444054', '#2F243A', '#FAC9B8', '#DB8A74'];
		expect(roles(coolors).map((i) => coolors[i])).toEqual(['#2F243A', '#444054', '#DB8A74', '#BEBBBB', '#FAC9B8']);
		const light = ['#FAFAFA', '#EEEEEE', '#222222'];
		expect(roles(light).map((i) => light[i])[0]).toBe('#FAFAFA');
		const neonDark = ['#BEBBBB', '#1D200E', '#12DEFD', '#FC06B5', '#EDF4E4']; // bright accents do not make it light
		expect(roles(neonDark).map((i) => neonDark[i])[0]).toBe('#1D200E');
	});

	it('exports, and reads stored values safely', () => {
		expect(exportAs(['#111111', '#EEEEEE'], 'css')).toBe(':root {\n\t--colour-1: #111111;\n\t--colour-2: #EEEEEE;\n}');
		expect(exportAs(['#111111', '#EEEEEE'], 'hex')).toBe('#111111, #EEEEEE');
		expect(readColours('["#111","#222222"]')).toEqual(['#111111', '#222222']);
		expect(readColours('["#111"]')).toBeNull();
		expect(readSaved('[["#111","#222"],["bad"],5]')).toEqual([['#111111', '#222222']]);
	});
	it('moves a colour to another place', () => {
		expect(move(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
		expect(move(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
		expect(move(['a', 'b'], 0, 9)).toEqual(['b', 'a']);
	});
});
