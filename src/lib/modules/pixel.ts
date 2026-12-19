// draw's Pixel mode (owner, 2026-10-29: "for people who wanna draw pixel graphics"): a small canvas of square
// pixels (16 to 128 across), drawn zoomed in with Pencil, Line, Fill and Eraser. A picture is its size, the
// colours it uses, and one character a pixel ('.' none, else which colour), so it stays small in the dashboard.
// Pure: drawing rules and what is drawn, as SVG.

export type PixelArt = { w: number; h: number; colours: string[]; data: string };
export const SIZES = [16, 32, 64, 128];
const ALPHA = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ+/';
export const blankPixel = (n = 32): PixelArt => ({ w: n, h: n, colours: [], data: '.'.repeat(n * n) });

/** Stored pictures, never throwing on bad data; at least one. */
export function readPixels(raw: unknown): PixelArt[] {
	try {
		const v = JSON.parse(String(raw || '[]'));
		const ok = Array.isArray(v) ? v.filter((a) => SIZES.includes(a?.w) && SIZES.includes(a?.h) && Array.isArray(a?.colours) && typeof a?.data === 'string' && a.data.length === a.w * a.h) : [];
		return ok.length ? ok.map(({ w, h, colours, data }) => ({ w, h, colours, data })) : [blankPixel()];
	} catch {
		return [blankPixel()];
	}
}

/** A pixel's colour, or null when none. */
export function colourAt(a: PixelArt, x: number, y: number): string | null {
	const c = a.data[y * a.w + x];
	return c && c !== '.' ? (a.colours[ALPHA.indexOf(c)] ?? null) : null;
}

/** Pixels set to a colour, or cleared (null). Colours no longer used are let go, so there is always room. */
export function paint(a: PixelArt, cells: [number, number][], colour: string | null): PixelArt {
	let colours = a.colours;
	let data = a.data.split('');
	let mark = '.';
	if (colour) {
		let k = colours.indexOf(colour);
		if (k < 0 && colours.length >= ALPHA.length) {
			// Full: keep only the colours still in use, renumbered.
			const used = [...new Set(data.filter((c) => c !== '.'))];
			const kept = used.map((c) => colours[ALPHA.indexOf(c)]!);
			data = data.map((c) => (c === '.' ? c : ALPHA[used.indexOf(c)]!));
			colours = kept;
		}
		if (k < 0 || colours !== a.colours) k = colours.indexOf(colour);
		if (k < 0) (colours = [...colours, colour]), (k = colours.length - 1);
		mark = ALPHA[k]!;
	}
	for (const [x, y] of cells) if (x >= 0 && y >= 0 && x < a.w && y < a.h) data[y * a.w + x] = mark;
	return { ...a, colours, data: data.join('') };
}

/** Every pixel on a straight line from one to the other (Bresenham's). */
export function line([x0, y0]: [number, number], [x1, y1]: [number, number]): [number, number][] {
	const out: [number, number][] = [];
	const [dx, dy] = [Math.abs(x1 - x0), -Math.abs(y1 - y0)];
	const [sx, sy] = [x0 < x1 ? 1 : -1, y0 < y1 ? 1 : -1];
	let err = dx + dy;
	for (;;) {
		out.push([x0, y0]);
		if (x0 === x1 && y0 === y1) return out;
		const e2 = 2 * err;
		if (e2 >= dy) (err += dy), (x0 += sx);
		if (e2 <= dx) (err += dx), (y0 += sy);
	}
}

/** The pixels joined to this one (side by side, not corner to corner) that have its colour: what Fill paints. */
export function area(a: PixelArt, x: number, y: number): [number, number][] {
	const want = a.data[y * a.w + x];
	if (want === undefined) return [];
	const seen = new Uint8Array(a.w * a.h);
	const out: [number, number][] = [];
	const todo: [number, number][] = [[x, y]];
	while (todo.length) {
		const [px, py] = todo.pop()!;
		if (px < 0 || py < 0 || px >= a.w || py >= a.h) continue;
		const i = py * a.w + px;
		if (seen[i] || a.data[i] !== want) continue;
		seen[i] = 1;
		out.push([px, py]);
		todo.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
	}
	return out;
}

/** The picture at another size, kept from the top left (cut off, or room added, on the right and at the bottom). */
export function resize(a: PixelArt, n: number): PixelArt {
	let data = '';
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data += x < a.w && y < a.h ? a.data[y * a.w + x] : '.';
	return { w: n, h: n, colours: a.colours, data };
}

/** What is drawn, as the inside of an SVG one unit a pixel: one path a colour, each run along a row one rectangle. */
export function pixelSvg(a: PixelArt): string {
	const runs = new Map<string, string>();
	for (let y = 0; y < a.h; y++)
		for (let x = 0; x < a.w; x++) {
			const c = a.data[y * a.w + x]!;
			if (c === '.') continue;
			const start = x;
			while (x + 1 < a.w && a.data[y * a.w + x + 1] === c) x++;
			runs.set(c, (runs.get(c) ?? '') + `M${start} ${y}h${x + 1 - start}v1h${start - x - 1}z`);
		}
	return [...runs].map(([c, d]) => `<path d="${d}" fill="${a.colours[ALPHA.indexOf(c)]}"/>`).join('');
}

/** The picture as an SVG file, `scale` px a pixel. */
export const pixelFile = (a: PixelArt, scale = 16) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${a.w} ${a.h}" width="${a.w * scale}" height="${a.h * scale}" shape-rendering="crispEdges">${pixelSvg(a)}</svg>`;
