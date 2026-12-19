import { describe, expect, it } from 'vitest';
import { fileName, fromFile, iconOf, OwnModule, toFile } from './own';

describe('own modules', () => {
	const m = OwnModule.parse({ id: 'm-1', name: 'Moon', icon: 'star', description: 'The moon today', code: { html: '<p></p>', css: 'p{}', js: 'gro.set("a", 1)', lang: 'ts' }, created: 5 });

	it('go out as a file with nothing of the owner’s, and come back in', () => {
		const text = toFile(m);
		expect(JSON.parse(text)).toEqual({ gro: 'module', version: 1, name: 'Moon', icon: 'star', description: 'The moon today', code: m.code });
		expect(fromFile(text)).toEqual({ name: 'Moon', icon: 'star', description: 'The moon today', code: m.code });
		expect(fileName(m)).toBe('moon.gro-module');
		expect(fileName({ name: 'Mån & Sol!' })).toBe('m-n-sol.gro-module');
	});

	it('refuse a file that is not one', () => {
		expect(() => fromFile('nope')).toThrow('not a gro module file');
		expect(() => fromFile(JSON.stringify({ gro: 'module', version: 1, name: '', code: {} }))).toThrow();
		expect(() => fromFile(JSON.stringify({ gro: 'export', version: 1 }))).toThrow();
	});

	it('wear an icon gro has, else the code mark', () => {
		expect(iconOf({ icon: 'star' })).toBe('star');
		expect(iconOf({ icon: 'skull' })).toBe('code');
	});
});
