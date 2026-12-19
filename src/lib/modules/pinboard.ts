// Board (owner's calls, 2026-10-06; "a murder board, not for murders"): a large board in a window where anything
// pasted or dropped is pinned: a link (clickable, with its page's title and site icon), a note (lines starting
// with * or - become bullets, links and **bold** work), a post-it, a picture (resizable). Pieces sit at board
// pixels; the view is where the window looks and how near. Pure TypeScript.
import { rich } from '#lib/modules/notetext.js';

/** `frame` (owner, 2026-11-16): a named area behind the rest; what lies in it moves with it (`carry`). Its name is `text`. */
export type Kind = 'note' | 'postit' | 'link' | 'image' | 'frame';
/** `colour`: a post-it's colour, an index into its palette colours. */
/** A link with `src` (a picture in gro's store) is a card: the picture, its title and `about` (where it is from). */
export type Piece = { id: string; kind: Kind; x: number; y: number; w: number; h: number; text?: string; url?: string; title?: string; src?: string; colour?: number; about?: string };
export type View = { x: number; y: number; zoom: number };
/** An end of a string or arrow: a piece (by id; it follows the piece) or a point on the board. */
export type End = string | [number, number];
/** Drawn on the board: a string between two pieces, an arrow from anywhere to anywhere, or a pen line. */
export type Mark =
	| { id: string; kind: 'string' | 'arrow'; from: End; to: End; colour: string }
	| { id: string; kind: 'ink'; points: [number, number][]; colour: string; width: number };

export const ZOOM = { min: 0.2, max: 2.5 };
export const clampZoom = (z: number) => Math.min(ZOOM.max, Math.max(ZOOM.min, z));
export const SIZES: Record<Kind, [number, number]> = { note: [240, 150], postit: [180, 180], link: [280, 76], image: [320, 240], frame: [480, 320] };
export const IMAGE_SIZE = 1000; // px: a picture is kept at most this big

const IMAGE = /\.(png|jpe?g|gif|webp|avif|svg)(\?.*)?$/i;
/** What pasted or dropped text becomes: a web address alone is a link (a picture's address, a picture), else a note. */
export function classify(text: string): { kind: 'link' | 'image'; url: string } | { kind: 'note'; text: string } {
	const t = text.trim();
	if (/^https?:\/\/\S+$/i.test(t)) return { kind: IMAGE.test(new URL(t).pathname) ? 'image' : 'link', url: t };
	return { kind: 'note', text: t };
}

/** A note as safe HTML: lines starting with "* " or "- " become a bulleted list, the rest paragraphs; links and
 * **bold** as in the Note module (escaped first, so nothing typed can run). */
export function noteHtml(text: string): string {
	let out = '', list = false;
	for (const line of text.split('\n')) {
		const bullet = line.match(/^\s*[*-]\s+(.*)$/);
		if (bullet && !list) (out += '<ul>'), (list = true);
		if (!bullet && list) (out += '</ul>'), (list = false);
		out += bullet ? `<li>${rich(bullet[1]!)}</li>` : line.trim() ? `<p>${rich(line)}</p>` : '';
	}
	return list ? out + '</ul>' : out;
}

/** A page's title from its HTML (og:title first, then <title>), or ''. */
export function titleOf(html: string): string {
	const og = html.match(/<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)["']/i)?.[1];
	const t = og ?? html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? '';
	return t
		.replace(/&amp;/g, '&')
		.replace(/&quot;/g, '"')
		.replace(/&#0?39;|&apos;/g, "'")
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, 200);
}

/** Where a new piece of `size` goes, as near `at` (its middle) as it can without covering another: tried at `at`,
 * then in widening rings around it, 16 px clear of every piece. Its top-left corner. */
export function freeSpot(all: Piece[], at: [number, number], size: [number, number]): [number, number] {
	const pieces = all.filter((o) => o.kind !== 'frame'); // a frame is room to put things in, not in the way
	const gap = 16;
	const free = (x: number, y: number) => pieces.every((o) => x + size[0] + gap <= o.x || o.x + o.w + gap <= x || y + size[1] + gap <= o.y || o.y + o.h + gap <= y);
	const [cx, cy] = [Math.round(at[0] - size[0] / 2), Math.round(at[1] - size[1] / 2)];
	const step = 40;
	for (let ring = 0; ring <= 40; ring++) {
		// This ring's spots, nearest first.
		const spots: [number, number][] = [];
		for (let i = -ring; i <= ring; i++) spots.push([i, -ring], [i, ring], [-ring, i], [ring, i]);
		spots.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
		for (const [dx, dy] of spots) if (free(cx + dx * step, cy + dy * step)) return [cx + dx * step, cy + dy * step];
	}
	return [cx, cy];
}

const centre = (p: Piece): [number, number] => [p.x + p.w / 2, p.y + p.h / 2];

/** Whether board point `pt` lies in frame `f`. */
const within = (f: Piece, [x, y]: [number, number]) => x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h;
/**
 * A frame moved by `dx`, `dy` carries what lies in it (owner, 2026-11-16: a sketch is many pen lines, each its own):
 * pieces whose middle is in it (smaller frames too), pen lines whose middle is in it, and the loose ends of
 * arrows that are in it. `frame` is where it was when the move began; `pieces` and `marks` as they were then.
 */
export function carry(frame: Piece, pieces: Piece[], marks: Mark[], dx: number, dy: number): { pieces: Piece[]; marks: Mark[] } {
	const by = ([x, y]: [number, number]): [number, number] => [x + dx, y + dy];
	const inkMiddle = (pts: [number, number][]): [number, number] => {
		const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
		return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
	};
	return {
		pieces: pieces.map((p) => (p.id === frame.id || within(frame, centre(p)) ? { ...p, x: p.x + dx, y: p.y + dy } : p)),
		marks: marks.map((m) => {
			if (m.kind === 'ink') return m.points.length && within(frame, inkMiddle(m.points)) ? { ...m, points: m.points.map(by) } : m;
			const end = (e: End): End => (typeof e !== 'string' && within(frame, e) ? by(e) : e);
			return { ...m, from: end(m.from), to: end(m.to) };
		})
	};
}
/** Where the line from a piece's middle toward `to` leaves the piece. */
export function edgeToward(p: Piece, to: [number, number]): [number, number] {
	const [cx, cy] = centre(p), dx = to[0] - cx, dy = to[1] - cy;
	if (!dx && !dy) return [cx, cy];
	const k = Math.min(dx ? p.w / 2 / Math.abs(dx) : Infinity, dy ? p.h / 2 / Math.abs(dy) : Infinity, 1);
	return [cx + dx * k, cy + dy * k];
}
/** A string's or arrow's two ends on the board: at the edge of a piece it is tied to, else its point. Null when
 * a piece it was tied to is gone. */
export function ends(m: Extract<Mark, { from: End }>, pieces: Piece[]): [[number, number], [number, number]] | null {
	const find = (e: End) => (typeof e === 'string' ? pieces.find((p) => p.id === e) ?? null : e);
	const a = find(m.from), b = find(m.to);
	if (!a || !b) return null;
	const mid = (x: Piece | [number, number]) => (Array.isArray(x) ? x : centre(x));
	return [Array.isArray(a) ? a : edgeToward(a, mid(b)), Array.isArray(b) ? b : edgeToward(b, mid(a))];
}
/** A string hangs a little, as a real one would: a curve sagging downward by a tenth of its length. */
export function stringD([a, b]: [[number, number], [number, number]]): string {
	const sag = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.1;
	return `M${a[0]} ${a[1]}Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 + sag} ${b[0]} ${b[1]}`;
}
/** An arrow: a straight line and its head at `b`. */
export function arrowD([a, b]: [[number, number], [number, number]], size = 14): string {
	const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
	const wing = (s: number) => `${b[0] - size * Math.cos(t + s)} ${b[1] - size * Math.sin(t + s)}`;
	return `M${a[0]} ${a[1]}L${b[0]} ${b[1]}M${wing(0.45)}L${b[0]} ${b[1]}L${wing(-0.45)}`;
}
/** A pen line through its points, smoothed (curves through the middles between points). */
export function inkD(points: [number, number][]): string {
	if (points.length < 3) return points.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('');
	let d = `M${points[0]![0]} ${points[0]![1]}`;
	for (let i = 1; i < points.length - 1; i++) {
		const [p, q] = [points[i]!, points[i + 1]!];
		d += `Q${p[0]} ${p[1]} ${(p[0] + q[0]) / 2} ${(p[1] + q[1]) / 2}`;
	}
	const last = points.at(-1)!;
	return d + `L${last[0]} ${last[1]}`;
}
/** A string's, arrow's or pen line's path; '' when a piece it was tied to is gone. */
export function markD(m: Mark, pieces: Piece[]): string {
	if (m.kind === 'ink') return inkD(m.points);
	const e = ends(m, pieces);
	return e ? (m.kind === 'string' ? stringD(e) : arrowD(e)) : '';
}
/** The marks left when piece `id` goes: its strings and arrows go with it, pen lines stay. */
export const untie = (marks: Mark[], id: string): Mark[] => marks.filter((m) => m.kind === 'ink' || (m.from !== id && m.to !== id));
/** Pen lines' points and arrows' loose ends as 1 × 1 pieces, so Fit takes them in too. */
export const markDots = (marks: Mark[]): Piece[] =>
	marks.flatMap((m) => (m.kind === 'ink' ? m.points : [m.from, m.to].filter((e): e is [number, number] => typeof e !== 'string'))).map(([x, y]): Piece => ({ id: '', kind: 'note', x, y, w: 1, h: 1 }));
/** The box dragged out from `from` to `at`, in whole units. */
export const frameRect = (from: [number, number], at: [number, number]) => ({
	x: Math.round(Math.min(from[0], at[0])),
	y: Math.round(Math.min(from[1], at[1])),
	w: Math.round(Math.abs(at[0] - from[0])),
	h: Math.round(Math.abs(at[1] - from[1]))
});
/** Whether an arrow from `from` to `to` is long enough to keep: tied to a piece, or more than 12 screen px. */
export const farEnough = (from: End, to: End, zoom: number) =>
	typeof from === 'string' || typeof to === 'string' || Math.hypot(from[0] - to[0], from[1] - to[1]) > 12 / zoom;
/** The text dropped or pasted: the first address of a uri-list (its # lines are comments), else the plain text. */
export const droppedText = (uriList: string, plain: string) => uriList.split('\n').find((l) => l && !l.startsWith('#')) || plain;
/** A picture's size once kept (at most IMAGE_SIZE px), and its size pinned on the board (at most 320 wide). */
export function pictureSizes(w: number, h: number): { kept: [number, number]; pinned: [number, number] } {
	const k = Math.min(1, IMAGE_SIZE / Math.max(w, h));
	const kept: [number, number] = [Math.round(w * k), Math.round(h * k)];
	const pw = Math.min(320, kept[0]);
	return { kept, pinned: [pw, Math.round((pw * kept[1]) / kept[0])] };
}

/** The view that shows every piece (with room around), in a window `w` × `h`. */
export function fit(pieces: Piece[], w: number, h: number): View {
	if (!pieces.length) return { x: w / 2, y: h / 2, zoom: 1 };
	const x0 = Math.min(...pieces.map((p) => p.x)), y0 = Math.min(...pieces.map((p) => p.y));
	const x1 = Math.max(...pieces.map((p) => p.x + p.w)), y1 = Math.max(...pieces.map((p) => p.y + p.h));
	const zoom = clampZoom(Math.min(1, (w - 80) / (x1 - x0), (h - 80) / (y1 - y0)));
	return { zoom, x: w / 2 - ((x0 + x1) / 2) * zoom, y: h / 2 - ((y0 + y1) / 2) * zoom };
}

/** Zoom to `zoom` keeping the board point under (`px`, `py`) (window pixels) where it is. */
export function zoomAt(v: View, zoom: number, px: number, py: number): View {
	const z = clampZoom(zoom);
	return { zoom: z, x: px - ((px - v.x) / v.zoom) * z, y: py - ((py - v.y) / v.zoom) * z };
}

/** The board point under window pixel (`px`, `py`). */
export const toBoard = (v: View, px: number, py: number): [number, number] => [(px - v.x) / v.zoom, (py - v.y) / v.zoom];

/** Stored values, never throwing on bad data. */
export function readPieces(raw: unknown): Piece[] {
	try {
		const v = JSON.parse(String(raw || '[]'));
		return Array.isArray(v) ? v.filter((p) => typeof p?.id === 'string' && p.kind in SIZES && [p.x, p.y, p.w, p.h].every(Number.isFinite)) : [];
	} catch {
		return [];
	}
}
export function readMarks(raw: unknown): Mark[] {
	try {
		const v = JSON.parse(String(raw || '[]'));
		return Array.isArray(v) ? v.filter((m) => typeof m?.id === 'string' && (m.kind === 'ink' ? Array.isArray(m.points) : (m.kind === 'string' || m.kind === 'arrow') && m.from != null && m.to != null)) : [];
	} catch {
		return [];
	}
}
export function readView(raw: unknown): View | null {
	try {
		const v = JSON.parse(String(raw || ''));
		return [v?.x, v?.y, v?.zoom].every(Number.isFinite) ? { x: v.x, y: v.y, zoom: clampZoom(v.zoom) } : null;
	} catch {
		return null;
	}
}

/** One of a Board module's boards (owner, 2026-10-07: several boards, as named tabs). `landing`: the Landing board. */
export type Sheet = { name: string; pieces: Piece[]; marks: Mark[]; view?: View; landing?: true };
/** A module's boards, never throwing, at least one. Boards from before there were several (pieces, marks and view
 * kept straight in the values) become the first. */
export function readBoards(values: Record<string, unknown>): Sheet[] {
	try {
		const v = JSON.parse(String(values.boards || '[]'));
		const ok = Array.isArray(v) ? v.filter((b) => typeof b?.name === 'string') : [];
		if (ok.length)
			return ok.map((b) => ({ name: b.name, pieces: readPieces(JSON.stringify(b.pieces)), marks: readMarks(JSON.stringify(b.marks)), ...(readView(JSON.stringify(b.view)) ? { view: readView(JSON.stringify(b.view))! } : {}), ...(b.landing === true ? { landing: true as const } : {}) }));
	} catch {
		/* the old way, below */
	}
	const view = readView(values.view);
	return [{ name: 'Board 1', pieces: readPieces(values.pieces), marks: readMarks(values.marks), ...(view ? { view } : {}) }];
}
/** A name for a new board: "Board 2", or the next one not taken (Landing not counted). */
export function nextName(boards: Sheet[]): string {
	let n = boards.filter((b) => !b.landing).length + 1;
	while (boards.some((b) => b.name === `Board ${n}`)) n++;
	return `Board ${n}`;
}

/** Landing (owner, 2026-10-23): the board where things land, Notes dragged onto board's tile and pages saved from the
 * browser; always the first, never deleted or renamed. */
export const LANDING = 'Landing';

/** The boards with the Landing board first, made if there is none (only one is kept). */
export function withLanding(boards: Sheet[]): Sheet[] {
	const landing = boards.find((b) => b.landing);
	return [landing ?? { name: LANDING, pieces: [], marks: [], landing: true }, ...boards.filter((b) => !b.landing)];
}

/** A Board module's values with `pieces` (their place left to this) put on its Landing board, beside what landed
 * last (right of it, the next row when far out), never covering anything. The new `boards` value. */
export function land(values: Record<string, unknown>, add: Omit<Piece, 'x' | 'y'>[]): string {
	const boards = withLanding(readBoards(values));
	const sheet = boards[0]!;
	for (const p of add) sheet.pieces = [...sheet.pieces, placeAfter(sheet.pieces, p)];
	return JSON.stringify(boards);
}

/** `p` placed beside the last of `pieces` (right of it, the next row when far out), covering nothing. */
export function placeAfter(pieces: Piece[], p: Omit<Piece, 'x' | 'y'>): Piece {
	const last = pieces.at(-1);
	const at: [number, number] = last ? (last.x + last.w > 1400 ? [p.w / 2, last.y + last.h + 16 + p.h / 2] : [last.x + last.w + 16 + p.w / 2, last.y + p.h / 2]) : [p.w / 2, p.h / 2];
	const [x, y] = freeSpot(pieces, at, [p.w, p.h]);
	return { ...p, x, y } as Piece;
}

/** A Note's text as a piece for the board: a post-it when short, a note when longer. */
export function notePiece(id: string, text: string): Omit<Piece, 'x' | 'y'> {
	const kind: Kind = text.length <= 60 && !text.includes('\n') ? 'postit' : 'note';
	return { id, kind, w: SIZES[kind][0], h: SIZES[kind][1], text };
}

/** A page saved to board, as a link piece: a card with its picture and where it is from when it has a picture
 * (owner, 2026-10-23: News, YouTube, Wikipedia, Movies), else a strip with its title. */
export const CARD: [number, number] = [240, 230];
export const linkPiece = (id: string, url: string, title: string, extra: { src?: string; about?: string } = {}): Omit<Piece, 'x' | 'y'> => ({
	id,
	kind: 'link',
	w: extra.src ? CARD[0] : SIZES.link[0],
	h: extra.src ? CARD[1] : SIZES.link[1],
	url,
	title: title || url,
	...(extra.src ? { src: extra.src } : {}),
	...(extra.about ? { about: extra.about.slice(0, 80) } : {})
});

/** One board (owner, 2026-10-23: every board tile opens the same boards): the boards of the boardSets there were, made one.
 * Their Landing boards become one (pieces lined up after each other, marks kept); every other board follows, a name
 * already taken getting a number ("Ideas 2"). None: Landing and an empty Board 1, as a new board. */
export function mergeBoards(boardSets: Sheet[][]): Sheet[] {
	if (!boardSets.length) return withLanding([{ name: 'Board 1', pieces: [], marks: [] }]);
	const landing: Sheet = { name: LANDING, pieces: [], marks: [], landing: true };
	const rest: Sheet[] = [];
	for (const sheets of boardSets)
		for (const b of withLanding(sheets)) {
			if (b.landing) {
				for (const p of b.pieces) landing.pieces = [...landing.pieces, placeAfter(landing.pieces, p)];
				landing.marks = [...landing.marks, ...b.marks];
				continue;
			}
			let name = b.name, n = 1;
			while ([landing, ...rest].some((o) => o.name === name)) name = `${b.name} ${++n}`;
			rest.push({ ...b, name });
		}
	return [landing, ...rest];
}
