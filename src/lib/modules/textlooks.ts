// Text's appearances (owner, 2026-11-30): Plain, LED sign, Split-flap, Neon sign and Typewriter. The pure parts:
// letters wrapped one by one for Neon and Typewriter, the split-flap's drum. Pure TypeScript.

export const APPEARANCES: [value: string, label: string][] = [
	['plain', 'Plain'],
	['led', 'LED sign'],
	['flap', 'Split-flap'],
	['neon', 'Neon sign'],
	['typewriter', 'Typewriter']
];

/** Each appearance's tile, set when it is picked: the sign's board, the flaps' black housing, the wall behind the
 * neon, the typewriter's paper (exceptions to colours from the palette, as the LED board was). */
export const BOARDS: Record<string, string> = { plain: 'surface', led: '#0b0b0a', flap: '#101012', neon: '#0d0b10', typewriter: '#f1ece0' };

/** The appearances whose words come in pages, an empty line between them (owner, 2026-11-30). */
export const PAGED = ['flap', 'neon', 'typewriter'];
/** Words as pages: split at empty lines, empty pages left out; one page when there are none. */
export function toPages(text: string): string[] {
	const pages = text.split(/\n[ \t]*\n/).map((p) => p.replace(/^\n+|\n+$/g, '')).filter((p) => p.trim());
	return pages.length ? pages : [text];
}

/** Google fonts the appearances are drawn in (fetched and kept by gro's server; the fallback until then). */
export const LOOK_FONTS: Record<string, string> = { neon: 'Tilt Neon', typewriter: 'Special Elite' };

/** The same number for the same place every time, 0 to 1. */
export const noise = (a: number, b: number) => ((((a * 73856093) ^ (b * 19349663)) >>> 0) % 1000) / 1000;

/** A typed letter's look: how hard its key hit (ink), a little up or down and askew, and now and then a side that
 * barely touched the paper (`fade`: the half that came out faint), as on a worn typewriter. */
export function typed(i: number, code: number): string {
	const [a, b, c, d] = [noise(i, code), noise(code, i + 7), noise(i + 13, code * 3), noise(i * 5 + 1, code + 11)];
	const ink = a < 0.12 ? 0.42 + a : a > 0.9 ? 1 : 0.7 + a * 0.3;
	const parts = [`--ink:${ink.toFixed(2)}`, `transform:translateY(${((b - 0.5) * 0.07).toFixed(3)}em) rotate(${((c - 0.5) * 3.2).toFixed(1)}deg)`];
	if (d < 0.14) parts.push(`--fade:${d < 0.07 ? 'to top' : 'to bottom'}`, '--faint:rgb(0 0 0 / 0.22)');
	if (a > 0.94) parts.push('text-shadow:0 0 0.04em currentColor');
	return parts.join(';');
}

/** The tube's letter that flickers (one, always the same for the same words): its index among the letters. */
export const flickering = (text: string) => {
	const letters = [...text].filter((ch) => ch.trim()).length;
	return letters ? [...text].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % letters : -1;
};

/** `html` (the words with their marks, escaped) with each letter in a span of its own, styled for the appearance;
 * tags and spaces left as they are, an entity (&amp;) one letter. */
export function perLetter(html: string, look: string): string {
	const flick = look === 'neon' ? flickering(html.replace(/<[^>]+>/g, '')) : -1;
	let n = 0;
	return html.replace(/(<[^>]+>)|(&[#a-z0-9]+;|[^<\s])/gi, (all, tag: string | undefined, ch: string) => {
		if (tag) return tag;
		const i = n++;
		if (look === 'typewriter') return `<span class="l" style="--i:${i};${typed(i, ch.charCodeAt(ch.length > 1 ? 1 : 0))}">${ch}</span>`;
		return i === flick ? `<span class="l flick">${ch}</span>` : ch;
	});
}

/** Typed out (owner, 2026-11-30): how long after the one before each letter is struck, in ms: a little uneven, a
 * longer pause after a space and after a sentence, as someone typing. `text` is the words without tags. */
export function typingGaps(text: string): number[] {
	const letters = [...text.replace(/&[#a-z0-9]+;/gi, '&')];
	const gaps: number[] = [];
	let [prev, last] = ['', '']; // the character before, and the letter before
	for (const [i, ch] of letters.entries()) {
		if (ch.trim()) gaps.push(55 + noise(i, ch.charCodeAt(0)) * 110 + (/\s/.test(prev) ? 90 : 0) + (/[.,!?:;]/.test(last) ? 260 : 0));
		[prev, last] = [ch, ch.trim() ? ch : last];
	}
	return gaps;
}

/** A split-flap's drum, in the order its flaps come round. */
export const DRUM = " ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ0123456789.,:;-!?'/°&@#%+()";

/** The flaps a cell shows going from `from` to `to`: round the drum (letters by their capital), at most `max` of
 * them, the last ones before `to`; straight there for a character the drum does not have. */
export function flapPath(from: string, to: string, max = 10): string[] {
	if (from === to) return [];
	const [a, b] = [DRUM.indexOf(from.toUpperCase()), DRUM.indexOf(to.toUpperCase())];
	if (a < 0 || b < 0) return [to];
	const path: string[] = [];
	for (let k = (a + 1) % DRUM.length; k !== b; k = (k + 1) % DRUM.length) path.push(DRUM[k]!);
	path.push(to);
	return path.slice(-max);
}
