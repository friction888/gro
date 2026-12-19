import { describe, expect, it } from 'vitest';
import { DRUM, flapPath, flickering, perLetter, toPages, typed, typingGaps } from './textlooks';

describe("Text's appearances", () => {
	it('flips a split-flap cell round the drum to the next character, at most ten flaps', () => {
		expect(flapPath('A', 'D')).toEqual(['B', 'C', 'D']);
		expect(flapPath('B', 'B')).toEqual([]);
		expect(flapPath('a', 'c')).toEqual(['B', 'c']); // lower case by its capital, landing on itself
		expect(flapPath(' ', '9')).toHaveLength(10);
		expect(flapPath(' ', '9').at(-1)).toBe('9');
		expect(flapPath('Z', 'A')).toEqual([...DRUM.slice(DRUM.indexOf('Z') + 1), ' ', 'A'].slice(-10));
		expect(flapPath('A', '€')).toEqual(['€']); // not on the drum: straight there
	});

	it('wraps letters one by one, leaving tags and spaces, an entity one letter', () => {
		const t = perLetter('Hi <strong>&amp;</strong> yo', 'typewriter');
		expect(t.match(/<span class="l"/g)).toHaveLength(5);
		expect(t).toContain('<strong><span class="l" style="');
		expect(t).toContain('>&amp;</span></strong> <span');
		expect(t.replace(/<[^>]+>/g, '')).toBe('Hi &amp; yo');
		expect(perLetter('Hi yo', 'neon').match(/flick/g)).toHaveLength(1);
		expect(perLetter('Hi yo', 'plain')).toBe('Hi yo');
	});

	it('strikes typed letters differently but the same every time, some faint', () => {
		expect(typed(3, 65)).toBe(typed(3, 65));
		const looks = Array.from({ length: 200 }, (_, i) => typed(i, 97 + (i % 26)));
		expect(new Set(looks).size).toBeGreaterThan(150);
		expect(looks.some((l) => l.includes('--fade'))).toBe(true);
		expect(looks.every((l) => Number(l.match(/--ink:([\d.]+)/)![1]) >= 0.42)).toBe(true);
	});

	it('picks one letter to flicker, never a space', () => {
		expect(flickering('   ')).toBe(-1);
		const i = flickering('Open late');
		expect(i).toBeGreaterThanOrEqual(0);
		expect(i).toBeLessThan(8);
	});
});

describe('Text pages', () => {
	it('splits at empty lines, keeping the lines inside a page', () => {
		expect(toPages('GATE 4\nBOARDING\n\nGATE 7\n  \nDELAYED')).toEqual(['GATE 4\nBOARDING', 'GATE 7', 'DELAYED']);
		expect(toPages('One page\nTwo lines')).toEqual(['One page\nTwo lines']);
		expect(toPages('\n\nA\n\n\n\nB\n\n')).toEqual(['A', 'B']);
		expect(toPages('')).toEqual(['']);
	});
});

describe('Typed out', () => {
	it('a gap before each letter, longer after a space and a sentence; numbered letters to match', () => {
		const g = typingGaps('Hi. Yo &amp;');
		expect(g).toHaveLength(6); // H i . Y o &: as many as perLetter's letters
		expect(perLetter('Hi. Yo &amp;', 'typewriter').match(/--i:\d+/g)).toEqual(['--i:0', '--i:1', '--i:2', '--i:3', '--i:4', '--i:5']);
		expect(g[3]).toBeGreaterThan(55 + 90 + 260 - 1); // Y: after ". "
		expect(g.every((x) => x >= 55 && x < 600)).toBe(true);
	});
});
