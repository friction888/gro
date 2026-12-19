// The Google Fonts the Font pairing tester offers (owner, 2026-10-07): popular ones of every kind. gro's server
// fetches and keeps them (src/lib/server/fonts.ts); only these can be asked for, so it is no open door to Google.

export const FONT_KINDS: Record<string, string[]> = {
	Sans: ['Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Work Sans', 'Nunito', 'Raleway', 'Source Sans 3', 'Rubik', 'Karla', 'Manrope', 'DM Sans', 'Space Grotesk', 'IBM Plex Sans', 'Outfit', 'Plus Jakarta Sans', 'Figtree', 'Archivo', 'Barlow', 'Mulish', 'Josefin Sans', 'Sora'],
	Serif: ['Playfair Display', 'Merriweather', 'Lora', 'EB Garamond', 'Cormorant Garamond', 'Libre Baskerville', 'Crimson Pro', 'Source Serif 4', 'PT Serif', 'Fraunces', 'DM Serif Display', 'Bitter', 'Noto Serif', 'Spectral', 'Instrument Serif'],
	Display: ['Bebas Neue', 'Oswald', 'Anton', 'Abril Fatface', 'Archivo Black', 'Alfa Slab One', 'Righteous', 'Lobster', 'Bungee', 'Syne', 'Unbounded', 'Big Shoulders Display', 'Tilt Neon'],
	Mono: ['JetBrains Mono', 'IBM Plex Mono', 'Fira Code', 'Space Mono', 'DM Mono', 'Roboto Mono', 'Special Elite'],
	Handwriting: ['Caveat', 'Dancing Script', 'Pacifico', 'Permanent Marker']
};
export const FONT_NAMES = Object.values(FONT_KINDS).flat();
export const kindOf = (name: string) => Object.entries(FONT_KINDS).find(([, l]) => l.includes(name))?.[0] ?? 'Sans';
/** A CSS font stack for a Google font: the font, then its kind's fallback. */
export const stack = (name: string) => `'${name}', ${{ Serif: 'serif', Mono: 'monospace', Handwriting: 'cursive' }[kindOf(name)] ?? 'sans-serif'}`;

/** Font weights by name (owner, 2026-10-08: weights in the Font pairing tester). */
export const WEIGHTS: Record<number, string> = { 100: 'Thin', 200: 'Extra light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Extra bold', 900: 'Black' };
/** The weights a font's stylesheet has, lightest first; regular and bold when it says nothing (not loaded). */
export function weightsIn(css: string): number[] {
	const found = [...new Set([...css.matchAll(/font-weight:\s*(\d+)/g)].map((m) => Number(m[1])))].sort((a, b) => a - b);
	return found.length ? found : [400, 700];
}
/** The weight closest to `w` that the font has. */
export const nearest = (w: number, have: number[]) => have.reduce((best, x) => (Math.abs(x - w) < Math.abs(best - w) ? x : best), have[0] ?? w);
