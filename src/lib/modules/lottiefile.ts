// A Lottie file in motion (owner, 2026-11-02): opened as a layer, placed, sized and keyed like any other, its colours
// swapped and its timing changed (how fast, when it starts; it loops). The file itself is kept in gro's file store
// (`src`); drawing its frames is lottie-web's (lottieplay.ts). Pure: reading a file, its colours, recolouring it, which
// of its frames shows when, and the file put inside motion's own Lottie export.

/** A Lottie layer's data in motion: the file's size and timing, and the owner's changes. */
export type LottieData = { src: string; w: number; h: number; fr: number; ip: number; op: number; found: string[]; colours: Record<string, string>; speed: number; start: number };
type Json = Record<string, unknown>;

/** A Lottie file's size and timing, or null when it is not one. */
export function readLottie(v: unknown): { w: number; h: number; fr: number; ip: number; op: number } | null {
	const o = v as Json | null;
	const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
	if (!o || typeof o !== 'object' || !Array.isArray(o.layers) || ![o.w, o.h, o.fr, o.ip, o.op].every(num)) return null;
	const [w, h, fr, ip, op] = [o.w, o.h, o.fr, o.ip, o.op] as number[];
	return w! > 0 && h! > 0 && fr! > 0 && op! > ip! ? { w: w!, h: h!, fr: fr!, ip: ip!, op: op! } : null;
}

const hex2 = (x: number) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0');
/** A Lottie colour ([r, g, b(, a)] 0–1, old files 0–255) as #rrggbb. */
function toHex(c: unknown): string | null {
	if (!Array.isArray(c) || c.length < 3 || !c.slice(0, 3).every((x) => typeof x === 'number')) return null;
	const k = c.slice(0, 3).some((x) => x > 1) ? 255 : 1;
	return `#${c.slice(0, 3).map((x) => hex2(x / k)).join('')}`;
}
const fromHex = (hex: string, like: number[]) => {
	const k = like.slice(0, 3).some((x) => x > 1) ? 255 : 1;
	const rgb = [1, 3, 5].map((i) => Math.round((parseInt(hex.slice(i, i + 2), 16) / 255) * k * 1000) / 1000);
	return like.length > 3 ? [...rgb, like[3]!] : rgb;
};

/** Every flat colour in a file (fills, strokes, solid layers), still or keyed, in place: `f` gives each one's new
 * value (#rrggbb), or nothing to keep it. */
function eachColour(o: unknown, f: (hex: string) => string | void) {
	if (Array.isArray(o)) return o.forEach((x) => eachColour(x, f));
	if (!o || typeof o !== 'object') return;
	const j = o as Json;
	const swap = (c: unknown, put: (x: unknown) => void) => {
		const hex = toHex(c);
		const to = hex && f(hex);
		if (to) put(fromHex(to, c as number[]));
	};
	if ((j.ty === 'fl' || j.ty === 'st') && j.c && typeof j.c === 'object') {
		const c = j.c as Json;
		if (c.a === 1 && Array.isArray(c.k)) (c.k as Json[]).forEach((key) => ['s', 'e'].forEach((p) => key && p in key && swap(key[p], (x) => (key[p] = x))));
		else swap(c.k, (x) => (c.k = x));
	}
	if (j.ty === 1 && typeof j.sc === 'string' && /^#[0-9a-f]{6}$/i.test(j.sc)) {
		const to = f(j.sc.toLowerCase());
		if (to) j.sc = to;
	}
	for (const v of Object.values(j)) if (v && typeof v === 'object') eachColour(v, f);
}

/** The file's colours, each once, in the order first met. */
export function lottieColours(file: unknown): string[] {
	const out = new Set<string>();
	eachColour(structuredClone(file), (hex) => void out.add(hex));
	return [...out];
}

/** A copy of the file with colours swapped (`map`: from #rrggbb to #rrggbb). */
export function recolour<T>(file: T, map: Record<string, string>): T {
	const out = structuredClone(file);
	if (Object.keys(map).length) eachColour(out, (hex) => map[hex]);
	return out;
}

/** The file's frame showing at motion's `t` seconds: from `start`, `speed` times as fast, looping; -1 before it starts. */
export function frameOf(d: Pick<LottieData, 'fr' | 'ip' | 'op' | 'speed' | 'start'>, t: number): number {
	if (t < d.start - 1e-6) return -1;
	const len = (d.op - d.ip) / d.fr;
	const local = ((t - d.start) * d.speed) % len;
	return Math.round((d.ip + local * d.fr) * 100) / 100;
}
/** How long one round of it takes in motion, seconds. */
export const loopOf = (d: Pick<LottieData, 'fr' | 'ip' | 'op' | 'speed'>) => (d.op - d.ip) / d.fr / d.speed;

/** The file put inside another Lottie (motion's export, `fps` frames a second, `op` frames long): its pictures and
 * compositions as assets (ids kept apart by `tag`), its layers as one composition, and that composition played from
 * `start` at `speed`, once per round, each round a layer of its own (`base`: the moving, sizing, fading). */
export function embedLottie(file: Json, d: LottieData, tag: string, fps: number, op: number, base: Json): { assets: Json[]; layers: Json[]; fonts: Json[]; chars: Json[] } {
	const f = structuredClone(file);
	// Every reference to its assets renamed, so two files (or motion's own pictures) cannot clash.
	const rename = (o: unknown) => {
		if (Array.isArray(o)) return o.forEach(rename);
		if (!o || typeof o !== 'object') return;
		const j = o as Json;
		if (typeof j.refId === 'string') j.refId = `${tag}${j.refId}`;
		for (const v of Object.values(j)) if (v && typeof v === 'object') rename(v);
	};
	const own = (Array.isArray(f.assets) ? f.assets : []) as Json[];
	own.forEach((a) => ((a.id = `${tag}${a.id}`), rename(a.layers)));
	rename(f.layers);
	const comp = `${tag}comp`;
	const sr = fps / d.fr / d.speed;
	const round = (d.op - d.ip) * sr;
	const from = d.start * fps;
	const layers: Json[] = [];
	for (let k = 0; from + k * round < op && k < 1000; k++) {
		const at = from + k * round;
		layers.push({ ...base, ty: 0, refId: comp, w: d.w, h: d.h, sr: Math.round(sr * 1000) / 1000, st: Math.round((at - d.ip * sr) * 100) / 100, ip: Math.round(at * 100) / 100, op: Math.round(Math.min(op, at + round) * 100) / 100 });
	}
	return { assets: [...own, { id: comp, layers: f.layers as Json[] }], layers, fonts: ((f.fonts as Json)?.list as Json[]) ?? [], chars: (f.chars as Json[]) ?? [] };
}
