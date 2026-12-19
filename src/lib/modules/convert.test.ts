import { describe, expect, it } from 'vitest';
import { convert, exchange, KINDS, lastUsed, percentOf, readJson, readRates, show } from './convert';

describe('Converter', () => {
	it('converts units within a kind', () => {
		expect(convert('length', 1, 'in', 'cm')).toBeCloseTo(2.54);
		expect(convert('length', 1, 'mil', 'km')).toBe(10);
		expect(convert('weight', 1, 'lb', 'kg')).toBeCloseTo(0.4536, 4);
		expect(convert('volume', 1, 'cup', 'dl')).toBeCloseTo(2.366, 3);
		expect(convert('speed', 100, 'kmh', 'mph')).toBeCloseTo(62.137, 3);
		expect(convert('area', 1, 'ha', 'm2')).toBe(10_000);
		expect(convert('data', 1, 'GiB', 'GB')).toBeCloseTo(1.0737, 4);
		expect(convert('time', 90, 'min', 'h')).toBe(1.5);
		expect(convert('length', 1, 'kg', 'cm')).toBeNull(); // not a length
	});

	it('converts temperatures, which are not just a factor', () => {
		expect(convert('temperature', 100, 'C', 'F')).toBe(212);
		expect(convert('temperature', 32, 'F', 'C')).toBe(0);
		expect(convert('temperature', 0, 'K', 'C')).toBeCloseTo(-273.15);
	});

	it('every kind starts on a pair it has', () => {
		for (const k of Object.values(KINDS)) for (const id of k.pair) expect(k.units.some((u) => u.id === id)).toBe(true);
	});

	it('exchanges currencies through the euro', () => {
		const r = readRates({ date: '2026-10-06', rates: { SEK: 11, USD: 1.1 } });
		expect(exchange(r, 100, 'EUR', 'SEK')).toBe(1100);
		expect(exchange(r, 11, 'SEK', 'USD')).toBeCloseTo(1.1);
		expect(exchange(r, 1, 'SEK', 'XYZ')).toBeNull();
		expect(() => readRates({})).toThrow();
	});

	it('shows numbers as people read them', () => {
		expect(show(2.54)).toBe('2.54');
		expect(show(1 / 3)).toBe('0.333333');
		expect(show(1234.5678, 'en-GB', true)).toBe('1,234.57');
		expect(show(1234.5678, 'sv-SE', true).replace(/\s/g, ' ')).toBe('1 234,57');
	});

	it('adds and takes out VAT, and takes 30 % off', () => {
		const v = percentOf(849, 25);
		expect(v.plus).toBeCloseTo(1061.25);
		expect(v.out).toBeCloseTo(679.2);
		expect(v.part).toBeCloseTo(212.25);
		expect(percentOf(849, 30).less).toBeCloseTo(594.3);
		expect(percentOf(1061.25, 25).out).toBeCloseTo(849);
	});

	it('keeps the three last used, newest first, each once', () => {
		expect(lastUsed([], 'EUR')).toEqual(['EUR']);
		expect(lastUsed(['EUR', 'SEK', 'USD'], 'GBP')).toEqual(['GBP', 'EUR', 'SEK']);
		expect(lastUsed(['EUR', 'SEK', 'USD'], 'USD')).toEqual(['USD', 'EUR', 'SEK']);
		expect(readJson('nope', [], Array.isArray)).toEqual([]);
		expect(readJson('["SEK"]', [], Array.isArray)).toEqual(['SEK']);
	});
});
