import { describe, expect, it } from 'vitest';
import { scriptOf } from './script';

describe('a module script', () => {
	it('runs JavaScript as written and TypeScript without its type words', async () => {
		expect(await scriptOf({ html: '', css: '', js: 'let a = 1' })).toBe('let a = 1');
		const ts = await scriptOf({ html: '', css: '', js: 'const n: number = 2;\ninterface X { a: string }\nfunction f(x: X): string { return x.a }', lang: 'ts' });
		expect(ts).not.toMatch(/: number|interface|: string/);
		expect(new Function(`${ts}; return n + f({ a: 'b' }).length`)()).toBe(3);
	});

	it('says what is wrong in TypeScript that cannot be read', async () => {
		await expect(scriptOf({ html: '', css: '', js: 'const = ;', lang: 'ts' })).rejects.toThrow();
	});
});
