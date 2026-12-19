// Palettes (owner's calls, 2026-10-06): a quick tool for designers to find and try out colour palettes, opened
// from its tile in a window. Two to seven colours; Generate makes new ones for the colours not locked, like
// Coolors, optionally steered by filters (Neon, Pastel, Dark mode, Ocean…); a photo's main colours; WCAG contrast
// for every pair; export as CSS, hex or JSON; and, as a bonus, "Set in gro" (the colours as gro's five roles).
// Pure TypeScript.
import { contrast } from '#lib/theme.js';

export const MIN = 2;
export const MAX = 10; // owner, 2026-11-23: more colours (was 7)

/** The filters, grouped as the window shows them. Several can be on at once. */
export const FILTERS: [group: string, names: string[]][] = [
	['Mood', ['Pastel', 'Neon', 'Muted', 'Earthy', 'Vintage', 'Jewel', 'Candy']],
	['Light', ['Dark mode', 'Light mode', 'High contrast', 'Greyscale']],
	['Temperature', ['Warm', 'Cool']],
	['Harmony', ['Monochrome', 'Analogous', 'Complementary', 'Triadic']],
	['Theme', ['Sunset', 'Ocean', 'Forest', 'Nordic']]
];

/**
 * Filters that cannot be on together (owner, 2026-10-06), and why: any of `a` with any of `b` (a filter never
 * clashes with itself). Choosing one turns the clashing ones off, and the window says which and why.
 */
const group = (name: string) => FILTERS.find(([g]) => g === name)![1];
export const CLASHES: { a: string[]; b: string[]; why: string }[] = [
	{ a: group('Mood'), b: group('Mood'), why: 'a palette has one mood' },
	{ a: ['Dark mode'], b: ['Light mode'], why: 'a page is either dark or light' },
	{ a: ['Warm'], b: ['Cool'], why: 'colours lean warm or cool, not both' },
	{ a: group('Harmony'), b: group('Harmony'), why: 'each harmony spaces the colours its own way' },
	{ a: group('Theme'), b: group('Theme'), why: 'one theme at a time' },
	{ a: group('Theme'), b: ['Warm', 'Cool'], why: 'a theme sets its own colours' },
	{ a: ['Greyscale'], b: [...group('Mood'), ...group('Temperature'), ...group('Theme')], why: 'greyscale has no colour' }
];

/** Why `f` cannot be on with `other`, or null when they go together. */
export function clash(f: string, other: string): string | null {
	if (f === other) return null;
	return CLASHES.find((c) => (c.a.includes(f) && c.b.includes(other)) || (c.b.includes(f) && c.a.includes(other)))?.why ?? null;
}

/** Turn `f` on or off. Turning it on turns off every filter it clashes with; `dropped` says which, and why. */
export function toggle(filters: string[], f: string): { filters: string[]; dropped: { name: string; why: string }[] } {
	if (filters.includes(f)) return { filters: filters.filter((x) => x !== f), dropped: [] };
	const dropped = filters.flatMap((o) => {
		const why = clash(f, o);
		return why ? [{ name: o, why }] : [];
	});
	return { filters: [...filters.filter((o) => !dropped.some((d) => d.name === o)), f], dropped };
}

// ---- colour conversion ----
type Hsl = [h: number, s: number, l: number]; // 0–360, 0–100, 0–100
export function toHex([h, s, l]: Hsl): string {
	const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
	const f = (n: number) => {
		const k = (n + h / 30) % 12;
		const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
		return Math.round(c * 255).toString(16).padStart(2, '0');
	};
	return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}
export function toHsl(hex: string): Hsl {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
	const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
	if (!d) return [0, 0, l * 100];
	const s = d / (1 - Math.abs(2 * l - 1));
	const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return [(h * 60 + 360) % 360, s * 100, l * 100];
}
/** A colour as typed ("#abc", "ABCDEF") made a full upper-case hex, or null. */
export function cleanHex(s: string): string | null {
	const m = s.trim().replace(/^#/, '').match(/^([0-9a-f]{3}|[0-9a-f]{6})$/i);
	if (!m) return null;
	const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join('') : m[1]!;
	return `#${h.toUpperCase()}`;
}

// ---- generating ----
type Rand = () => number;
const pick = (r: Rand, [lo, hi]: [number, number]) => lo + r() * (hi - lo);
const anyOf = <T>(r: Rand, xs: T[]) => xs[Math.floor(r() * xs.length)]!;

/** The ranges a filter sets: hues to start from, saturation and lightness. */
const MOOD: Record<string, { s: [number, number]; l: [number, number]; hues?: [number, number][] }> = {
	Pastel: { s: [45, 75], l: [78, 90] },
	Neon: { s: [95, 100], l: [50, 62] },
	Muted: { s: [12, 32], l: [38, 70] },
	Earthy: { s: [25, 50], l: [28, 62], hues: [[18, 48], [70, 110]] },
	Vintage: { s: [28, 50], l: [45, 75], hues: [[10, 50], [160, 200]] },
	Jewel: { s: [60, 88], l: [22, 42] },
	Candy: { s: [70, 95], l: [65, 82], hues: [[300, 360], [180, 220]] },
	Greyscale: { s: [0, 0], l: [8, 95] }
};
const HUES: Record<string, [number, number][]> = {
	Warm: [[0, 55], [330, 360]],
	Cool: [[170, 265]],
	Sunset: [[0, 45], [280, 330]],
	Ocean: [[180, 230]],
	Forest: [[80, 150]],
	Nordic: [[190, 225]]
};
const HARMONY: Record<string, (n: number, r: Rand) => number[]> = {
	Monochrome: (n) => Array.from({ length: n }, () => 0),
	Analogous: (n) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 25),
	Complementary: (n) => Array.from({ length: n }, (_, i) => (i % 2) * 180 + (i >> 1) * 12),
	Triadic: (n) => Array.from({ length: n }, (_, i) => (i % 3) * 120 + Math.floor(i / 3) * 15)
};

/**
 * New colours for the slots not locked (`keep[i]` set), `n` in all, steered by `filters`. With no filter it is
 * anything, like Coolors: a random harmony, saturation and lightness. `r` is the randomness (tests pass a fixed one).
 */
export function generate(n: number, keep: (string | null)[], filters: string[], r: Rand = Math.random): string[] {
	const on = (f: string) => filters.includes(f);
	const mood = Object.keys(MOOD).find(on);
	const ranges = MOOD[mood ?? ''];
	const hueSets = filters.flatMap((f) => HUES[f] ?? []).concat(ranges?.hues ?? []);
	const base = hueSets.length ? pick(r, anyOf(r, hueSets)) : r() * 360;
	const harmony = HARMONY[Object.keys(HARMONY).find(on) ?? anyOf(r, Object.keys(HARMONY))]!(n, r);
	// Light filters set each slot's lightness: dark or light page colours first, the opposite last.
	const slot = (i: number): [number, number] | undefined => {
		const t = n === 1 ? 0 : i / (n - 1);
		if (on('Dark mode')) return t < 0.3 ? [6, 16] : t > 0.85 ? [88, 97] : undefined;
		if (on('Light mode')) return t < 0.3 ? [92, 98] : t > 0.85 ? [8, 20] : undefined;
		if (on('High contrast')) return i === 0 ? [3, 10] : i === n - 1 ? [94, 99] : undefined;
		return undefined;
	};
	return Array.from({ length: n }, (_, i) => {
		if (keep[i]) return keep[i]!;
		const h = (base + harmony[i]! + pick(r, [-8, 8]) + 360) % 360;
		let s = pick(r, ranges?.s ?? [30, 92]);
		let l = pick(r, slot(i) ?? ranges?.l ?? [18, 88]);
		if (on('Monochrome') && !mood) s = pick(r, [35, 75]);
		if (slot(i) && (l < 25 || l > 85)) s = Math.min(s, mood === 'Neon' ? 40 : 30); // page and text colours stay calm
		return toHex([h, s, l]);
	});
}

// ---- a photo's colours ----
/**
 * The main colours of a picture (`pixels`: RGBA bytes, as a canvas gives them): pixels are counted in 4096
 * buckets, the fullest buckets are taken first and any too close to one already chosen are passed over, so the
 * colours differ. `k` colours, darkest first. `gap`: no two closer than this (0–255 RGB apart), so a picture with
 * few colours gives fewer than `k` (Inspiration). ponytail: bucket counting, not k-means; good enough for a quick look.
 */
export function photoColours(pixels: Uint8ClampedArray, k: number, gap = 0): string[] {
	const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
	for (let i = 0; i < pixels.length; i += 4) {
		if (pixels[i + 3]! < 128) continue; // see-through
		const [r, g, b] = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!];
		const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
		const o = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
		buckets.set(key, { n: o.n + 1, r: o.r + r, g: o.g + g, b: o.b + b });
	}
	const ranked = [...buckets.values()].sort((a, b) => b.n - a.n).map((o) => [o.r / o.n, o.g / o.n, o.b / o.n]);
	const far = (a: number[], b: number[], d: number) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!) >= d;
	const chosen: number[][] = [];
	for (const d of [60, 35, 15, 0].filter((d) => d >= gap)) {
		for (const c of ranked) if (chosen.length < k && chosen.every((o) => far(o, c, d) && o !== c)) chosen.push(c);
		if (chosen.length >= k) break;
	}
	const hex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
	return chosen.map(hex).sort((a, b) => toHsl(a)[2] - toHsl(b)[2]);
}

// ---- contrast ----
export type Pair = { fg: string; bg: string; ratio: number; level: 'AAA' | 'AA' | 'Large' | 'Fail' };
/** Every pair of colours with its WCAG ratio and level, best first. AA is 4.5 (text), Large 3 (big text, marks). */
export function pairs(colours: string[]): Pair[] {
	const out: Pair[] = [];
	colours.forEach((a, i) =>
		colours.slice(i + 1).forEach((b) => {
			const ratio = contrast(a, b);
			const [fg, bg] = toHsl(a)[2] > toHsl(b)[2] ? [a, b] : [b, a]; // the lighter one written on the darker
			out.push({ fg, bg, ratio, level: ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'Large' : 'Fail' });
		})
	);
	return out.sort((p, q) => q.ratio - p.ratio);
}

// ---- gro's five roles, and export ----
export const ROLES = ['Background', 'Tile', 'Primary', 'Secondary', 'Text'] as const;
/**
 * Which colour is which of gro's roles (indexes into `colours`), guessed: Base the darkest (the lightest when more
 * colours are very light than very dark), Text the opposite end, Surface the one nearest Base, Primary and Secondary the most
 * colourful of the rest. With fewer than five colours some are used twice.
 */
export function roles(colours: string[]): number[] {
	const l = colours.map((c) => toHsl(c)[2]);
	// Light when more colours are very light than very dark (bright accents do not count either way); a tie is dark.
	const light = l.filter((x) => x > 75).length > l.filter((x) => x < 35).length;
	const byL = colours.map((_, i) => i).sort((a, b) => (light ? l[b]! - l[a]! : l[a]! - l[b]!));
	const base = byL[0]!, text = byL.at(-1)!;
	const rest = byL.slice(1, -1);
	const surface = rest[0] ?? base;
	const vivid = rest.slice(1).sort((a, b) => toHsl(colours[b]!)[1] - toHsl(colours[a]!)[1]);
	const primary = vivid[0] ?? rest[0] ?? text;
	const secondary = vivid[1] ?? primary;
	return [base, surface, primary, secondary, text];
}

export function exportAs(colours: string[], kind: 'css' | 'hex' | 'json'): string {
	if (kind === 'css') return `:root {\n${colours.map((c, i) => `\t--colour-${i + 1}: ${c};`).join('\n')}\n}`;
	if (kind === 'json') return JSON.stringify(colours);
	return colours.join(', ');
}

/** Stored values, never throwing on bad data. */
export function readColours(raw: unknown): string[] | null {
	try {
		const v = JSON.parse(String(raw || ''));
		const ok = Array.isArray(v) ? v.map((c) => (typeof c === 'string' ? cleanHex(c) : null)) : [];
		return ok.length >= MIN && ok.length <= MAX && ok.every(Boolean) ? (ok as string[]) : null;
	} catch {
		return null;
	}
}
export function readSaved(raw: unknown): string[][] {
	try {
		const v = JSON.parse(String(raw || '[]'));
		return Array.isArray(v) ? v.map((p) => readColours(JSON.stringify(p))).filter((p): p is string[] => !!p) : [];
	} catch {
		return [];
	}
}

/** `list` with the item at `from` moved to `to` (dragging a colour bar, owner, 2026-10-14). */
export function move<T>(list: T[], from: number, to: number): T[] {
	const out = [...list];
	const [item] = out.splice(from, 1);
	out.splice(Math.max(0, Math.min(to, out.length)), 0, item!);
	return out;
}
