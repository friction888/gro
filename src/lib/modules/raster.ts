// raster (owner, 2026-10-28): a photo made to look printed. Halftone (dots, lines or squares on a turned grid),
// Dither (two colours, pixel by pixel), Duotone (dark to light between two colours) and Riso (the photo split into
// two or three inks, each a halftone at its own angle, printed over each other, a little off if wanted). Pure: the
// photo comes in as pixels; what is printed goes out as SVG paths (drawn on a canvas with Path2D, or exported).

export type Effect = 'halftone' | 'dither' | 'duotone' | 'riso';
export type Shape = 'dot' | 'line' | 'square';
export type Method = 'floyd' | 'atkinson' | 'bayer';
export type Raster = {
	effect: Effect;
	/** How many dots (or pixels, for Dither) across. */
	count: number;
	/** Halftone's grid turned, degrees. */
	angle: number;
	shape: Shape;
	method: Method;
	/** -100 to 100. */
	contrast: number;
	brightness: number;
	/** Halftone and Dither use the first, Duotone the first (dark) over the paper, Riso the first `layers`. */
	inks: string[];
	layers: number;
	paper: string;
	/** Riso's inks off register, tenths of a dot. */
	misprint: number;
};

/** Riso inks as RISO's own colour charts give them (owner, 2026-10-28: offered in the picker for any ink). Fixed
 * colours, an exception to the palette rule: they are the real inks' colours. */
export const RISO_INKS: [hex: string, name: string][] = [
	['#000000', 'Black'], ['#FF48B0', 'Fluorescent Pink'], ['#0078BF', 'Blue'], ['#FFE800', 'Yellow'], ['#FF665E', 'Red'], ['#F15060', 'Bright Red'], ['#FF6C2F', 'Orange'], ['#FF7477', 'Fluorescent Orange'],
	['#00A95C', 'Green'], ['#407060', 'Hunter Green'], ['#00838A', 'Teal'], ['#3255A4', 'Medium Blue'], ['#765BA7', 'Purple'], ['#914E72', 'Burgundy'], ['#BB8B41', 'Flat Gold'], ['#88898A', 'Light Gray']
];

export const EFFECTS: [Effect, string][] = [['halftone', 'Halftone'], ['dither', 'Dither'], ['duotone', 'Duotone'], ['riso', 'Riso']];
export const SHAPES: [Shape, string][] = [['dot', 'Dots'], ['line', 'Lines'], ['square', 'Squares']];
export const METHODS: [Method, string][] = [['floyd', 'Smooth'], ['atkinson', 'Crisp'], ['bayer', 'Pattern']];

/** Stored settings read, anything missing or wrong from `fallback`. */
export function readRaster(stored: unknown, fallback: Raster): Raster {
	let v: Partial<Raster> = {};
	try {
		v = typeof stored === 'string' ? JSON.parse(stored) : {};
	} catch {}
	const num = (x: unknown, lo: number, hi: number, d: number) => (typeof x === 'number' && isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
	const one = <T extends string>(x: unknown, list: [T, string][], d: T) => (list.some(([k]) => k === x) ? (x as T) : d);
	const hex = (x: unknown, d: string) => (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x : d);
	return {
		effect: one(v.effect, EFFECTS, fallback.effect),
		count: num(v.count, 20, 400, fallback.count),
		angle: num(v.angle, 0, 90, fallback.angle),
		shape: one(v.shape, SHAPES, fallback.shape),
		method: one(v.method, METHODS, fallback.method),
		contrast: num(v.contrast, -100, 100, fallback.contrast),
		brightness: num(v.brightness, -100, 100, fallback.brightness),
		inks: fallback.inks.map((d, i) => hex(v.inks?.[i], d)),
		layers: num(v.layers, 2, 3, fallback.layers),
		paper: hex(v.paper, fallback.paper),
		misprint: num(v.misprint, 0, 10, fallback.misprint)
	};
}

/** A photo's pixels, as a canvas gives them (RGBA, 0–255). */
export type Pixels = { width: number; height: number; data: Uint8ClampedArray | number[] };
/** The photo in cells: each cell's average colour, 0–1, see-through counted as white paper. */
export type Cells = { cols: number; rows: number; r: Float32Array; g: Float32Array; b: Float32Array };

/** The photo averaged into `cols` cells across (rows as many as its shape asks). */
export function toCells(px: Pixels, cols: number): Cells {
	cols = Math.max(1, Math.min(Math.round(cols), px.width));
	const rows = Math.max(1, Math.round((px.height * cols) / px.width));
	const n = cols * rows;
	const [r, g, b, k] = [new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n)];
	for (let y = 0; y < px.height; y++) {
		const row = Math.min(rows - 1, Math.floor((y * rows) / px.height)) * cols;
		for (let x = 0; x < px.width; x++) {
			const i = (y * px.width + x) * 4;
			const c = row + Math.min(cols - 1, Math.floor((x * cols) / px.width));
			const a = px.data[i + 3]! / 255;
			r[c]! += (px.data[i]! / 255) * a + 1 - a;
			g[c]! += (px.data[i + 1]! / 255) * a + 1 - a;
			b[c]! += (px.data[i + 2]! / 255) * a + 1 - a;
			k[c]!++;
		}
	}
	for (let c = 0; c < n; c++) [r[c], g[c], b[c]] = [r[c]! / k[c]!, g[c]! / k[c]!, b[c]! / k[c]!];
	return { cols, rows, r, g, b };
}

/** Contrast and brightness (each -100 to 100) on one channel, 0–1. */
export function adjust(v: number, contrast: number, brightness: number): number {
	const f = Math.tan(((contrast / 100 + 1) * Math.PI) / 4);
	return Math.min(1, Math.max(0, (v - 0.5) * f + 0.5 + brightness / 200));
}

/** How much ink each cell wants, 0 (paper) to 1 (all ink): its darkness. */
export function darkness(c: Cells, contrast = 0, brightness = 0): Float32Array {
	const out = new Float32Array(c.cols * c.rows);
	for (let i = 0; i < out.length; i++) out[i] = 1 - adjust(0.2126 * c.r[i]! + 0.7152 * c.g[i]! + 0.0722 * c.b[i]!, contrast, brightness);
	return out;
}

const rgb = (hex: string, least = 0.02) => [1, 3, 5].map((i) => Math.max(least, parseInt(hex.slice(i, i + 2), 16) / 255));

/**
 * Riso: the photo split into inks printed over each other. Each ink darkens the paper by its colour (inks
 * multiply), so in each cell how much of each ink (0–1) is worked out to come closest to the photo's colour.
 */
export function separate(c: Cells, inks: string[], paper: string, contrast = 0, brightness = 0): Float32Array[] {
	const p = rgb(paper);
	// Absorbance (how much each ink takes out of each channel), so inks over each other add up.
	const B = inks.map((ink) => rgb(ink).map((v, ch) => Math.max(0, -Math.log(Math.min(1, v / p[ch]!)))));
	const out = inks.map(() => new Float32Array(c.cols * c.rows));
	const a = new Float64Array(inks.length);
	for (let i = 0; i < c.r.length; i++) {
		const A = [c.r[i]!, c.g[i]!, c.b[i]!].map((v, ch) => Math.max(0, -Math.log(Math.max(0.02, adjust(v, contrast, brightness)) / p[ch]!)));
		a.fill(0);
		// Each ink in turn set to what fits best given the others, kept between 0 and 1; a few rounds settle it.
		for (let round = 0; round < 12; round++)
			for (let k = 0; k < inks.length; k++) {
				let [num, den] = [0, 0];
				for (let ch = 0; ch < 3; ch++) {
					let rest = A[ch]!;
					for (let j = 0; j < inks.length; j++) if (j !== k) rest -= a[j]! * B[j]![ch]!;
					num += rest * B[k]![ch]!;
					den += B[k]![ch]! ** 2;
				}
				a[k] = den ? Math.min(1, Math.max(0, num / den)) : 0;
			}
		for (let k = 0; k < inks.length; k++) out[k]![i] = a[k]!;
	}
	return out;
}

/** A value at any point of a grid of cells, in cell units (0 to cols), blended between the nearest four. */
function at(v: Float32Array, cols: number, rows: number, x: number, y: number): number {
	const fx = Math.min(cols - 1, Math.max(0, x - 0.5));
	const fy = Math.min(rows - 1, Math.max(0, y - 0.5));
	const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
	const [x1, y1] = [Math.min(cols - 1, x0 + 1), Math.min(rows - 1, y0 + 1)];
	const [tx, ty] = [fx - x0, fy - y0];
	const top = v[y0 * cols + x0]! * (1 - tx) + v[y0 * cols + x1]! * tx;
	const bottom = v[y1 * cols + x0]! * (1 - tx) + v[y1 * cols + x1]! * tx;
	return top * (1 - ty) + bottom * ty;
}

/** A dot's radius for how much of its cell it should cover: true to the area up to touching, then growing to
 * close the gaps, so full ink is solid. */
export function dotRadius(k: number): number {
	const touch = Math.PI / 4;
	return k <= touch ? Math.sqrt(k / Math.PI) : 0.5 + ((k - touch) / (1 - touch)) * (Math.SQRT1_2 - 0.5);
}

const n2 = (x: number) => Math.round(x * 100) / 100;

/**
 * A halftone of `v` (ink 0–1 per cell) as one SVG path in cell units: a grid of marks turned by `angle`, one per
 * cell, each as big as its ink. Lines are marks a cell long and as thick as the ink, so they join along the grid.
 * `shift`: the whole layer moved (Riso's misprint).
 */
export function halftone(v: Float32Array, cols: number, rows: number, shape: Shape, angle: number, shift: [number, number] = [0, 0]): string {
	const t = (angle * Math.PI) / 180;
	const [ux, uy, vx, vy] = [Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t)];
	// The turned grid's reach over the picture: its corners measured along both directions.
	const corners = [[0, 0], [cols, 0], [0, rows], [cols, rows]];
	const along = corners.map(([x, y]) => x! * ux + y! * uy);
	const across = corners.map(([x, y]) => x! * vx + y! * vy);
	let d = '';
	for (let j = Math.floor(Math.min(...across)) - 1; j <= Math.ceil(Math.max(...across)) + 1; j++)
		for (let i = Math.floor(Math.min(...along)) - 1; i <= Math.ceil(Math.max(...along)) + 1; i++) {
			const [x, y] = [(i + 0.5) * ux + (j + 0.5) * vx, (i + 0.5) * uy + (j + 0.5) * vy];
			if (x < -1 || y < -1 || x > cols + 1 || y > rows + 1) continue;
			const k = at(v, cols, rows, x, y);
			if (k < 0.02) continue;
			const [cx, cy] = [x + shift[0], y + shift[1]];
			if (shape === 'dot') {
				const r = dotRadius(k);
				d += `M${n2(cx - r)} ${n2(cy)}a${n2(r)} ${n2(r)} 0 1 0 ${n2(2 * r)} 0a${n2(r)} ${n2(r)} 0 1 0 ${n2(-2 * r)} 0`;
			} else {
				// A box turned with the grid: Squares as big as their ink, Lines a cell long and as thick as it.
				const [w, h] = shape === 'square' ? [Math.sqrt(k), Math.sqrt(k)] : [1.02, k];
				const p = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => [cx + a! * ux + b! * vx, cy + a! * uy + b! * vy]);
				d += 'M' + p.map(([a, b]) => `${n2(a!)} ${n2(b!)}`).join('L') + 'Z';
			}
		}
	return d;
}

/** Ink or paper per cell (1 = ink) from ink amounts 0–1. Smooth: Floyd–Steinberg; Crisp: Atkinson (more contrast,
 * lighter shadows); Pattern: an 8 × 8 Bayer grid (a regular cross-hatch). */
export function dither(v: Float32Array, cols: number, rows: number, method: Method): Uint8Array {
	const out = new Uint8Array(v.length);
	if (method === 'bayer') {
		let b = [[0]];
		for (let s = 1; s < 8; s *= 2) b = [...b.map((row) => [...row.map((x) => 4 * x), ...row.map((x) => 4 * x + 2)]), ...b.map((row) => [...row.map((x) => 4 * x + 3), ...row.map((x) => 4 * x + 1)])];
		for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) out[y * cols + x] = v[y * cols + x]! > (b[y % 8]![x % 8]! + 0.5) / 64 ? 1 : 0;
		return out;
	}
	const e = Float32Array.from(v);
	const spread: [number, number, number][] = method === 'floyd' ? [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]] : [[1, 0, 1 / 8], [2, 0, 1 / 8], [-1, 1, 1 / 8], [0, 1, 1 / 8], [1, 1, 1 / 8], [0, 2, 1 / 8]];
	for (let y = 0; y < rows; y++)
		for (let x = 0; x < cols; x++) {
			const i = y * cols + x;
			out[i] = e[i]! >= 0.5 ? 1 : 0;
			const err = e[i]! - out[i]!;
			for (const [dx, dy, w] of spread) if (x + dx >= 0 && x + dx < cols && y + dy < rows) e[i + dy * cols + dx]! += err * w;
		}
	return out;
}

/** Inked cells as one SVG path in cell units, each run along a row one rectangle. */
export function cellsPath(on: Uint8Array, cols: number, rows: number): string {
	let d = '';
	for (let y = 0; y < rows; y++)
		for (let x = 0; x < cols; x++) {
			if (!on[y * cols + x]) continue;
			const start = x;
			while (x + 1 < cols && on[y * cols + x + 1]) x++;
			d += `M${start} ${y}h${x + 1 - start}v1h${start - x - 1}z`;
		}
	return d;
}

/** Each Riso ink's own angle (as screens are turned in print, so the dots don't clash) and way off register. */
const RISO_TURN = [0, 30, 60];
const RISO_OFF: [number, number][] = [[0, 0], [1, -0.6], [-0.7, 0.9]];

/** What is printed, as layers of SVG paths in cell units over the paper (Duotone: none, it is drawn pixel by pixel). */
export function layers(c: Cells, s: Raster): { colour: string; d: string }[] {
	if (s.effect === 'duotone') return [];
	if (s.effect === 'riso') {
		const inks = s.inks.slice(0, s.layers);
		return separate(c, inks, s.paper, s.contrast, s.brightness).map((v, k) => ({
			colour: inks[k]!,
			d: halftone(v, c.cols, c.rows, s.shape, s.angle + RISO_TURN[k]!, [(RISO_OFF[k]![0] * s.misprint) / 10, (RISO_OFF[k]![1] * s.misprint) / 10])
		}));
	}
	const v = darkness(c, s.contrast, s.brightness);
	return [{ colour: s.inks[0]!, d: s.effect === 'dither' ? cellsPath(dither(v, c.cols, c.rows, s.method), c.cols, c.rows) : halftone(v, c.cols, c.rows, s.shape, s.angle) }];
}

/** Duotone: every cell between the paper (light) and the first ink (dark), as RGBA pixels. */
export function duotone(c: Cells, s: Raster): Uint8ClampedArray {
	const [ink, paper] = [rgb(s.inks[0]!, 0), rgb(s.paper, 0)];
	const v = darkness(c, s.contrast, s.brightness);
	const out = new Uint8ClampedArray(v.length * 4);
	for (let i = 0; i < v.length; i++) {
		for (let ch = 0; ch < 3; ch++) out[i * 4 + ch] = Math.round((paper[ch]! + (ink[ch]! - paper[ch]!) * v[i]!) * 255);
		out[i * 4 + 3] = 255;
	}
	return out;
}

/** The print as an SVG file, `width` px wide. Riso's inks multiply, as ink over ink does. */
export function toSvg(c: Cells, s: Raster, width: number): string {
	const height = Math.round((width * c.rows) / c.cols);
	const paths = layers(c, s)
		.map((l) => `<path d="${l.d}" fill="${l.colour}"${s.effect === 'riso' ? ' style="mix-blend-mode:multiply"' : ''}/>`)
		.join('');
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${c.cols} ${c.rows}"><rect width="${c.cols}" height="${c.rows}" fill="${s.paper}"/><g style="isolation:isolate">${paths}</g></svg>`;
}

// ---- In the browser: a photo read, the print drawn on a canvas (Path2D takes the same paths as the SVG) ----

/** A photo's pixels, at most `most` px across. */
export async function readPhoto(src: Blob, most = 2000): Promise<Pixels | null> {
	const img = await createImageBitmap(src).catch(() => null);
	if (!img) return null;
	const k = Math.min(1, most / img.width);
	const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) });
	const g = c.getContext('2d', { willReadFrequently: true })!;
	g.drawImage(img, 0, 0, c.width, c.height);
	return g.getImageData(0, 0, c.width, c.height);
}

/** The cells an effect works on: Duotone at the photo's own detail (up to `most`), the rest at Size. */
export const cellsFor = (px: Pixels, s: Raster, most = 1600) => toCells(px, s.effect === 'duotone' ? Math.min(px.width, most) : s.count);

/** The print drawn over the whole canvas. */
export function paint(canvas: HTMLCanvasElement, c: Cells, s: Raster) {
	const g = canvas.getContext('2d')!;
	g.setTransform(1, 0, 0, 1, 0, 0);
	g.globalCompositeOperation = 'source-over';
	g.fillStyle = s.paper;
	g.fillRect(0, 0, canvas.width, canvas.height);
	if (s.effect === 'duotone') {
		const small = Object.assign(document.createElement('canvas'), { width: c.cols, height: c.rows });
		small.getContext('2d')!.putImageData(new ImageData(duotone(c, s) as Uint8ClampedArray<ArrayBuffer>, c.cols, c.rows), 0, 0);
		g.imageSmoothingQuality = 'high';
		return g.drawImage(small, 0, 0, canvas.width, canvas.height);
	}
	g.setTransform(canvas.width / c.cols, 0, 0, canvas.height / c.rows, 0, 0);
	if (s.effect === 'riso') g.globalCompositeOperation = 'multiply';
	for (const l of layers(c, s)) {
		g.fillStyle = l.colour;
		g.fill(new Path2D(l.d));
	}
	g.globalCompositeOperation = 'source-over';
}
