// Converter (owner's calls, 2026-10-07): currencies at the European Central Bank's daily rates (frankfurter.dev,
// free, no key, read by gro's server) and units (length, weight, temperature, volume and cooking, speed, area,
// data, time), switched on the tile; and percentages (2026-10-11). Pure TypeScript.

export const RATES_URL = 'https://api.frankfurter.dev/v1/latest';
export const RATES_EVERY = 6 * 60 * 60 * 1000; // the ECB sets them once a working day

/** Percent (owner, 2026-10-11: "add or remove 25 % VAT, 30 % off 849"): `amount` plus and less `p` %, `p` % taken
 * out of an amount that already includes it (VAT out), and `p` % of it on its own. */
export const percentOf = (amount: number, p: number) => ({ plus: amount * (1 + p / 100), less: amount * (1 - p / 100), out: amount / (1 + p / 100), part: (amount * p) / 100 });

/** The last used first, each once, at most `max` (the currencies shown first, owner 2026-10-11). */
export const lastUsed = (list: string[], used: string, max = 3) => [...new Set([used, ...list])].slice(0, max);
/** A stored JSON value, or `fallback` when it is missing or not of that shape. */
export function readJson<T>(s: unknown, fallback: T, ok: (v: unknown) => boolean): T {
	try {
		const v = JSON.parse(String(s));
		return ok(v) ? (v as T) : fallback;
	} catch {
		return fallback;
	}
}

/** Rates against the euro (the ECB's base), the euro itself included, and the day they are from. */
export type Rates = { date: string; rates: Record<string, number> };
export function readRates(body: unknown): Rates {
	const b = body as { date?: string; rates?: Record<string, number> };
	if (!b?.rates || typeof b.rates !== 'object') throw new Error('No rates in the answer.');
	return { date: String(b.date ?? ''), rates: { EUR: 1, ...b.rates } };
}
/** `amount` of `from` in `to`, through the euro; null for a currency without a rate. */
export function exchange(r: Rates, amount: number, from: string, to: string): number | null {
	const a = r.rates[from], b = r.rates[to];
	return a && b ? (amount / a) * b : null;
}

type Unit = { id: string; name: string; factor: number };
/** Each kind's units, as how many of the kind's base unit one is (temperature is worked out on its own). */
export const KINDS: Record<string, { name: string; units: Unit[]; pair: [string, string] }> = {
	length: {
		name: 'Length',
		pair: ['in', 'cm'],
		units: [
			{ id: 'mm', name: 'millimetres', factor: 0.001 }, { id: 'cm', name: 'centimetres', factor: 0.01 }, { id: 'm', name: 'metres', factor: 1 },
			{ id: 'km', name: 'kilometres', factor: 1000 }, { id: 'mil', name: 'Swedish miles (mil)', factor: 10_000 }, { id: 'in', name: 'inches', factor: 0.0254 },
			{ id: 'ft', name: 'feet', factor: 0.3048 }, { id: 'yd', name: 'yards', factor: 0.9144 }, { id: 'mi', name: 'miles', factor: 1609.344 }, { id: 'nmi', name: 'nautical miles', factor: 1852 }
		]
	},
	weight: {
		name: 'Weight',
		pair: ['lb', 'kg'],
		units: [
			{ id: 'mg', name: 'milligrams', factor: 0.001 }, { id: 'g', name: 'grams', factor: 1 }, { id: 'hg', name: 'hectograms', factor: 100 }, { id: 'kg', name: 'kilograms', factor: 1000 },
			{ id: 't', name: 'tonnes', factor: 1_000_000 }, { id: 'oz', name: 'ounces', factor: 28.349523125 }, { id: 'lb', name: 'pounds', factor: 453.59237 }, { id: 'st', name: 'stone', factor: 6350.29318 }
		]
	},
	temperature: { name: 'Temperature', pair: ['F', 'C'], units: [{ id: 'C', name: '°C', factor: 1 }, { id: 'F', name: '°F', factor: 1 }, { id: 'K', name: 'kelvin', factor: 1 }] },
	volume: {
		name: 'Volume',
		pair: ['cup', 'dl'],
		units: [
			{ id: 'ml', name: 'millilitres', factor: 1 }, { id: 'cl', name: 'centilitres', factor: 10 }, { id: 'dl', name: 'decilitres', factor: 100 }, { id: 'l', name: 'litres', factor: 1000 },
			{ id: 'tsp', name: 'teaspoons', factor: 4.92892 }, { id: 'tbsp', name: 'tablespoons', factor: 14.7868 }, { id: 'cup', name: 'cups (US)', factor: 236.588 },
			{ id: 'floz', name: 'fluid ounces (US)', factor: 29.5735 }, { id: 'pt', name: 'pints (UK)', factor: 568.261 }, { id: 'gal', name: 'gallons (US)', factor: 3785.41 }
		]
	},
	speed: {
		name: 'Speed',
		pair: ['mph', 'kmh'],
		units: [{ id: 'ms', name: 'm/s', factor: 1 }, { id: 'kmh', name: 'km/h', factor: 1 / 3.6 }, { id: 'mph', name: 'mph', factor: 0.44704 }, { id: 'kn', name: 'knots', factor: 1852 / 3600 }]
	},
	area: {
		name: 'Area',
		pair: ['ft2', 'm2'],
		units: [
			{ id: 'cm2', name: 'cm²', factor: 0.0001 }, { id: 'm2', name: 'm²', factor: 1 }, { id: 'ha', name: 'hectares', factor: 10_000 }, { id: 'km2', name: 'km²', factor: 1_000_000 },
			{ id: 'ft2', name: 'ft²', factor: 0.09290304 }, { id: 'ac', name: 'acres', factor: 4046.8564224 }
		]
	},
	data: {
		name: 'Data',
		pair: ['GiB', 'GB'],
		units: [
			{ id: 'B', name: 'bytes', factor: 1 }, { id: 'KB', name: 'KB', factor: 1e3 }, { id: 'MB', name: 'MB', factor: 1e6 }, { id: 'GB', name: 'GB', factor: 1e9 }, { id: 'TB', name: 'TB', factor: 1e12 },
			{ id: 'KiB', name: 'KiB', factor: 1024 }, { id: 'MiB', name: 'MiB', factor: 1024 ** 2 }, { id: 'GiB', name: 'GiB', factor: 1024 ** 3 }, { id: 'TiB', name: 'TiB', factor: 1024 ** 4 }
		]
	},
	time: {
		name: 'Time',
		pair: ['h', 'min'],
		units: [
			{ id: 's', name: 'seconds', factor: 1 }, { id: 'min', name: 'minutes', factor: 60 }, { id: 'h', name: 'hours', factor: 3600 }, { id: 'd', name: 'days', factor: 86_400 },
			{ id: 'wk', name: 'weeks', factor: 604_800 }, { id: 'yr', name: 'years', factor: 31_557_600 }
		]
	}
};

/** A unit as it is written short on the tile ("km/h", "m²", "°C"); its full name is in the list's tooltip. */
const SHORT: Record<string, string> = { kmh: 'km/h', ms: 'm/s', m2: 'm²', ft2: 'ft²', cm2: 'cm²', km2: 'km²', floz: 'fl oz', C: '°C', F: '°F', cup: 'cup (US)', gal: 'gal (US)', pt: 'pint (UK)' };
export const short = (id: string) => SHORT[id] ?? id;

/** `value` in unit `from` as unit `to` of the same kind; null if either is not of that kind. */
export function convert(kind: string, value: number, from: string, to: string): number | null {
	const k = KINDS[kind];
	const a = k?.units.find((u) => u.id === from), b = k?.units.find((u) => u.id === to);
	if (!a || !b) return null;
	if (kind === 'temperature') {
		const c = from === 'C' ? value : from === 'F' ? ((value - 32) * 5) / 9 : value - 273.15;
		return to === 'C' ? c : to === 'F' ? (c * 9) / 5 + 32 : c + 273.15;
	}
	return (value * a.factor) / b.factor;
}

/** A result as people read it: up to 6 significant digits, no trailing zeros, grouped ("1 234.57" in Swedish,
 * "1,234.57" in English); money with two decimals. */
export function show(n: number, locale = 'en-GB', money = false): string {
	if (!Number.isFinite(n)) return '–';
	return new Intl.NumberFormat(locale, money ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumSignificantDigits: Math.abs(n) >= 1e6 ? 9 : 6 }).format(n);
}
