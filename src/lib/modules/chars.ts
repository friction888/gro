// Special Characters (owner's list, 2026-10-09; SpecialChars.svelte): the common characters, the latest copied
// and how many fit on the tile. Pure.

/** The common characters, in the owner's order: [character, name]. */
export const COMMON: [string, string][] = [
	['–', 'En dash'], ['—', 'Em dash'], ['×', 'Multiplication sign'], ['÷', 'Division sign'], ['±', 'Plus-minus'],
	['≈', 'Almost equal'], ['≠', 'Not equal'], ['≤', 'Less than or equal'], ['≥', 'Greater than or equal'], ['°', 'Degree'],
	['→', 'Right arrow'], ['←', 'Left arrow'], ['↑', 'Up arrow'], ['↓', 'Down arrow'], ['•', 'Bullet'],
	['…', 'Ellipsis'], ['©', 'Copyright'], ['®', 'Registered'], ['™', 'Trademark'], ['€', 'Euro'],
	['£', 'Pound'], ['$', 'Dollar'], ['§', 'Section'], ['‘', 'Left single quote'], ['’', 'Right single quote (apostrophe)'],
	['“', 'Left double quote'], ['”', 'Right double quote'], ['«', 'Left guillemet'], ['»', 'Right guillemet'], ['\u00a0', 'Non-breaking space']
];
const NAMES = new Map(COMMON);
export const charName = (c: string) => NAMES.get(c) ?? `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`;
/** What the button shows: an invisible character gets a word. */
export const charLabel = (c: string) => (c === '\u00a0' ? 'NBSP' : c);

export const LATEST = 8;
/** The stored list (JSON) read safely: strings only, at most eight. */
export function readLatest(s: unknown): string[] {
	try {
		const v = JSON.parse(String(s));
		return Array.isArray(v) ? v.filter((c): c is string => typeof c === 'string' && c.length > 0).slice(0, LATEST) : [];
	} catch {
		return [];
	}
}
/** `c` copied: to the front, once, at most eight. */
export const addLatest = (list: string[], c: string) => [c, ...list.filter((x) => x !== c)].slice(0, LATEST);

/**
 * How the buttons fit a `width` × `height` box: the biggest button size from `max` down to `min` at which
 * everything shows; when nothing fits even at `min`, Latest first, then as many rows of Common as are left.
 * `caption`: a section title's height. `gap`: between buttons and between sections.
 */
export function fit(width: number, height: number, latest: number, common: number, o = { min: 28, max: 44, gap: 4, caption: 16 }) {
	const { min, max, gap, caption } = o;
	const cols = (s: number) => Math.max(1, Math.floor((width + gap) / (s + gap)));
	const rowsH = (rows: number, s: number) => (rows ? rows * (s + gap) - gap : 0);
	const section = (n: number, s: number) => (n ? caption + rowsH(Math.ceil(n / cols(s)), s) : 0);
	for (let s = max; s >= min; s--) {
		if (section(latest, s) + (latest && common ? gap : 0) + section(common, s) <= height) return { size: s, latest, common };
	}
	const c = cols(min);
	const rowsFit = (h: number) => Math.max(0, Math.floor((h - caption + gap) / (min + gap)));
	const l = Math.min(latest, rowsFit(height) * c);
	const left = height - (l ? section(l, min) + gap : 0);
	return { size: min, latest: l, common: Math.min(common, rowsFit(left) * c) };
}
