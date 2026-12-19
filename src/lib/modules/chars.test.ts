import { describe, expect, it } from 'vitest';
import { addLatest, charLabel, charName, COMMON, fit, readLatest } from './chars';

describe('Special Characters', () => {
	it('keeps the owner’s thirty, ending with a real non-breaking space shown as NBSP', () => {
		expect(COMMON).toHaveLength(30);
		expect(COMMON[0]).toEqual(['–', 'En dash']);
		expect(COMMON.at(-1)![0]).toBe('\u00a0');
		expect(charLabel('\u00a0')).toBe('NBSP');
		expect(charName('—')).toBe('Em dash');
	});

	it('puts the latest first, once, at most eight', () => {
		let l: string[] = [];
		for (const c of 'abcdefghij') l = addLatest(l, c);
		expect(l).toEqual([...'jihgfedc']);
		expect(addLatest(l, 'e')).toEqual([...'ejihgfdc']);
		expect(readLatest('not json')).toEqual([]);
		expect(readLatest(JSON.stringify(['a', 2, '', 'b']))).toEqual(['a', 'b']);
	});

	it('shows everything, bigger, when there is room', () => {
		const f = fit(600, 400, 8, 30);
		expect(f).toMatchObject({ latest: 8, common: 30 });
		expect(f.size).toBe(44);
	});

	it('on a small tile keeps Latest and as many whole rows of Common as fit', () => {
		// 160 px wide: 5 buttons of 28 in a row. 16 caption + 2 rows (60) for Latest, then 4 gap + 16 caption.
		const f = fit(160, 130, 8, 30);
		expect(f).toEqual({ size: 28, latest: 8, common: 5 });
		expect(fit(160, 50, 8, 30)).toEqual({ size: 28, latest: 5, common: 0 });
		expect(fit(160, 130, 0, 30)).toEqual({ size: 28, latest: 0, common: 15 });
	});
});
