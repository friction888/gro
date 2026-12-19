// story (owner, 2026-10-30): planning a story, of three kinds (owner: "Movie, Comic, Plot"), each keeping its own:
// Movie, a storyboard: frames in order, each a sketch or a photo drawn over (draw's Free), with its shot, the camera's
// move, how many seconds, and notes, in a frame shape, saved as a PDF of sheets, six frames to an A4 page lying down;
// Comic, pages of panels in a layout, each panel drawn in, with speech, thought and caption bubbles, a PDF of pages;
// Plot, acts or chapters of scene cards (title, where, who, what happens) with a small sketch if wanted, a PDF of the
// plot. Pure: their rules and layouts.

import { WIDTH, type FreeDrawing } from '#lib/modules/free.js';

export type Aspect = '16:9' | '4:3' | '1:1' | '9:16' | '2.39:1';
export const ASPECTS: [Aspect, number][] = [['16:9', 16 / 9], ['4:3', 4 / 3], ['1:1', 1], ['9:16', 9 / 16], ['2.39:1', 2.39]];
export const SHOTS = ['', 'Wide', 'Medium', 'Close-up', 'Extreme close-up', 'Over the shoulder', 'Point of view', 'Insert'];
export const MOVES = ['', 'Static', 'Pan', 'Tilt', 'Zoom in', 'Zoom out', 'Dolly', 'Tracking', 'Handheld'];

export type Frame = { id: string; drawing: FreeDrawing; shot: string; move: string; secs: number; notes: string };
export type Kind = 'movie' | 'comic' | 'plot';
export const KINDS: [Kind, string][] = [['movie', 'Movie'], ['comic', 'Comic'], ['plot', 'Plot']];

// ---- Comic: pages of panels ----

/** A comic page, 1000 units wide, A4's shape. */
export const PAGE_W = 1000;
export const PAGE_H = 1414;
const MARGIN = 40;
const GUTTER = 20;
export type Layout = 'one' | 'two' | 'three' | 'grid4' | 'grid6' | 'bigTop' | 'bigBottom' | 'side';
/** Each layout: its name and its panels as parts of the page inside the margins (x, y, w, h, 0–1). */
export const LAYOUTS: [Layout, string, [number, number, number, number][]][] = [
	['one', 'One panel', [[0, 0, 1, 1]]],
	['two', 'Two rows', [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]]],
	['three', 'Three rows', [[0, 0, 1, 1 / 3], [0, 1 / 3, 1, 1 / 3], [0, 2 / 3, 1, 1 / 3]]],
	['grid4', 'Four', [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]]],
	['grid6', 'Six', [[0, 0, 0.5, 1 / 3], [0.5, 0, 0.5, 1 / 3], [0, 1 / 3, 0.5, 1 / 3], [0.5, 1 / 3, 0.5, 1 / 3], [0, 2 / 3, 0.5, 1 / 3], [0.5, 2 / 3, 0.5, 1 / 3]]],
	['bigTop', 'Big on top', [[0, 0, 1, 0.6], [0, 0.6, 0.5, 0.4], [0.5, 0.6, 0.5, 0.4]]],
	['bigBottom', 'Big below', [[0, 0, 0.5, 0.4], [0.5, 0, 0.5, 0.4], [0, 0.4, 1, 0.6]]],
	['side', 'Tall side', [[0, 0, 0.5, 1], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]]]
];
/** A layout's panels on the page, in page units, a gutter between them. */
export function panelBoxes(layout: Layout): { x: number; y: number; w: number; h: number }[] {
	const [iw, ih] = [PAGE_W - 2 * MARGIN, PAGE_H - 2 * MARGIN];
	const boxes = LAYOUTS.find(([k]) => k === layout)?.[2] ?? LAYOUTS[0]![2];
	return boxes.map(([x, y, w, h]) => {
		const [l, t, r, b] = [x === 0 ? 0 : GUTTER / 2, y === 0 ? 0 : GUTTER / 2, x + w >= 0.999 ? 0 : GUTTER / 2, y + h >= 0.999 ? 0 : GUTTER / 2];
		return { x: MARGIN + x * iw + l, y: MARGIN + y * ih + t, w: w * iw - l - r, h: h * ih - t - b };
	});
}
export type BubbleKind = 'speech' | 'thought' | 'caption';
export const BUBBLES: [BubbleKind, string][] = [['speech', 'Speech'], ['thought', 'Thought'], ['caption', 'Caption']];
export type Tail = 'none' | 'left' | 'right';
/** A bubble on the page, in page units: its middle at x, y, `w` wide; its tail toward the speaker, down left or right. */
export type Bubble = { id: string; kind: BubbleKind; text: string; x: number; y: number; w: number; tail: Tail };
export type Panel = { id: string; drawing: FreeDrawing };
export type Page = { id: string; layout: Layout; panels: Panel[]; bubbles: Bubble[] };

/** A panel's drawing, in the panel's shape (draw's width). */
export const panelDrawing = (box: { w: number; h: number }): FreeDrawing => ({ w: WIDTH, h: Math.round((WIDTH * box.h) / box.w), strokes: [] });
export const newPage = (layout: Layout = 'grid4'): Page => ({ id: id(), layout, panels: panelBoxes(layout).map((b) => ({ id: id(), drawing: panelDrawing(b) })), bubbles: [] });
/** A page in another layout: its panels kept in order, each in its new shape (what was drawn stays where it is); more
 * made when the layout has more; the extra ones kept but not shown when it has fewer, so nothing is lost. */
export function relayout(page: Page, layout: Layout): Page {
	const boxes = panelBoxes(layout);
	const panels = [...page.panels];
	while (panels.length < boxes.length) panels.push({ id: id(), drawing: panelDrawing(boxes[panels.length]!) });
	return { ...page, layout, panels: panels.map((p, i) => (boxes[i] ? { ...p, drawing: { ...p.drawing, w: WIDTH, h: panelDrawing(boxes[i]!).h } } : p)) };
}
export const newBubble = (kind: BubbleKind): Bubble => ({ id: id(), kind, text: kind === 'caption' ? 'Meanwhile…' : kind === 'thought' ? 'Hmm…' : 'Hello!', x: PAGE_W / 2, y: PAGE_H / 2, w: kind === 'caption' ? 360 : 280, tail: kind === 'caption' ? 'none' : 'left' });

/** A bubble's words: their size and line height in page units, and the room around them. */
export const BUBBLE_TEXT = 28;
export const BUBBLE_LINE = 34;
const PAD = 22;
export const bubbleH = (lines: number) => Math.max(1, lines) * BUBBLE_LINE + 2 * PAD;
/** The room the words have across a bubble. */
export const bubbleRoom = (b: Bubble) => b.w - 2 * PAD - (b.kind === 'caption' ? 0 : 16);
/**
 * A bubble's outline for `lines` lines of words, as SVG path data in page units, one shape each (the body, then the
 * tail): stroked all first, then filled all, so where the tail meets the body no line shows. Speech: rounded, its
 * tail a point; thought: round ends, its tail two small circles; caption: a box, no tail.
 */
export function bubblePaths(b: Bubble, lines: number): string[] {
	const h = bubbleH(lines);
	const [x0, y0, x1, y1] = [b.x - b.w / 2, b.y - h / 2, b.x + b.w / 2, b.y + h / 2];
	const r = b.kind === 'caption' ? 6 : b.kind === 'thought' ? h / 2 : Math.min(h / 2, 36);
	const n = (v: number) => Math.round(v * 10) / 10;
	const body = `M${n(x0 + r)} ${n(y0)}H${n(x1 - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x1)} ${n(y0 + r)}V${n(y1 - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x1 - r)} ${n(y1)}H${n(x0 + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x0)} ${n(y1 - r)}V${n(y0 + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x0 + r)} ${n(y0)}Z`;
	if (b.kind === 'caption' || b.tail === 'none') return [body];
	const side = b.tail === 'left' ? -1 : 1;
	const bx = b.x + side * b.w * 0.22;
	if (b.kind === 'speech') return [body, `M${n(bx - 20)} ${n(y1 - 4)}L${n(bx + side * 46)} ${n(y1 + 64)}L${n(bx + 20)} ${n(y1 - 4)}Z`];
	const circle = (cx: number, cy: number, cr: number) => `M${n(cx - cr)} ${n(cy)}A${cr} ${cr} 0 1 0 ${n(cx + cr)} ${n(cy)}A${cr} ${cr} 0 1 0 ${n(cx - cr)} ${n(cy)}Z`;
	return [body, circle(bx + side * 24, y1 + 26, 14), circle(bx + side * 52, y1 + 58, 8)];
}

// ---- Plot: acts or chapters of scene cards ----

export type Card = { id: string; title: string; where: string; who: string; what: string; drawing?: FreeDrawing };
export type Part = { id: string; title: string; cards: Card[] };
export type PartName = 'act' | 'chapter';
export const SKETCH_H = 1200; // a card's sketch, 4:3
export const newCard = (): Card => ({ id: id(), title: '', where: '', who: '', what: '' });
export const newPart = (): Part => ({ id: id(), title: '', cards: [newCard()] });
export const partName = (named: PartName, i: number, title = '') => title.trim() || `${named === 'chapter' ? 'Chapter' : 'Act'} ${i + 1}`;
/** A card moved one place earlier or later; at the start or end of its part, on into the part before or after. */
export function moveCard(parts: Part[], pi: number, ci: number, by: -1 | 1): Part[] {
	const out = parts.map((p) => ({ ...p, cards: [...p.cards] }));
	const card = out[pi]?.cards[ci];
	if (!card) return parts;
	const j = ci + by;
	if (j >= 0 && j < out[pi]!.cards.length) {
		[out[pi]!.cards[ci], out[pi]!.cards[j]] = [out[pi]!.cards[j]!, card];
		return out;
	}
	const pj = pi + by;
	if (pj < 0 || pj >= out.length) return parts;
	out[pi]!.cards.splice(ci, 1);
	if (by < 0) out[pj]!.cards.push(card);
	else out[pj]!.cards.unshift(card);
	return out;
}

export type Story = { title: string; kind: Kind; aspect: Aspect; frames: Frame[]; pages: Page[]; parts: Part[]; named: PartName };

const id = () => Math.random().toString(36).slice(2, 10);
const ratioOf = (a: Aspect) => ASPECTS.find(([k]) => k === a)?.[1] ?? 16 / 9;
/** A frame's drawing height, by the story's shape (its width is draw's). */
export const frameH = (a: Aspect) => Math.round(WIDTH / ratioOf(a));
export const newFrame = (a: Aspect): Frame => ({ id: id(), drawing: { w: WIDTH, h: frameH(a), strokes: [] }, shot: '', move: '', secs: 3, notes: '' });

/** The frames in a new shape: each drawing's height follows (what was drawn stays where it is). */
export const reshape = (s: Story, a: Aspect): Story => ({ ...s, aspect: a, frames: s.frames.map((f) => ({ ...f, drawing: { ...f.drawing, h: frameH(a) } })) });

/** A frame (or a comic's page) moved one place earlier (-1) or later (1). */
export function shift<T>(frames: T[], i: number, by: -1 | 1): T[] {
	const j = i + by;
	if (j < 0 || j >= frames.length) return frames;
	const out = [...frames];
	[out[i], out[j]] = [out[j]!, out[i]!];
	return out;
}
/** A copy of a frame (or a page) right after it. */
export function duplicate<T extends { id: string }>(frames: T[], i: number): T[] {
	const f = frames[i];
	return f ? [...frames.slice(0, i + 1), { ...structuredClone(f), id: id() }, ...frames.slice(i + 1)] : frames;
}

/** The whole story's length, as words: "1 min 20 s", "45 s". */
export function length(frames: Frame[]): string {
	const s = Math.round(frames.reduce((t, f) => t + (Number.isFinite(f.secs) ? f.secs : 0), 0));
	return s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`;
}

/** A frame's line under its picture: its number, shot, move and seconds. */
export const caption = (f: Frame, n: number) => [`${n}`, f.shot, f.move, f.secs ? `${f.secs} s` : ''].filter(Boolean).join(' · ');

/** Frames on sheets: six to a page (three across, two down), in order. */
export const PER_SHEET = 6;
export const sheets = (frames: Frame[]) => Array.from({ length: Math.max(1, Math.ceil(frames.length / PER_SHEET)) }, (_, k) => frames.slice(k * PER_SHEET, (k + 1) * PER_SHEET));

const isDrawing = (d: unknown): d is FreeDrawing => Array.isArray((d as FreeDrawing)?.strokes) && (d as FreeDrawing).w > 0 && (d as FreeDrawing).h > 0;

/** Stored stories read, mending what is wrong; at least one frame, page and part. A story from before kinds is a Movie. */
export function readStory(raw: unknown): Story {
	let v: Partial<Story> = {};
	try {
		v = JSON.parse(String(raw ?? '')) ?? {};
	} catch {}
	const aspect = ASPECTS.some(([k]) => k === v.aspect) ? v.aspect! : '16:9';
	const frames = (Array.isArray(v.frames) ? v.frames : [])
		.filter((f) => typeof f?.id === 'string' && Array.isArray(f?.drawing?.strokes))
		.map((f) => ({ id: f.id, drawing: { ...f.drawing, w: WIDTH, h: frameH(aspect) }, shot: SHOTS.includes(f.shot) ? f.shot : '', move: MOVES.includes(f.move) ? f.move : '', secs: Number.isFinite(f.secs) ? Math.max(0, Math.min(600, f.secs)) : 3, notes: String(f.notes ?? '') }));
	const pages = (Array.isArray(v.pages) ? v.pages : [])
		.filter((pg) => typeof pg?.id === 'string' && LAYOUTS.some(([k]) => k === pg.layout) && Array.isArray(pg.panels))
		.map((pg) => ({
			id: pg.id,
			layout: pg.layout,
			panels: pg.panels.filter((pn: Panel) => typeof pn?.id === 'string' && isDrawing(pn.drawing)),
			bubbles: (Array.isArray(pg.bubbles) ? pg.bubbles : []).filter((b: Bubble) => typeof b?.id === 'string' && BUBBLES.some(([k]) => k === b.kind) && [b.x, b.y, b.w].every(Number.isFinite)).map((b: Bubble) => ({ ...b, text: String(b.text ?? ''), tail: (['none', 'left', 'right'] as Tail[]).includes(b.tail) ? b.tail : 'none' }))
		}))
		.map((pg) => (pg.panels.length >= panelBoxes(pg.layout).length ? pg : relayout(pg, pg.layout)));
	const parts = (Array.isArray(v.parts) ? v.parts : [])
		.filter((pt) => typeof pt?.id === 'string' && Array.isArray(pt.cards))
		.map((pt) => ({
			id: pt.id,
			title: String(pt.title ?? ''),
			cards: pt.cards.filter((c: Card) => typeof c?.id === 'string').map((c: Card) => ({ id: c.id, title: String(c.title ?? ''), where: String(c.where ?? ''), who: String(c.who ?? ''), what: String(c.what ?? ''), ...(isDrawing(c.drawing) ? { drawing: { ...c.drawing, w: WIDTH, h: SKETCH_H } } : {}) }))
		}));
	return {
		title: String(v.title ?? ''),
		kind: KINDS.some(([k]) => k === v.kind) ? v.kind! : 'movie',
		aspect,
		frames: frames.length ? frames : [newFrame(aspect)],
		pages: pages.length ? pages : [newPage()],
		parts: parts.length ? parts : [newPart()],
		named: v.named === 'chapter' ? 'chapter' : 'act'
	};
}

/** Several stories (owner, 2026-10-30: "different projects"): the list kept (`stories`), or a story kept alone from
 * before (`story`) as the first; at least one. */
export function readStories(list: unknown, old?: unknown): Story[] {
	try {
		const v = JSON.parse(String(list ?? ''));
		if (Array.isArray(v) && v.length) return v.map((one) => readStory(JSON.stringify(one)));
	} catch {}
	return [readStory(old)];
}
/** A story's name in the list: its title, else "Story" and its place. */
export const storyName = (s: Story, i: number) => s.title.trim() || `Story ${i + 1}`;
/** Nothing made in it yet: no title, no drawing, no words (story's start screen shows while every story is blank). */
export function blankStory(s: Story): boolean {
	const empty = (d?: FreeDrawing) => !d || (!d.strokes.length && !d.photo);
	return (
		!s.title.trim() &&
		s.frames.length <= 1 && s.pages.length <= 1 && s.parts.length <= 1 && s.aspect === '16:9' && s.named === 'act' &&
		s.pages.every((p) => p.layout === 'grid4') &&
		s.frames.every((f) => empty(f.drawing) && !f.notes.trim() && !f.shot && !f.move) &&
		s.pages.every((p) => !p.bubbles.length && p.panels.every((x) => empty(x.drawing))) &&
		s.parts.every((p) => !p.title.trim() && p.cards.every((c) => !c.title.trim() && !c.where.trim() && !c.who.trim() && !c.what.trim() && empty(c.drawing)))
	);
}
export const newStory = (kind: Kind = 'movie'): Story => ({ title: '', kind, aspect: '16:9', frames: [newFrame('16:9')], pages: [newPage()], parts: [newPart()], named: 'act' });
