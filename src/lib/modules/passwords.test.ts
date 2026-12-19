import { describe, expect, it } from 'vitest';
import { cryptoRand, password, passwordBits, passphrase, phraseBits, strength, WORDS } from './passwords';

/** Random numbers from a fixed seed, so a test gives the same every time. */
const seeded = (seed = 1) => (n: number) => ((seed = (seed * 16807) % 2147483647), seed % n);

describe('Passwords', () => {
	it('the word list: enough words, each once, plain letters', () => {
		expect(WORDS.length).toBeGreaterThanOrEqual(600);
		expect(new Set(WORDS).size).toBe(WORDS.length);
		expect(WORDS.every((w) => /^[a-z]{2,8}$/.test(w))).toBe(true);
	});

	it('a password: its length, every kind in it, no look-alikes; symbols only if wanted', () => {
		for (let i = 0; i < 50; i++) {
			const p = password(16, true, seeded(i + 1));
			expect(p).toHaveLength(16);
			expect(p).toMatch(/[a-z]/);
			expect(p).toMatch(/[A-Z]/);
			expect(p).toMatch(/[2-9]/);
			expect(p).toMatch(/[!#$%&*+\-=?@^_~]/);
			expect(p).not.toMatch(/[l1IO0]/);
			expect(password(12, false, seeded(i + 1))).toMatch(/^[a-zA-Z2-9]{12}$/);
		}
	});

	it('a passphrase: its words from the list, joined, a digit at the end', () => {
		const p = passphrase(4, '-', true, seeded(7));
		const parts = p.split('-');
		expect(parts).toHaveLength(5);
		expect(parts.slice(0, 4).every((w) => WORDS.includes(w.toLowerCase()) && w[0] === w[0]!.toUpperCase())).toBe(true);
		expect(parts[4]).toMatch(/^[2-9]$/);
		expect(passphrase(3, ' ', false, seeded(7))).toMatch(/^[a-z]+ [a-z]+ [a-z]+ [2-9]$/);
	});

	it('how strong, and the browser\'s random numbers within range', () => {
		expect(passwordBits(20, true)).toBe(122);
		expect(phraseBits(4)).toBeGreaterThanOrEqual(39);
		expect([strength(40), strength(60), strength(90)]).toEqual(['Weak', 'Good', 'Strong']);
		for (let i = 0; i < 200; i++) expect(cryptoRand(7)).toBeLessThan(7);
	});
});
