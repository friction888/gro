// QR handoff (owner, 2026-10-07): a link pasted on the tile as a QR code, to open it on the phone. Made in the
// browser by `uqr` (MIT, no dependencies). Pure TypeScript.
import { contrast } from '#lib/theme.js';
import { encode } from 'uqr';

/** `text` as one SVG path of dark squares on a `size` × `size` grid, with a quiet edge of `border` squares (the
 * blank margin scanners need); null when there is nothing, or too much for a QR code. Error correction M: still
 * reads with a little of it hidden or scuffed. */
export function qrPath(text: string, border = 2): { size: number; d: string } | null {
	if (!text.trim()) return null;
	try {
		const { data, size } = encode(text, { ecc: 'M', border });
		let d = '';
		data.forEach((row, y) => row.forEach((dark, x) => dark && (d += `M${x} ${y}h1v1h-1z`)));
		return { size, d };
	} catch {
		return null; // too long
	}
}

/** The QR code's colours from a palette: the pair that differs most, dark squares on a light plate (phones read
 * that best), whatever the tile. */
export function qrInk(palette: string[]): { dark: string; light: string } {
	const p = palette.length ? palette : ['#1b1c44', '#eef0ff'];
	let best: [string, string] = [p[0]!, p.at(-1)!];
	for (const a of p) for (const b of p) if (contrast(a, b) > contrast(...best)) best = [a, b];
	const [x, y] = best;
	return contrast(x, '#000000') < contrast(y, '#000000') ? { dark: x, light: y } : { dark: y, light: x };
}
