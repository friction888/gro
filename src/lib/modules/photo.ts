// A photo's crop and turn (owner, 2026-10-30, print's Photo tab; since 2026-11-16 draw's Print, where the photo is
// used), and a file's size in words. All in the browser. Pure, tested.

/** A crop as parts of the (turned) picture, 0–1: where it starts and how much it takes. */
export type Crop = { x: number; y: number; w: number; h: number };
export const WHOLE: Crop = { x: 0, y: 0, w: 1, h: 1 };

/** The shapes to crop to, as width over height; 0 is the picture's own. */
export const ASPECTS: [label: string, ratio: number][] = [['Original', 0], ['1:1', 1], ['4:5', 4 / 5], ['3:2', 3 / 2], ['16:9', 16 / 9], ['9:16', 9 / 16]];

/** The biggest crop of a shape that fits the picture, in its middle. */
export function centreCrop(ratio: number, w: number, h: number): Crop {
	if (!ratio || !w || !h) return WHOLE;
	const own = w / h;
	if (own > ratio) {
		const cw = ratio / own;
		return { x: (1 - cw) / 2, y: 0, w: cw, h: 1 };
	}
	const ch = own / ratio;
	return { x: 0, y: (1 - ch) / 2, w: 1, h: ch };
}

/** The picture's size after quarter turns. */
export const turned = (w: number, h: number, turns: number): [number, number] => (turns % 2 ? [h, w] : [w, h]);

/** A file's size in words. */
export const bytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

/**
 * A photo's pixels turned (`turns` quarter turns clockwise) and then cropped to `ratio` in its middle (0: as it is):
 * Photo's crop and turn, now for draw's Print (owner, 2026-11-16: Photo is no mode of its own any more).
 */
export function framePixels(px: { width: number; height: number; data: Uint8ClampedArray | number[] }, ratio: number, turns: number): { width: number; height: number; data: Uint8ClampedArray } {
	let [w, h] = [px.width, px.height];
	let d = Uint8ClampedArray.from(px.data);
	const t = ((Math.round(turns) % 4) + 4) % 4;
	if (t) {
		const [W, H] = turned(w, h, t);
		const out = new Uint8ClampedArray(d.length);
		for (let y = 0; y < h; y++)
			for (let x = 0; x < w; x++) {
				const [nx, ny] = t === 1 ? [h - 1 - y, x] : t === 2 ? [w - 1 - x, h - 1 - y] : [y, w - 1 - x];
				out.set(d.subarray((y * w + x) * 4, (y * w + x) * 4 + 4), (ny * W + nx) * 4);
			}
		[d, w, h] = [out, W, H];
	}
	if (!ratio) return { width: w, height: h, data: d };
	const c = centreCrop(ratio, w, h);
	const [cx, cy, cw, ch] = [Math.round(c.x * w), Math.round(c.y * h), Math.max(1, Math.round(c.w * w)), Math.max(1, Math.round(c.h * h))];
	const out = new Uint8ClampedArray(cw * ch * 4);
	for (let y = 0; y < ch; y++) out.set(d.subarray(((cy + y) * w + cx) * 4, ((cy + y) * w + cx + cw) * 4), y * cw * 4);
	return { width: cw, height: ch, data: out };
}
