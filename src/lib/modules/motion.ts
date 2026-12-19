// motion (owner, 2026-10-30): animation. Layers (own text, shapes and photos; draw's drawings, copied in) on a canvas,
// each with keyframes: where it is, how big, turned, faded, how much of a drawing is drawn in, and its colour (letter's
// and weave's layers went with them, 2026-11-16). Between two
// keyframes every number slides and every colour blends, eased. A stop-motion layer (owner, 2026-11-01) is a run of
// frames shown one after another, looping, each a picture to draw on (draw's Free), from the camera, photos or drawn. Saved as video and GIF (drawn by the page), as an
// animated SVG and as Lottie. A Lottie layer (owner, 2026-11-02) is a Lottie file playing, its frames drawn by the page
// (`lottieDraw`, filled by lottieplay.ts). Pure: the keyframes, the frame as SVG, the animated SVG and the Lottie file.
import { mix } from '#lib/theme.js';
import { stack } from '#lib/modules/fontlist.js';
import { freeSvg, type FreeDrawing } from '#lib/modules/free.js';
import { embedLottie, frameOf, type LottieData } from '#lib/modules/lottiefile.js';
import { pixelSvg, type PixelArt } from '#lib/modules/pixel.js';
import { shapesSvg, type Drawing } from '#lib/modules/sketch.js';
import { loopSvg, typeBox, typeSvg } from '#lib/modules/loops.js';

export type Kind = 'text' | 'shape' | 'photo' | 'free' | 'grid' | 'pixel' | 'stop' | 'lottie' | 'loop' | 'type';
export type Ease = 'linear' | 'smooth' | 'in' | 'out' | 'spring';
export type Value = number | string;
/** A keyframe: at `t` seconds, these values; `ease` is how it moves on to the next. */
export type Key = { t: number; ease: Ease; v: Record<string, Value> };
export type Layer = { id: string; kind: Kind; name: string; data: Record<string, unknown>; keys: Key[] };
export type Motion = { w: number; h: number; length: number; fps: number; ground: string; layers: Layer[] };

/** A stop-motion frame: a picture to draw on, shown `hold` steps (1 when not said). */
export type StopFrame = FreeDrawing & { hold?: number };
export type Stop = { fps: number; frames: StopFrame[] };
export const STOP_FPS = [6, 8, 12, 24];
const holdOf = (f: StopFrame) => Math.max(1, Math.round(f.hold ?? 1));
/** Which frame shows at `t`: the frames in a loop, each `hold` steps of 1/fps long; -1 with none. */
export function stopFrameAt(s: Stop, t: number): number {
	const holds = s.frames.map(holdOf);
	const total = holds.reduce((a, b) => a + b, 0);
	if (!total) return -1;
	let step = Math.floor(t * s.fps + 1e-6) % total;
	for (let i = 0; i < holds.length; i++) {
		if (step < holds[i]!) return i;
		step -= holds[i]!;
	}
	return 0;
}
/** When frame `i` first shows. */
export const stopStart = (s: Stop, i: number) => s.frames.slice(0, i).reduce((a, f) => a + holdOf(f), 0) / s.fps;

export const SIZES: [label: string, w: number, h: number][] = [['Square', 1080, 1080], ['16:9', 1920, 1080], ['9:16', 1080, 1920], ['4:5', 1080, 1350]];
export const EASES: [Ease, string, [number, number, number, number]][] = [
	['linear', 'Even', [0, 0, 1, 1]],
	['smooth', 'Smooth', [0.42, 0, 0.58, 1]],
	['in', 'Speed up', [0.42, 0, 1, 1]],
	['out', 'Slow down', [0, 0, 0.58, 1]],
	['spring', 'Spring', [0.34, 1.56, 0.64, 1]]
];
export const SHAPES = [['rect', 'Square'], ['circle', 'Circle'], ['triangle', 'Triangle'], ['star', 'Star']] as const;
export type ShapeKind = (typeof SHAPES)[number][0];

/** What every layer can do: [key, label, min, max, unit]. */
export const MOVES: [string, string, number, number, string][] = [
	['x', 'Across', -500, 2500, ' px'],
	['y', 'Down', -500, 2500, ' px'],
	['size', 'Size', 1, 400, ' %'],
	['turn', 'Turn', -720, 720, '°'],
	['fade', 'Seen', 0, 100, ' %']
];
/** Drawings drawn in, stroke by stroke. */
export const DRAWN: [string, string, number, number, string] = ['drawn', 'Drawn in', 0, 100, ' %'];
/** Each kind's own settings that move: numbers [key, label, min, max] or colours [key, label]. */
export const FIELDS: Partial<Record<Kind, ([string, string, number, number] | [string, string])[]>> = {
	text: [['colour', 'Colour']],
	shape: [['colour', 'Colour']],
	loop: [['colour', 'Colour'], ['colour2', 'Second colour']],
	type: [['colour', 'Colour'], ['bounce', 'Bounce', 0, 100]]
};
const HEX = /^#[0-9a-f]{6}$/i;
const n2 = (x: number) => Math.round(x * 100) / 100 + 0;

/** A cubic-bezier easing, as CSS draws it. */
export function bezier([x1, y1, x2, y2]: [number, number, number, number]): (t: number) => number {
	const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
	return (t) => {
		if (t <= 0 || t >= 1) return t <= 0 ? 0 : 1;
		let [lo, hi] = [0, 1];
		for (let i = 0; i < 30; i++) {
			const mid = (lo + hi) / 2;
			if (at(x1, x2, mid) < t) lo = mid;
			else hi = mid;
		}
		return at(y1, y2, (lo + hi) / 2);
	};
}
const EASE_FN = Object.fromEntries(EASES.map(([e, , b]) => [e, bezier(b)])) as Record<Ease, (t: number) => number>;

/** The keyed values at `t`: before the first keyframe the first's, after the last the last's, between two slid and blended. */
export function valuesAt(layer: Layer, t: number): Record<string, Value> {
	const ks = layer.keys;
	if (!ks.length) return {};
	if (t <= ks[0]!.t) return { ...ks[0]!.v };
	if (t >= ks.at(-1)!.t) return { ...ks.at(-1)!.v };
	const i = ks.findIndex((k, j) => k.t <= t && t < ks[j + 1]!.t);
	const [a, b] = [ks[i]!, ks[i + 1]!];
	const f = EASE_FN[a.ease]((t - a.t) / (b.t - a.t));
	const out: Record<string, Value> = {};
	for (const k of new Set([...Object.keys(a.v), ...Object.keys(b.v)])) {
		const va = a.v[k] ?? b.v[k]!;
		const vb = b.v[k] ?? va;
		if (typeof va === 'number' && typeof vb === 'number') out[k] = n2(va + (vb - va) * f);
		else if (HEX.test(String(va)) && HEX.test(String(vb))) out[k] = mix(String(va), String(vb), Math.max(0, Math.min(1, f)));
		else out[k] = f < 1 ? va : vb;
	}
	return out;
}

/** Every value of a layer at `t`: the start (middle of the canvas, full size, seen, drawn), its source's own settings, then its keyframes. */
export function full(m: Motion, layer: Layer, t: number): Record<string, Value> {
	const own = Object.fromEntries((FIELDS[layer.kind] ?? []).map(([k]) => [`s.${k}`, layer.data[k] as Value]).filter(([, v]) => v !== undefined));
	return { x: m.w / 2, y: m.h / 2, size: 100, turn: 0, fade: 100, drawn: 100, ...own, ...valuesAt(layer, t) };
}

/** A layer with `patch` keyed at `t` (to a hundredth of a second): into the keyframe there, or a new one. Every
 * keyframe holds every keyed value, so a value keyed for the first time holds still elsewhere until keyed again. */
export function keyAt(m: Motion, layer: Layer, t: number, patch: Record<string, Value>): Layer {
	t = Math.max(0, Math.min(m.length, Math.round(t * 100) / 100));
	const fresh = Object.keys(patch).filter((k) => !layer.keys.some((key) => k in key.v));
	const keys = layer.keys.map((key) => ({ ...key, v: { ...Object.fromEntries(fresh.map((k) => [k, full(m, layer, key.t)[k]!])), ...key.v } }));
	const here = keys.find((k) => Math.abs(k.t - t) < 0.005);
	if (here) here.v = { ...here.v, ...patch };
	else keys.push({ t, ease: keys.find((k) => k.t < t)?.ease ?? 'smooth', v: { ...Object.fromEntries(Object.keys(keys[0]?.v ?? {}).map((k) => [k, full(m, layer, t)[k]!])), ...patch } });
	return { ...layer, keys: keys.sort((a, b) => a.t - b.t) };
}

/** A layer's picture, its own size in px: a whole <svg> drawn from its values (`tag` keeps its ids apart from others'). */
export type Content = { w: number; h: number; svg: string };
/** How wide a line of text is in a font, at 200 px. */
export type Measure = (text: string) => number;
export type Measures = (font: string, weight: number) => Measure;

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const own = (v: Record<string, Value>) => Object.fromEntries(Object.entries(v).filter(([k]) => k.startsWith('s.')).map(([k, x]) => [k.slice(2), x]));
const share = (v: Record<string, Value>) => Math.max(0, Math.min(1, Number(v.drawn ?? 100) / 100));
export function starPath(points: number, outer: number, inner: number): string {
	return Array.from({ length: points * 2 }, (_, i) => {
		const [r, a] = [i % 2 ? inner : outer, (Math.PI * i) / points - Math.PI / 2];
		return `${i ? 'L' : 'M'}${n2(outer + r * Math.cos(a))} ${n2(outer + r * Math.sin(a))}`;
	}).join('') + 'Z';
}

/** Lottie files' frames as SVG insides, by `lottieKey` (the file and its colours), once the page has them. */
export const lottieDraw = new Map<string, (frame: number) => string>();
export const lottieKey = (d: Pick<LottieData, 'src' | 'colours'>) => `${d.src}|${JSON.stringify(d.colours ?? {})}`;

/** `len`: the animation's length, which a Loop goes round once in. `live`: a Type pattern moving by itself (SMIL). */
export function content(layer: Layer, v: Record<string, Value>, tag: string, measure: Measures, t = 0, len = 3, live = false): Content {
	const d = { ...layer.data, ...own(v) } as Record<string, unknown>;
	const box = (w: number, h: number, inner: string, view = `0 0 ${w} ${h}`, extra = '') => ({ w, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${n2(w)}" height="${n2(h)}"${extra}>${inner}</svg>` });
	switch (layer.kind) {
		case 'text': {
			const lines = String(d.text ?? '').split('\n');
			const [font, size] = [String(d.font ?? 'Inter'), 120];
			const m = measure(font, 700);
			const w = Math.max(40, ...lines.map((l) => (m(l) * size) / 200)) + 20;
			const h = lines.length * size * 1.2;
			return box(w, h, `<text font-family="${esc(stack(font))}" font-weight="700" font-size="${size}" fill="${d.colour}" text-anchor="middle">${lines.map((l, i) => `<tspan x="${n2(w / 2)}" y="${n2(size * (0.95 + i * 1.2))}">${esc(l)}</tspan>`).join('')}</text>`);
		}
		case 'shape': {
			const s = d.shape as ShapeKind;
			const inner = s === 'circle' ? `<circle cx="150" cy="150" r="150"/>` : s === 'triangle' ? `<path d="M150 10L290 280H10Z"/>` : s === 'star' ? `<path d="${starPath(5, 150, 62)}"/>` : `<rect width="300" height="300"/>`;
			return box(300, 300, `<g fill="${d.colour}">${inner}</g>`);
		}
		case 'photo': {
			const [w, h] = [Number(d.w) || 600, Number(d.h) || 600];
			const k = 600 / Math.max(w, h);
			return box(w * k, h * k, `<image href="${esc(String(d.src))}" width="${n2(w * k)}" height="${n2(h * k)}"/>`);
		}
		case 'free': {
			const f = d as unknown as FreeDrawing;
			const strokes = f.strokes.slice(0, Math.ceil(f.strokes.length * share(v)));
			return box(800, (800 * f.h) / f.w, freeSvg({ ...f, strokes }, f.photo, `${tag}e`, false), `0 0 ${f.w} ${f.h}`);
		}
		case 'stop': {
			const s = d as unknown as Stop;
			const first = s.frames[0] ?? { w: 1600, h: 900 };
			const f = s.frames[stopFrameAt(s, t)];
			return box(800, (800 * first.h) / first.w, f ? freeSvg(f, f.photo, `${tag}e`, false) : '', `0 0 ${f?.w ?? first.w} ${f?.h ?? first.h}`);
		}
		case 'grid': {
			const g = d as unknown as Drawing;
			const shapes = g.shapes.slice(0, Math.ceil(g.shapes.length * share(v)));
			return box(600, (600 * g.rows) / g.cols, shapesSvg({ ...g, shapes }), `0 0 ${g.cols} ${g.rows}`);
		}
		case 'pixel': {
			const p = d as unknown as PixelArt;
			return box(512, (512 * p.h) / p.w, pixelSvg(p), `0 0 ${p.w} ${p.h}`, ' shape-rendering="crispEdges"');
		}
		case 'loop':
			return box(600, 600, loopSvg(String(d.loop), t / len, String(d.colour), String(d.colour2)));
		case 'type': {
			const cells = Array.isArray(d.cells) ? (d.cells as string[]) : [];
			const b = typeBox(cells);
			return box(800, (800 * b.h) / b.w, typeSvg(cells, t / len, { shape: String(d.shape), scale: Number(d.scale), bounce: Number(d.bounce), colour: String(d.colour), dur: live ? len : 0 }), `0 0 ${b.w} ${b.h}`); // always 800 px across: Cells changes how fine, not how big
		}
		case 'lottie': {
			const l = d as unknown as LottieData;
			const f = frameOf(l, t);
			// lottie-web's ids made this frame's own, so two frames in one file never share one.
			const inner = f < 0 ? '' : (lottieDraw.get(lottieKey(l))?.(f) ?? '').replace(/__lottie_element_/g, `${tag}lo`);
			return box(l.w, l.h, inner);
		}
	}
}

/** Where a layer's picture goes: its middle at (x, y), turned, sized, seen. */
const placed = (v: Record<string, Value>, c: Content, inner: string) =>
	`<g transform="translate(${n2(Number(v.x))} ${n2(Number(v.y))}) rotate(${n2(Number(v.turn))}) scale(${n2(Number(v.size) / 100)}) translate(${n2(-c.w / 2)} ${n2(-c.h / 2)})" opacity="${n2(Number(v.fade) / 100)}">${inner}</g>`;
const ground = (m: Motion) => (m.ground ? `<rect width="${m.w}" height="${m.h}" fill="${m.ground}"/>` : '');
const head = (m: Motion, css: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${m.w} ${m.h}" width="${m.w}" height="${m.h}">${css ? `<style>${css}</style>` : ''}`;

/** One moment as a whole SVG; `css`: the fonts, for a file. Each layer's group carries `data-layer` (picking on the stage). */
export function frameSvg(m: Motion, t: number, measure: Measures, css = ''): string {
	const body = m.layers.map((l, i) => {
		const v = full(m, l, t);
		const c = content(l, v, `l${i}`, measure, t, m.length);
		return placed(v, c, c.svg).replace('<g ', `<g data-layer="${l.id}" `);
	});
	return `${head(m, css)}${ground(m)}${body.join('')}</svg>`;
}

/** Whether a layer's picture changes over time (its own settings or drawing in keyed), so it must be drawn for each frame. */
export const changes = (l: Layer) => l.kind === 'lottie' || l.kind === 'loop' || l.kind === 'type' || (l.kind === 'stop' && ((l.data as unknown as Stop).frames?.length ?? 0) > 1) || (l.keys.length > 1 && l.keys.some((k) => Object.keys(k.v).some((key) => (key.startsWith('s.') || key === 'drawn') && l.keys.some((o) => o.v[key] !== k.v[key]))));

/** The animation as one SVG that plays by itself, `fps` frames a second: a picture that never changes is in it once. */
export function animatedSvg(m: Motion, measure: Measures, fps = m.fps, css = ''): string {
	const n = Math.max(1, Math.round(m.length * fps));
	let defs = '';
	const frames: string[] = [];
	// A Type pattern whose own look is never keyed moves by itself, so it too is kept once (a 32-cell one was 5 MB).
	const own = (l: Layer, t: number) => JSON.stringify(Object.entries(full(m, l, t)).filter(([k]) => k.startsWith('s.')));
	const selfMoving = (l: Layer) => l.kind === 'type' && l.keys.every((k) => own(l, k.t) === own(l, 0));
	const once = (l: Layer) => !changes(l) || selfMoving(l);
	m.layers.forEach((l, i) => {
		if (once(l)) defs += `<g id="m${i}">${content(l, full(m, l, 0), `m${i}`, measure, 0, m.length, true).svg}</g>`;
	});
	for (let f = 0; f < n; f++) {
		const t = (f / n) * m.length;
		const body = m.layers.map((l, i) => {
			const v = full(m, l, t);
			const c = content(l, v, `m${i}f${f}`, measure, t, m.length);
			return placed(v, c, once(l) ? `<use href="#m${i}"/>` : c.svg);
		});
		const show = f ? `<animate attributeName="display" values="none;inline;none" keyTimes="0;${n2(f / n)};${Math.min(1, (f + 1) / n).toFixed(4)}" dur="${m.length}s" calcMode="discrete" repeatCount="indefinite"/>` : `<animate attributeName="display" values="inline;none" keyTimes="0;${(1 / n).toFixed(4)}" dur="${m.length}s" calcMode="discrete" repeatCount="indefinite"/>`;
		frames.push(`<g>${show}${body.join('')}</g>`);
	}
	return `${head(m, css)}<defs>${defs}</defs>${ground(m)}${frames.join('')}</svg>`;
}

// ---- Lottie (bodymovin JSON, for apps and sites) ----

type Picture = { data: string; w: number; h: number };
const rgba = (hex: string) => [1, 3, 5].map((i) => n2(parseInt(hex.slice(i, i + 2), 16) / 255)).concat(1);
/** A property: still, or keyframed from the layer's keyframes through `get`. */
function prop(m: Motion, l: Layer, get: (v: Record<string, Value>) => number[]): object {
	const all = l.keys.map((k) => get(full(m, l, k.t)));
	if (l.keys.length < 2 || all.every((a) => a.join() === all[0]!.join())) return { a: 0, k: all.length ? all[0] : get(full(m, l, 0)) };
	return {
		a: 1,
		k: l.keys.map((k, i) => {
			const s = all[i]!;
			if (i === l.keys.length - 1) return { t: Math.round(k.t * m.fps), s };
			const [x1, y1, x2, y2] = EASES.find(([e]) => e === k.ease)![2];
			return { t: Math.round(k.t * m.fps), s, o: { x: s.map(() => x1), y: s.map(() => y1) }, i: { x: s.map(() => x2), y: s.map(() => y2) } };
		})
	};
}
const still = (k: unknown) => ({ a: 0, k });
const tr = () => ({ ty: 'tr', p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) });

/** The shapes of a vector layer (own shapes, Free's strokes), its middle at 0, 0; null when it is a picture. */
function vectors(m: Motion, l: Layer, c: Content): object[] | null {
	const num = (k: string) => (v: Record<string, Value>) => [Number(v[k])];
	if (l.kind === 'shape') {
		const s = l.data.shape as ShapeKind;
		const geom = s === 'circle' ? { ty: 'el', d: 1, s: still([300, 300]), p: still([0, 0]) } : s === 'rect' ? { ty: 'rc', d: 1, s: still([300, 300]), p: still([0, 0]), r: still(0) } : s === 'star' ? { ty: 'sr', sy: 1, d: 1, pt: still(5), p: still([0, 0]), r: still(0), ir: still(62), is: still(0), or: still(150), os: still(0) } : { ty: 'sr', sy: 2, d: 1, pt: still(3), p: still([0, 15]), r: still(0), or: still(160), os: still(0) };
		return [{ ty: 'gr', it: [geom, { ty: 'fl', c: prop(m, l, (v) => rgba(String(v['s.colour']))), o: still(100), r: 1 }, tr()] }];
	}
	if (l.kind !== 'free') return null;
	const f = l.data as unknown as FreeDrawing;
	const k = c.w / f.w;
	const groups = f.strokes
		.filter((s) => s.brush !== 'eraser' && s.points.length > 1)
		.map((s) => {
			const step = Math.max(1, Math.ceil(s.points.length / 80));
			const pts = s.points.filter((_, i) => i % step === 0 || i === s.points.length - 1).map(([x, y]) => [n2(x * k - c.w / 2), n2(y * k - c.h / 2)]);
			// Smooth through every point: each one's handles along the line from the one before to the one after.
			const h = pts.map((_, i) => {
				const [a, b] = [pts[Math.max(0, i - 1)]!, pts[Math.min(pts.length - 1, i + 1)]!];
				return [n2((b[0]! - a[0]!) / 6), n2((b[1]! - a[1]!) / 6)];
			});
			return { ty: 'gr', it: [{ ty: 'sh', ks: still({ c: false, v: pts, i: h.map(([x, y]) => [-x!, -y!]), o: h }) }, { ty: 'st', c: still(rgba(s.colour)), o: still(s.brush === 'marker' ? 85 : 100), w: still(n2(s.size * k * 2)), lc: 2, lj: 2 }, tr()] };
		});
	const drawn = l.keys.some((key) => 'drawn' in key.v) ? [{ ty: 'tm', s: still(0), e: prop(m, l, num('drawn')), o: still(0), m: 2 }] : [];
	return [...groups.reverse(), ...drawn];
}

/** The animation as Lottie: own shapes and Free's drawings as shapes (drawing in as a trim), everything else as a
 * picture (`pictures`, drawn by the page at its start) that moves, turns, sizes and fades. Erasers and the settings of
 * pictures do not carry over. A stop-motion layer is its frames' pictures (`pictures`, `<id>#<frame>`), one after
 * another in a loop. A Lottie layer is its file (`files`, by layer id, recoloured) inside, played as in motion. */
export function lottie(m: Motion, measure: Measures, pictures: Map<string, Picture>, files = new Map<string, Record<string, unknown>>()): object {
	const op = Math.round(m.length * m.fps);
	const assets: object[] = [];
	const fonts: object[] = [];
	const chars: object[] = [];
	const layers = m.layers.flatMap((l, i) => {
		const c = content(l, full(m, l, 0), `z${i}`, measure);
		const shapes = vectors(m, l, c);
		const pic = shapes || l.kind === 'stop' || l.kind === 'lottie' ? null : pictures.get(l.id);
		if (pic) assets.push({ id: `img${i}`, w: pic.w, h: pic.h, u: '', p: pic.data, e: 1 });
		const ks = {
			o: prop(m, l, (v) => [Number(v.fade)]),
			r: prop(m, l, (v) => [Number(v.turn)]),
			p: prop(m, l, (v) => [Number(v.x), Number(v.y), 0]),
			a: still(shapes ? [0, 0, 0] : [n2(c.w / 2), n2(c.h / 2), 0]),
			s: prop(m, l, (v) => [Number(v.size), Number(v.size), 100])
		};
		const base = { ddd: 0, ind: i + 1, nm: l.name, sr: 1, ks, ao: 0, ip: 0, op, st: 0, bm: 0 };
		if (l.kind === 'lottie') {
			const file = files.get(l.id);
			if (!file) return [];
			const e = embedLottie(file, l.data as unknown as LottieData, `L${i}_`, m.fps, op, base);
			assets.push(...e.assets);
			fonts.push(...e.fonts);
			chars.push(...e.chars);
			return e.layers;
		}
		if (l.kind === 'stop') {
			// The frames once through as a composition of pictures, played again and again.
			const s = l.data as unknown as Stop;
			const per = m.fps / s.fps;
			let at = 0;
			const inner = s.frames.map((f, k) => {
				const p = pictures.get(`${l.id}#${k}`);
				if (p) assets.push({ id: `img${i}f${k}`, w: p.w, h: p.h, u: '', p: p.data, e: 1 });
				const [from, to] = [Math.round(at), Math.round((at += holdOf(f) * per))];
				return { ddd: 0, ind: k + 1, ty: 2, nm: `Frame ${k + 1}`, refId: `img${i}f${k}`, sr: 1, ks: { o: still(100), r: still(0), p: still([0, 0, 0]), a: still([0, 0, 0]), s: still([n2((c.w / (p?.w ?? c.w)) * 100), n2((c.h / (p?.h ?? c.h)) * 100), 100]) }, ao: 0, ip: from, op: to, st: 0, bm: 0 };
			});
			const loop = Math.max(1, Math.round(at));
			assets.push({ id: `comp${i}`, layers: inner });
			return Array.from({ length: Math.ceil(op / loop) }, (_, k) => ({ ...base, ty: 0, refId: `comp${i}`, w: n2(c.w), h: n2(c.h), ip: k * loop, op: Math.min(op, (k + 1) * loop), st: k * loop }));
		}
		return [shapes ? { ...base, ty: 4, shapes } : { ...base, ty: 2, refId: `img${i}`, w: pic?.w ?? c.w, h: pic?.h ?? c.h }];
	}) as object[];
	if (m.ground) layers.unshift({ ddd: 0, ind: m.layers.length + 1, nm: 'Ground', sr: 1, ks: { o: still(100), r: still(0), p: still([m.w / 2, m.h / 2, 0]), a: still([0, 0, 0]), s: still([100, 100, 100]) }, ao: 0, ip: 0, op, st: 0, bm: 0, ty: 4, shapes: [{ ty: 'gr', it: [{ ty: 'rc', d: 1, s: still([m.w, m.h]), p: still([0, 0]), r: still(0) }, { ty: 'fl', c: still(rgba(m.ground)), o: still(100), r: 1 }, tr()] }] } as never);
	// Lottie draws its first layer on top; gro's last is on top.
	return { v: '5.7.0', fr: m.fps, ip: 0, op, w: m.w, h: m.h, nm: 'motion', ddd: 0, assets, ...(fonts.length ? { fonts: { list: fonts } } : {}), ...(chars.length ? { chars } : {}), layers: layers.reverse().map((l, i) => ({ ...l, ind: i + 1 })) };
}

/** Stored animation read; anything missing or wrong from `start`. */
export function readMotion(raw: unknown, start: Motion): Motion {
	try {
		const v = JSON.parse(String(raw ?? ''));
		const num = (x: unknown, lo: number, hi: number, d: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d);
		const kinds: Kind[] = ['text', 'shape', 'photo', 'free', 'grid', 'pixel', 'stop', 'lottie', 'loop', 'type'];
		const layers = Array.isArray(v?.layers)
			? (v.layers as Layer[])
					.filter((l) => typeof l?.id === 'string' && kinds.includes(l.kind) && l.data && typeof l.data === 'object')
					.map((l) => ({ id: l.id, kind: l.kind, name: String(l.name ?? l.kind), data: l.data, keys: (Array.isArray(l.keys) ? l.keys : []).filter((k) => Number.isFinite(k?.t) && k.v && typeof k.v === 'object').map((k) => ({ t: k.t, ease: EASES.some(([e]) => e === k.ease) ? k.ease : 'smooth', v: k.v })).sort((a, b) => a.t - b.t) }))
			: start.layers;
		return { w: num(v?.w, 100, 4000, start.w), h: num(v?.h, 100, 4000, start.h), length: num(v?.length, 0.5, 30, start.length), fps: num(v?.fps, 6, 60, start.fps), ground: v?.ground === '' || HEX.test(String(v?.ground)) ? v.ground : start.ground, layers };
	} catch {
		return start;
	}
}

/** The size a new layer starts at: its picture fitting about two thirds of the canvas, never bigger than it is. */
export const fitSize = (m: Motion, c: Content) => Math.round(Math.min(100, (Math.min(m.w / c.w, m.h / c.h) * 100 * 2) / 3));
