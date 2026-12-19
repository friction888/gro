// print's Poster tab (owner, 2026-10-30): a page of text boxes, shapes and pictures (each picture with a print effect if
// wanted) in a size (A4, A3, Square, Story, 16:9), moved and resized on a grid, saved as PNG or PDF. The page is 1000
// units wide, its height by its size. Pure: the page's rules, text wrapped into lines, the page as SVG for the
// preview, and a one-page PDF around a picture of it.

export type Size = 'a5' | 'a4' | 'a3' | 'square' | 'story' | 'wide';
/** Each size: its name, and its width and height in PDF points (1/72 inch), standing (A sizes turn with Landscape). */
export const SIZES: [Size, string, number, number][] = [
	['a5', 'A5', 419.53, 595.28],
	['a4', 'A4', 595.28, 841.89],
	['a3', 'A3', 841.89, 1190.55],
	['square', 'Square', 600, 600],
	['story', 'Story', 540, 960],
	['wide', '16:9', 960, 540]
];
export const PAGE_W = 1000;
/** Whether a size turns (A5, A4, A3: owner, 2026-10-30). */
export const turns = (s: Size) => s === 'a5' || s === 'a4' || s === 'a3';
/** The page's width and height in points, standing or lying. */
export function points(s: Size, landscape = false): [number, number] {
	const [, , w, h] = SIZES.find(([k]) => k === s) ?? SIZES[1]!;
	return landscape && turns(s) ? [h, w] : [w, h];
}
export const pageH = (s: Size, landscape = false) => {
	const [w, h] = points(s, landscape);
	return Math.round((PAGE_W * h) / w);
};
/** How many pixels across a saved PNG is: 300 dots an inch for the A sizes, 2400 for the screen ones. */
export const pixelsAcross = (s: Size, landscape = false) => (turns(s) ? Math.round((points(s, landscape)[0] / 72) * 300) : 2400);

export type Effect = 'none' | 'halftone' | 'dither' | 'duotone' | 'riso';
export const EFFECTS: [Effect, string][] = [['none', 'None'], ['halftone', 'Halftone'], ['dither', 'Dither'], ['duotone', 'Duotone'], ['riso', 'Riso']];

/** `turn`: degrees round its middle; `flipX`, `flipY`: mirrored across it (owner, 2026-10-30). */
type Box = { id: string; x: number; y: number; w: number; h: number; turn?: number; flipX?: boolean; flipY?: boolean };
/** `over`: the text's colour where it lies over a shape below it (owner, 2026-10-30), none when unset. */
export type TextItem = Box & { kind: 'text'; text: string; font: string; size: number; bold: boolean; colour: string; align: 'left' | 'center' | 'right'; over?: string };
export type ShapeItem = Box & { kind: 'shape'; shape: 'rect' | 'circle' | 'line'; colour: string };
export type PictureItem = Box & { kind: 'picture'; src: string; effect: Effect };
export type Item = TextItem | ShapeItem | PictureItem;
export type Poster = { size: Size; landscape?: boolean; background: string; items: Item[] };

export const GRID = 10;
const id = () => Math.random().toString(36).slice(2, 10);
/** A number on the grid, when snapping. */
export const snap = (v: number, on = true) => (on ? Math.round(v / GRID) * GRID : Math.round(v));

/** New items, in the middle of the page, in the given colour. */
export const newText = (h: number, colour: string, font: string): TextItem => ({ id: id(), kind: 'text', x: 100, y: snap(h / 2 - 60), w: 800, h: 120, text: 'Headline', font, size: 90, bold: true, colour, align: 'center' });
export const newShape = (shape: ShapeItem['shape'], h: number, colour: string): ShapeItem => ({ id: id(), kind: 'shape', shape, x: 350, y: snap(h / 2 - 150), w: 300, h: shape === 'line' ? 20 : 300, colour });
export const newPicture = (src: string, h: number, ratio = 1): PictureItem => {
	const w = 600;
	const ph = Math.min(snap(w / ratio), h - 100);
	return { id: id(), kind: 'picture', x: 200, y: snap((h - ph) / 2), w, h: ph, src, effect: 'none' };
};

/** An item moved, kept on the page. */
export function moved(it: Item, dx: number, dy: number, h: number, on = true): Item {
	return { ...it, x: Math.min(PAGE_W - GRID, Math.max(-it.w + GRID, snap(it.x + dx, on))), y: Math.min(h - GRID, Math.max(-it.h + GRID, snap(it.y + dy, on))) };
}
/** An item's bottom-right corner moved: its size, at least a grid step. */
export function resized(it: Item, dw: number, dh: number, on = true): Item {
	return { ...it, w: Math.max(GRID * 2, snap(it.w + dw, on)), h: Math.max(GRID, snap(it.h + dh, on)) };
}
/** An item to the front (last drawn) or the back. */
export function reorder(items: Item[], itemId: string, to: 'front' | 'back'): Item[] {
	const it = items.find((x) => x.id === itemId);
	if (!it) return items;
	const rest = items.filter((x) => x.id !== itemId);
	return to === 'front' ? [...rest, it] : [it, ...rest];
}

/** How wide a line is at a size: measured in its font where that can be done (the page), else guessed (a letter about
 * 0.55 of the size wide, bold 0.6). */
export type Measure = (line: string, size: number, bold: boolean) => number;
const guess: Measure = (line, size, bold) => line.length * size * (bold ? 0.6 : 0.55);

/** Text in lines that fit a width, at a size: its own line breaks kept, long lines broken between words. */
export function wrap(text: string, size: number, width: number, bold = false, measure: Measure = guess): string[] {
	return text.split('\n').flatMap((para) => {
		const lines: string[] = [];
		let line = '';
		for (const word of para.split(/\s+/).filter(Boolean)) {
			if (line && measure(line + ' ' + word, size, bold) > width) lines.push(line), (line = word);
			else line = line ? line + ' ' + word : word;
		}
		return [...lines, line];
	});
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** An item's turn and flips, round its middle, as a matrix [a, b, c, d, e, f] (what SVG and a canvas both take). */
export function matrixOf(it: Box): [number, number, number, number, number, number] {
	const [cx, cy] = [it.x + it.w / 2, it.y + it.h / 2];
	const t = ((it.turn ?? 0) * Math.PI) / 180;
	const [sx, sy] = [it.flipX ? -1 : 1, it.flipY ? -1 : 1];
	const [cos, sin] = [Math.cos(t), Math.sin(t)];
	const [a, b, c, d] = [cos * sx, sin * sx, -sin * sy, cos * sy];
	const r = (v: number) => Math.round(v * 1e6) / 1e6 + 0; // + 0: no −0
	return [r(a), r(b), r(c), r(d), r(cx - a * cx - c * cy), r(cy - b * cx - d * cy)];
}
/** The transform attribute for an item, '' when it is neither turned nor flipped. */
export const transformOf = (it: Box) => (it.turn || it.flipX || it.flipY ? ` transform="matrix(${matrixOf(it).join(' ')})"` : '');
/** A point of an item, where it lands once the item is turned and flipped. */
export function placed(it: Box, x: number, y: number): [number, number] {
	const [a, b, c, d, e, f] = matrixOf(it);
	return [a * x + c * y + e, b * x + d * y + f];
}
/** A move of the pointer, in the item's own directions (so a turned item is resized along its own sides). */
export function local(it: Box, dx: number, dy: number): [number, number] {
	const [a, b, c, d] = matrixOf(it);
	const det = a * d - b * c;
	return [(d * dx - c * dy) / det, (-b * dx + a * dy) / det];
}

/** A text box as SVG: its lines, 1.15 times the size apart, aligned in its box. */
export function textSvg(t: TextItem, family: string, measure?: Measure): string {
	const lines = wrap(t.text, t.size, t.w, t.bold, measure);
	const x = t.align === 'left' ? t.x : t.align === 'right' ? t.x + t.w : t.x + t.w / 2;
	const anchor = t.align === 'left' ? 'start' : t.align === 'right' ? 'end' : 'middle';
	return `<text x="${x}" y="${t.y}" font-family="${esc(family)}" font-size="${t.size}" font-weight="${t.bold ? 700 : 400}" fill="${t.colour}" text-anchor="${anchor}"${transformOf(t)}>${lines.map((l, i) => `<tspan x="${x}" dy="${i ? t.size * 1.15 : t.size * 0.9}">${esc(l)}</tspan>`).join('')}</text>`;
}

/** A shape as SVG. */
export function shapeSvg(s: ShapeItem): string {
	const t = transformOf(s);
	if (s.shape === 'circle') return `<ellipse cx="${s.x + s.w / 2}" cy="${s.y + s.h / 2}" rx="${s.w / 2}" ry="${s.h / 2}" fill="${s.colour}"${t}/>`;
	if (s.shape === 'line') return `<rect x="${s.x}" y="${s.y + s.h / 2 - Math.max(2, s.h / 2) / 2}" width="${s.w}" height="${Math.max(2, s.h / 2)}" fill="${s.colour}"${t}/>`;
	return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="${s.colour}"${t}/>`;
}

/** The shapes below an item (drawn before it), whose shapes a text's `over` colour fills. */
export const shapesBelow = (items: Item[], it: Item) => items.slice(0, items.indexOf(it)).filter((x): x is ShapeItem => x.kind === 'shape');

/** The page as SVG for the preview; `pictures` gives each picture's inside (an image, or its print effect). */
export function posterSvg(p: Poster, fonts: Record<string, string>, pictures: Map<string, string>, measure?: (family: string) => Measure): string {
	const h = pageH(p.size, p.landscape);
	const body = p.items
		.map((it) => {
			if (it.kind === 'text') {
				const [family, m] = [fonts[it.font] ?? it.font, measure?.(fonts[it.font] ?? it.font)];
				const below = it.over ? shapesBelow(p.items, it) : [];
				if (!below.length) return textSvg(it, family, m);
				// Over shapes, another colour: the text again in that colour, cut to the shapes below it.
				return `${textSvg(it, family, m)}<clipPath id="over-${it.id}">${below.map(shapeSvg).join('')}</clipPath><g clip-path="url(#over-${it.id})">${textSvg({ ...it, colour: it.over! }, family, m)}</g>`;
			}
			if (it.kind === 'shape') return shapeSvg(it);
			const inside = pictures.get(it.id) ?? `<image href="${esc(it.src)}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice"/>`;
			return `<g${transformOf(it)}><svg x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" overflow="hidden">${inside}</svg></g>`;
		})
		.join('');
	return `<rect width="${PAGE_W}" height="${h}" fill="${p.background}"/>${body}`;
}

/** Stored pages read, anything missing or wrong from `start`. */
export function readPoster(raw: unknown, start: Poster): Poster {
	try {
		const v = JSON.parse(String(raw ?? ''));
		const items = Array.isArray(v?.items) ? v.items.filter((it: Item) => typeof it?.id === 'string' && ['text', 'shape', 'picture'].includes(it?.kind) && [it.x, it.y, it.w, it.h].every(Number.isFinite)) : start.items;
		return { size: SIZES.some(([k]) => k === v?.size) ? v.size : start.size, landscape: v?.landscape === true, background: /^#[0-9a-f]{6}$/i.test(v?.background) ? v.background : start.background, items };
	} catch {
		return start;
	}
}

/** A one-page PDF holding a JPEG of the page, the page `w` × `h` points. */
export const pdfOf = (jpeg: Uint8Array, px: number, py: number, w: number, h: number) => pdfPages([{ jpeg, px, py }], w, h);

/**
 * A PDF of pages, each a JPEG filling a page `w` × `h` points (story's sheets, 2026-10-30): the few objects a PDF
 * needs, written out by hand (no library), each picture as it is (DCTDecode).
 */
export function pdfPages(pages: { jpeg: Uint8Array; px: number; py: number }[], w: number, h: number): Uint8Array {
	const enc = new TextEncoder();
	const parts: Uint8Array[] = [];
	const offsets: number[] = [];
	let length = 0;
	const put = (b: Uint8Array | string) => {
		const bytes = typeof b === 'string' ? enc.encode(b) : b;
		parts.push(bytes);
		length += bytes.length;
	};
	const obj = (n: number, body: string | (() => void)) => {
		offsets[n] = length;
		put(`${n} 0 obj\n`);
		typeof body === 'string' ? put(body) : body();
		put('\nendobj\n');
	};
	const [W, H] = [w.toFixed(2), h.toFixed(2)];
	const draw = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
	// Objects: 1 catalogue, 2 pages, then three for each page (the page, its picture, its drawing).
	const n = pages.length;
	const page = (i: number) => 3 + i * 3;
	put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
	obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
	obj(2, `<< /Type /Pages /Kids [${pages.map((_, i) => `${page(i)} 0 R`).join(' ')}] /Count ${n} >>`);
	pages.forEach(({ jpeg, px, py }, i) => {
		obj(page(i), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${page(i) + 1} 0 R >> >> /Contents ${page(i) + 2} 0 R >>`);
		obj(page(i) + 1, () => {
			put(`<< /Type /XObject /Subtype /Image /Width ${px} /Height ${py} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
			put(jpeg);
			put('\nendstream');
		});
		obj(page(i) + 2, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
	});
	const count = 3 + n * 3;
	const xref = length;
	put(`xref\n0 ${count}\n0000000000 65535 f \n${offsets.slice(1, count).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
	const out = new Uint8Array(length);
	let at = 0;
	for (const b of parts) out.set(b, at), (at += b.length);
	return out;
}
