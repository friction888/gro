// gro's colour picker's sums (ColourPicker.svelte): hex to hue, saturation and brightness and back. Pure.

/** Hue 0 to 360, saturation and brightness 0 to 1. */
export type Hsv = [h: number, s: number, v: number];

export function toHsv(hex: string): Hsv {
	const n = parseInt(hex.replace('#', ''), 16) || 0;
	const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255) as [number, number, number];
	const max = Math.max(r, g, b);
	const d = max - Math.min(r, g, b);
	const h = !d ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return [(h * 60 + 360) % 360, max ? d / max : 0, max];
}

export function fromHsv([h, s, v]: Hsv): string {
	const f = (k: number) => {
		const x = (k + h / 60) % 6;
		return Math.round((v - v * s * Math.max(0, Math.min(x, 4 - x, 1))) * 255);
	};
	return '#' + [f(5), f(3), f(1)].map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** A colour's everyday name from its hue ("Pink", "Turquoise"), or Black, White or Grey when it has little colour. */
export function colourName(hex: string): string {
	const [h, s, v] = toHsv(hex);
	if (v < 0.15) return 'Black';
	if (s < 0.15) return v > 0.85 ? 'White' : 'Grey';
	const HUES: [number, string][] = [[12, 'Red'], [35, 'Orange'], [48, 'Amber'], [68, 'Yellow'], [155, 'Green'], [195, 'Turquoise'], [250, 'Blue'], [290, 'Purple'], [335, 'Pink'], [360, 'Red']];
	return HUES.find(([top]) => h < top)![1];
}
