// LED Sign (owner's calls, 2026-10-07): a cheap, old dot-matrix sign, not a modern one. Lines scroll past one
// after another, in a 5 × 7 dot font, jumping a whole dot at a time; words in braces fill themselves in from gro's
// own data (time, weather, the public IP, the machine) and from free services (dad jokes, quotes, facts,
// advice), fetched by gro's server once a day (insults, {joke}, {chuck} and {kanye} taken out, owner,
// 2026-10-08). Random mix puts a random one of everything between the lines.
// Classic LED colours only (owner): it ignores the palette on purpose. Pure TypeScript.

import { paintHex, type Roles } from '#lib/modules/paint.js';
/** The 5 × 7 font, one byte per dot column (lowest bit the top row), as the classic LCD and LED sign chips. */
const GLYPHS: Record<string, number[]> = {
	' ': [0, 0, 0], '!': [0x5f], '"': [0x07, 0, 0x07], '#': [0x14, 0x7f, 0x14, 0x7f, 0x14], $: [0x24, 0x2a, 0x7f, 0x2a, 0x12],
	'%': [0x23, 0x13, 0x08, 0x64, 0x62], '&': [0x36, 0x49, 0x56, 0x20, 0x50], "'": [0x07], '(': [0x1c, 0x22, 0x41], ')': [0x41, 0x22, 0x1c],
	'*': [0x2a, 0x1c, 0x7f, 0x1c, 0x2a], '+': [0x08, 0x08, 0x3e, 0x08, 0x08], ',': [0x50, 0x30], '-': [0x08, 0x08, 0x08, 0x08], '.': [0x60, 0x60],
	'/': [0x20, 0x10, 0x08, 0x04, 0x02], '0': [0x3e, 0x51, 0x49, 0x45, 0x3e], '1': [0x42, 0x7f, 0x40], '2': [0x72, 0x49, 0x49, 0x49, 0x46],
	'3': [0x21, 0x41, 0x49, 0x4d, 0x33], '4': [0x18, 0x14, 0x12, 0x7f, 0x10], '5': [0x27, 0x45, 0x45, 0x45, 0x39], '6': [0x3c, 0x4a, 0x49, 0x49, 0x31],
	'7': [0x41, 0x21, 0x11, 0x09, 0x07], '8': [0x36, 0x49, 0x49, 0x49, 0x36], '9': [0x46, 0x49, 0x49, 0x29, 0x1e], ':': [0x36, 0x36], ';': [0x56, 0x36],
	'<': [0x08, 0x14, 0x22, 0x41], '=': [0x14, 0x14, 0x14, 0x14, 0x14], '>': [0x41, 0x22, 0x14, 0x08], '?': [0x02, 0x01, 0x59, 0x09, 0x06],
	'@': [0x3e, 0x41, 0x5d, 0x59, 0x4e], A: [0x7c, 0x12, 0x11, 0x12, 0x7c], B: [0x7f, 0x49, 0x49, 0x49, 0x36], C: [0x3e, 0x41, 0x41, 0x41, 0x22],
	D: [0x7f, 0x41, 0x41, 0x41, 0x3e], E: [0x7f, 0x49, 0x49, 0x49, 0x41], F: [0x7f, 0x09, 0x09, 0x09, 0x01], G: [0x3e, 0x41, 0x41, 0x51, 0x73],
	H: [0x7f, 0x08, 0x08, 0x08, 0x7f], I: [0x41, 0x7f, 0x41], J: [0x20, 0x40, 0x41, 0x3f, 0x01], K: [0x7f, 0x08, 0x14, 0x22, 0x41],
	L: [0x7f, 0x40, 0x40, 0x40, 0x40], M: [0x7f, 0x02, 0x1c, 0x02, 0x7f], N: [0x7f, 0x04, 0x08, 0x10, 0x7f], O: [0x3e, 0x41, 0x41, 0x41, 0x3e],
	P: [0x7f, 0x09, 0x09, 0x09, 0x06], Q: [0x3e, 0x41, 0x51, 0x21, 0x5e], R: [0x7f, 0x09, 0x19, 0x29, 0x46], S: [0x26, 0x49, 0x49, 0x49, 0x32],
	T: [0x01, 0x01, 0x7f, 0x01, 0x01], U: [0x3f, 0x40, 0x40, 0x40, 0x3f], V: [0x1f, 0x20, 0x40, 0x20, 0x1f], W: [0x3f, 0x40, 0x38, 0x40, 0x3f],
	X: [0x63, 0x14, 0x08, 0x14, 0x63], Y: [0x03, 0x04, 0x78, 0x04, 0x03], Z: [0x61, 0x51, 0x49, 0x45, 0x43], '[': [0x7f, 0x41, 0x41],
	'\\': [0x02, 0x04, 0x08, 0x10, 0x20], ']': [0x41, 0x41, 0x7f], '^': [0x04, 0x02, 0x01, 0x02, 0x04], _: [0x40, 0x40, 0x40, 0x40, 0x40],
	'`': [0x01, 0x02], a: [0x20, 0x54, 0x54, 0x54, 0x78], b: [0x7f, 0x48, 0x44, 0x44, 0x38], c: [0x38, 0x44, 0x44, 0x44, 0x20],
	d: [0x38, 0x44, 0x44, 0x48, 0x7f], e: [0x38, 0x54, 0x54, 0x54, 0x18], f: [0x08, 0x7e, 0x09, 0x01, 0x02], g: [0x0c, 0x52, 0x52, 0x52, 0x3e],
	h: [0x7f, 0x08, 0x04, 0x04, 0x78], i: [0x44, 0x7d, 0x40], j: [0x20, 0x40, 0x44, 0x3d], k: [0x7f, 0x10, 0x28, 0x44], l: [0x41, 0x7f, 0x40],
	m: [0x7c, 0x04, 0x18, 0x04, 0x78], n: [0x7c, 0x08, 0x04, 0x04, 0x78], o: [0x38, 0x44, 0x44, 0x44, 0x38], p: [0x7c, 0x14, 0x14, 0x14, 0x08],
	q: [0x08, 0x14, 0x14, 0x18, 0x7c], r: [0x7c, 0x08, 0x04, 0x04, 0x08], s: [0x48, 0x54, 0x54, 0x54, 0x20], t: [0x04, 0x3f, 0x44, 0x40, 0x20],
	u: [0x3c, 0x40, 0x40, 0x20, 0x7c], v: [0x1c, 0x20, 0x40, 0x20, 0x1c], w: [0x3c, 0x40, 0x30, 0x40, 0x3c], x: [0x44, 0x28, 0x10, 0x28, 0x44],
	y: [0x0c, 0x50, 0x50, 0x50, 0x3c], z: [0x44, 0x64, 0x54, 0x4c, 0x44], '{': [0x08, 0x36, 0x41], '|': [0x7f], '}': [0x41, 0x36, 0x08],
	'~': [0x08, 0x04, 0x08, 0x10, 0x08], '°': [0x06, 0x09, 0x09, 0x06],
	// Swedish letters and a few more, squeezed under their dots as the old signs did.
	Å: [0x78, 0x16, 0x15, 0x16, 0x78], Ä: [0x78, 0x15, 0x14, 0x15, 0x78], Ö: [0x38, 0x45, 0x44, 0x45, 0x38], å: [0x20, 0x54, 0x55, 0x54, 0x78],
	ä: [0x20, 0x55, 0x54, 0x55, 0x78], ö: [0x38, 0x45, 0x44, 0x45, 0x38], é: [0x38, 0x54, 0x56, 0x55, 0x18], ü: [0x3c, 0x41, 0x40, 0x21, 0x7c],
	Ü: [0x3c, 0x41, 0x40, 0x41, 0x3c], '’': [0x07], '‘': [0x07], '“': [0x07, 0, 0x07], '”': [0x07, 0, 0x07], '–': [0x08, 0x08, 0x08, 0x08], '—': [0x08, 0x08, 0x08, 0x08, 0x08, 0x08]
};
export const ROWS = 7;

/** A line as dot columns (one 7-bit number each), a dark column between letters. Letters it has no dots for
 * become their plain form when there is one (é → e), else ?. */
export function columns(text: string): number[] {
	const out: number[] = [];
	for (const ch of text) {
		const g = GLYPHS[ch] ?? GLYPHS[ch.normalize('NFD').replace(/[̀-ͯ]/g, '')] ?? (/\s/.test(ch) ? GLYPHS[' '] : GLYPHS['?']);
		out.push(...g!, 0);
	}
	return out;
}

/** What can stand between lines (owner, 2026-10-14), drawn on the sign's seven rows: a column of dots each
 * (lowest bit the top row). The logos are small dot versions, as a cheap sign would have them. */
export const MARKS: Record<string, { name: string; dots: number[] }> = {
	grologo: { name: 'gro logo', dots: [0x1c, 0x22, 0x49, 0x55, 0x49, 0x6a, 0x5c, 0x48, 0x48, 0x30] }, // drawn by the owner as their own mark, 2026-10-16; first and the default
	star: { name: 'Star', dots: [0x44, 0x6c, 0x3e, 0x1f, 0x3e, 0x6c, 0x44] },
	dot: { name: 'Dot', dots: [0x1c, 0x1c, 0x1c] },
	dash: { name: 'Dash  –', dots: [0x08, 0x08, 0x08, 0x08, 0x08] },
	bar: { name: 'Bar  |', dots: [0x7f] },
	pacman: { name: 'Pac-Man', dots: [0x1c, 0x3e, 0x7f, 0x77, 0x63, 0x22] },
	smile: { name: 'Smiling face', dots: [0x1c, 0x22, 0x55, 0x61, 0x55, 0x22, 0x1c] },
	own: { name: 'Your own', dots: [] }
};
/** The owner's own mark (Between lines → Your own, owner 2026-10-15), drawn in Edit on a grid as tall as the letters
 * and OWN_WIDE across: stored as each column's dots in hex, "1c,22,7f"; empty columns at either end left out. */
export const OWN_WIDE = 11;
export function ownMark(stored: unknown): number[] {
	const cols = String(stored ?? '').split(',').map((h) => parseInt(h, 16) & 0x7f).map((n) => (Number.isNaN(n) ? 0 : n)).slice(0, OWN_WIDE);
	const first = cols.findIndex((c) => c), last = cols.findLastIndex((c) => c);
	return first < 0 ? [] : cols.slice(first, last + 1);
}
/** Dark columns on each side of the mark (owner: twice the first 6). */
const GAP = 12;
/** What comes between one line and the next: a gap, the mark, a gap (owner: "space star space"). */
/** The gap, the mark between two lines, the gap: `mark` a name from MARKS, or the dots of the owner's own (an empty own
 * mark, or one taken out, is the gro logo). */
export const separator = (mark: string | number[] = 'grologo') => {
	const dots = Array.isArray(mark) ? mark : (MARKS[mark] ?? MARKS.grologo!).dots;
	return [...Array(GAP).fill(0), ...(dots.length ? dots : MARKS.grologo!.dots), ...Array(GAP).fill(0)];
};

/** A mark's columns carry this bit as well, above the seven rows, so the sign can draw the mark in its own colour
 * (owner, 2026-11-24). */
export const MARK = 1 << 7;

/** One step of the ticker (owner, 2026-10-14: the lines in a row, not one at a time): everything moves one dot left;
 * when the end of what is on the board shows, the next line (`more`, its dots, or null when there is none yet)
 * joins after the separator; what scrolled far past is dropped, so the stream stays short. When it all has
 * scrolled past and nothing joined, the caller starts the next line from the right. */
export function step(dots: number[], at: number, cols: number, more: () => number[] | null, mark: string | number[] = 'grologo'): { dots: number[]; at: number } {
	at--;
	if (dots.length && at + dots.length <= cols) {
		const next = more();
		if (next) dots = [...dots, ...separator(mark).map((c) => (c ? c | MARK : c)), ...next];
	}
	if (at < -60) {
		const cut = -at - 30;
		[dots, at] = [dots.slice(cut), at + cut];
	}
	return { dots, at };
}

/** Round ends (owner, 2026-10-14): whether a dot at (x, y) lies inside a board of width w and height h whose left
 * and right ends are half circles. */
export const inStadium = (x: number, y: number, w: number, h: number) => {
	const r = h / 2;
	const cx = x < r ? r : x > w - r ? w - r : x;
	return Math.hypot(x - cx, y - r) <= r;
};

/** The sign's colour (owner, 2026-10-15; the classic LED colours before, which still show on a sign set to one): one
 * module colour (paint.ts: Auto is Primary), followed when the palette changes. `palette` is the page's, by role. */
export const ROLES = ['tile', 'primary', 'secondary', 'text', 'surface', 'base'] as const;
const CLASSIC: Record<string, { on: string; edge?: string }> = {
	red: { on: '#ff2a1a' }, amber: { on: '#ffa31a' }, green: { on: '#3dff4a' }, pink: { on: '#ff3dc5' }, blue: { on: '#3d8bff' }, white: { on: '#f2f2e6' },
	two: { on: '#3dff4a', edge: '#ff2a1a' }
};
export function ledColour(c: unknown, palette: Roles = {}): { on: string; edge?: string } {
	const k = String(c ?? '');
	if (CLASSIC[k]) return CLASSIC[k];
	return { on: paintHex(k, palette.primary ?? CLASSIC.red!.on, palette) || 'transparent' };
}

// ---- what fills itself in ----

/** The words that come from somewhere, for the hint in Modules. `{time}` and the other clock words are Text's. */
export const SOURCES = {
	'{weather}': 'the weather where the Place is',
	'{ip}': 'the public IP address',
	'{cpu}': 'CPU use',
	'{memory}': 'memory use',
	'{temp}': 'CPU temperature',
	'{uptime}': 'how long the machine has been on',
	'{dadjoke}': 'a dad joke (icanhazdadjoke)',
	'{quote}': 'the quote of the day (ZenQuotes)',
	'{fact}': 'the useless fact of the day',
	'{advice}': 'a piece of advice (Advice Slip)'
} as const;
export type Source = keyof typeof SOURCES;

/** The free services (no key), each read once a day by gro's server, and what is said from their answer. */
export const SERVICES: Partial<Record<Source, { url: string; read: (body: string) => string }>> = {
	'{dadjoke}': { url: 'https://icanhazdadjoke.com/', read: (b) => (b.trim().startsWith('{') ? JSON.parse(b).joke : b) },
	'{quote}': { url: 'https://zenquotes.io/api/today', read: (b) => ((q) => `“${q.q}” – ${q.a}`)(JSON.parse(b)[0]) },
	'{fact}': { url: 'https://uselessfacts.jsph.pl/api/v2/facts/today', read: (b) => JSON.parse(b).text },
	'{advice}': { url: 'https://api.adviceslip.com/advice', read: (b) => JSON.parse(b).slip.advice },
};
export const DAY = 24 * 60 * 60 * 1000;

/** Every source word in `text`. */
export const sourcesIn = (text: string) => (Object.keys(SOURCES) as Source[]).filter((w) => text.includes(w));

/** The lines to show, one after another: the typed lines (blank ones left out), and with Random mix a random
 * thing (`pick`) after each, or only random things when no line is typed. */
export function playlist(lines: string, random: boolean, pick: () => string): string[] {
	const typed = lines.split('\n').map((l) => l.trim()).filter(Boolean);
	if (!random) return typed;
	return typed.length ? typed.flatMap((l) => [l, pick()]) : [pick()];
}

/** `text` with its source words filled in from `known` (a word not known yet is left out, so a line never shows
 * a raw {word}). Clock words are filled by livetext.ts first. */
export function fillSources(text: string, known: Partial<Record<Source, string>>): string {
	return (Object.keys(SOURCES) as Source[])
		.reduce((t, w) => t.replaceAll(w, known[w] ?? ''), text)
		.replace(/\{(insult|rude|joke|chuck|kanye)\}/g, '') // words taken out (2026-10-08), still in older signs' lines
		.replace(/\s{2,}/g, ' ')
		.trim();
}

/** Readings of gro's machine (/api/system), as the sign says them. */
export function machineWords(m: { uptime: number; cpu: { percent: number; temp: number | null }; memory: { total: number; used: number } }): Partial<Record<Source, string>> {
	const d = Math.floor(m.uptime / 86400), h = Math.floor((m.uptime % 86400) / 3600);
	return {
		'{cpu}': `CPU ${Math.round(m.cpu.percent)}%`,
		'{memory}': `MEM ${Math.round((m.memory.used / Math.max(1, m.memory.total)) * 100)}%`,
		...(m.cpu.temp != null ? { '{temp}': `${Math.round(m.cpu.temp)}°C` } : {}),
		'{uptime}': `UP ${d ? `${d}d ` : ''}${h}h`
	};
}
