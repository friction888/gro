import { describe, expect, it } from 'vitest';
import { animatedSvg, bezier, changes, content, frameSvg, full, keyAt, lottie, lottieDraw, lottieKey, readMotion, stopFrameAt, stopStart, valuesAt, type Layer, type Motion, type Stop } from './motion';

const measure = () => (t: string) => [...t].length * 100;
const M = (layers: Layer[] = []): Motion => ({ w: 1000, h: 500, length: 2, fps: 10, ground: '#112233', layers });
const shape = (id = 'a'): Layer => ({ id, kind: 'shape', name: 'Square', data: { shape: 'rect', colour: '#ff0000' }, keys: [] });

describe('keyframes', () => {
	it('easing: the ends fixed, Smooth slow at both ends, Spring past the end', () => {
		const smooth = bezier([0.42, 0, 0.58, 1]);
		expect([smooth(0), smooth(1)]).toEqual([0, 1]);
		expect(smooth(0.5)).toBeCloseTo(0.5, 2);
		expect(smooth(0.1)).toBeLessThan(0.1);
		expect(Math.max(...[0.5, 0.6, 0.7, 0.8].map(bezier([0.34, 1.56, 0.64, 1])))).toBeGreaterThan(1);
	});
	it('no keyframes: the middle, full size, seen; its own colour', () => {
		expect(full(M(), shape(), 1)).toMatchObject({ x: 500, y: 250, size: 100, turn: 0, fade: 100, 's.colour': '#ff0000' });
	});
	it('between two keyframes numbers slide and colours blend; before and after, they hold', () => {
		let l = shape();
		const m = M([l]);
		l = keyAt(m, l, 0, { x: 0, 's.colour': '#000000' });
		l = keyAt(m, l, 2, { x: 1000, 's.colour': '#ffffff' });
		l = { ...l, keys: l.keys.map((k) => ({ ...k, ease: 'linear' })) };
		expect(valuesAt(l, 1)).toMatchObject({ x: 500, 's.colour': '#7f7f7f' });
		expect(valuesAt(l, -1).x).toBe(0);
		expect(valuesAt(l, 5).x).toBe(1000);
	});
	it('a value keyed for the first time holds still elsewhere; keying again at the same time changes that keyframe', () => {
		const m = M();
		let l = keyAt(m, shape(), 0, { x: 100 });
		l = keyAt(m, l, 1, { x: 300 });
		l = keyAt(m, l, 1, { size: 50 });
		expect(l.keys).toHaveLength(2);
		expect(l.keys[0]!.v).toEqual({ x: 100, size: 100 });
		expect(l.keys[1]!.v).toEqual({ x: 300, size: 50 });
	});
	it('a keyframe in between starts where the movement is', () => {
		const m = M();
		let l = keyAt(m, shape(), 0, { x: 0 });
		l = keyAt(m, l, 2, { x: 1000 });
		l = keyAt(m, l, 1, { y: 10 });
		expect(l.keys[1]!.v.x).toBe(500);
	});
});

describe('pictures', () => {
	it('a drawing drawn in: only the first strokes', () => {
		const stroke = { brush: 'pen', colour: '#000000', size: 4, points: [[0, 0, 0.5], [10, 10, 0.5]] };
		const l: Layer = { id: 'f', kind: 'free', name: 'draw', data: { w: 1600, h: 1000, strokes: [stroke, stroke, stroke, stroke] }, keys: [] };
		const count = (drawn: number) => content(l, { drawn }, 't', measure).svg.split('<path').length - 1;
		expect([count(100), count(50), count(0)]).toEqual([4, 2, 0]);
	});
	it('a frame: the ground, each layer placed by its middle, turned, sized, seen, and named for picking', () => {
		const m = M([shape()]);
		m.layers[0] = keyAt(m, m.layers[0]!, 0, { x: 200, turn: 45, size: 50, fade: 40 });
		const s = frameSvg(m, 0, measure);
		expect(s).toContain('<rect width="1000" height="500" fill="#112233"/>');
		expect(s).toContain('data-layer="a" transform="translate(200 250) rotate(45) scale(0.5) translate(-150 -150)" opacity="0.4"');
	});
});

describe('files', () => {
	const moving = () => {
		const m = M([shape()]);
		m.layers[0] = keyAt(m, keyAt(m, m.layers[0]!, 0, { x: 0 }), 2, { x: 1000 });
		return m;
	};
	it('animated SVG: a frame per tenth, a picture that never changes kept once', () => {
		const m = moving();
		expect(changes(m.layers[0]!)).toBe(false);
		const s = animatedSvg(m, measure);
		expect(s.split('<animate ').length - 1).toBe(20);
		expect(s.split('<rect width="300"').length - 1).toBe(1);
	});
	it('a picture that changes is drawn in every frame', () => {
		const m = M([shape()]);
		m.layers[0] = keyAt(m, keyAt(m, m.layers[0]!, 0, { 's.colour': '#000000' }), 2, { 's.colour': '#ffffff' });
		expect(changes(m.layers[0]!)).toBe(true);
		expect(animatedSvg(m, measure).split('<rect width="300"').length - 1).toBe(20);
	});
	it('a Type pattern is drawn once in an animated SVG, each column moving by itself; keyed colours draw every frame', () => {
		const cells = Array.from({ length: 32 }, () => '1'.repeat(120));
		const type = (): Layer => ({ id: 't', kind: 'type', name: 'Sample', data: { cells, shape: 'mixed', scale: 80, colour: '#ff0000', bounce: 30 }, keys: [] });
		const s = animatedSvg(M([type()]), measure);
		expect(s.length).toBeLessThan(400_000);
		expect(s.split('<animateTransform').length - 1).toBe(120);
		const m = M([type()]);
		m.layers[0] = keyAt(m, keyAt(m, m.layers[0]!, 0, { 's.colour': '#000000' }), 2, { 's.colour': '#ffffff' });
		expect(animatedSvg(m, measure)).not.toContain('<animateTransform');
	});
	it('Lottie: frames, a shape layer keyframed, the ground last; a picture layer from the page', () => {
		const m = moving();
		m.layers.push({ id: 'p', kind: 'photo', name: 'Photo', data: { src: '/x', w: 100, h: 50 }, keys: [] });
		const j = lottie(m, measure, new Map([['p', { data: 'data:image/png;base64,AA', w: 600, h: 300 }]])) as { op: number; layers: { ty: number; nm: string; ks: { p: { a: number; k: { t: number; s: number[] }[] } } }[]; assets: unknown[] };
		expect(j.op).toBe(20);
		expect(j.layers.map((l) => l.ty)).toEqual([2, 4, 4]);
		expect(j.layers.at(-1)!.nm).toBe('Ground');
		expect(j.layers[1]!.ks.p.a).toBe(1);
		expect(j.layers[1]!.ks.p.k.map((k) => [k.t, k.s[0]])).toEqual([[0, 0], [20, 1000]]);
		expect(j.assets).toHaveLength(1);
	});
	it('reading: wrong layers and keyframes dropped, numbers held in range', () => {
		const r = readMotion(JSON.stringify({ length: 99, layers: [shape(), { id: 'x', kind: 'video', data: {} }, { ...shape('b'), keys: [{ t: 'no' }, { t: 1, ease: 'wobble', v: { x: 1 } }] }] }), M());
		expect(r.length).toBe(30);
		expect(r.layers.map((l) => l.id)).toEqual(['a', 'b']);
		expect(r.layers[1]!.keys).toEqual([{ t: 1, ease: 'smooth', v: { x: 1 } }]);
		expect(readMotion('nope', M())).toEqual(M());
	});
});

describe('stop motion', () => {
	const frame = (colour: string, hold?: number) => ({ w: 1600, h: 900, strokes: [{ brush: 'pen' as const, colour, size: 4, points: [[0, 0, 0.5] as [number, number, number]] }], ...(hold ? { hold } : {}) });
	const stop: Stop = { fps: 4, frames: [frame('#111111'), frame('#222222', 2), frame('#333333')] };
	const layer: Layer = { id: 's', kind: 'stop', name: 'Stop motion', data: stop as never, keys: [] };
	it('frames one after another, each held its steps, looping', () => {
		expect([0, 0.25, 0.5, 0.75, 1, 1.25].map((t) => stopFrameAt(stop, t))).toEqual([0, 1, 1, 2, 0, 1]);
		expect(stopStart(stop, 2)).toBe(0.75);
		expect(stopFrameAt({ fps: 12, frames: [] }, 1)).toBe(-1);
	});
	it('its picture is the frame at that moment, and changes', () => {
		expect(content(layer, {}, 't', measure, 0).svg).toContain('#111111');
		expect(content(layer, {}, 't', measure, 0.75).svg).toContain('#333333');
		expect(changes(layer)).toBe(true);
		expect(frameSvg(M([layer]), 0.5, measure)).toContain('#222222');
	});
	it('Lottie: its frames as pictures one after another, looped for the whole length', () => {
		const m = { ...M([layer]), ground: '', length: 2 };
		const pics = new Map([0, 1, 2].map((k) => [`s#${k}`, { data: 'data:image/png;base64,AA', w: 800, h: 450 }]));
		const j = lottie(m, measure, pics) as { layers: { ty: number; ip: number; op: number; st: number }[]; assets: { id: string; layers?: { ip: number; op: number }[] }[] };
		const comp = j.assets.find((a) => a.layers)!;
		// motion at 10 frames a second, stop motion at 4: a step is 2.5 of motion's frames, the loop 10.
		expect(comp.layers!.map((l) => [l.ip, l.op])).toEqual([[0, 3], [3, 8], [8, 10]]);
		expect(j.layers.map((l) => [l.ty, l.ip, l.op, l.st])).toEqual([[0, 10, 20, 10], [0, 0, 10, 0]]);
	});
	it('kept and read back', () => {
		expect(readMotion(JSON.stringify(M([layer])), M()).layers[0]!.kind).toBe('stop');
	});
});

describe('Lottie layers', () => {
	const data = { src: '/api/images/f', w: 200, h: 100, fr: 10, ip: 0, op: 10, found: ['#ff0000'], colours: { '#ff0000': '#0000ff' }, speed: 1, start: 0.5 };
	const l: Layer = { id: 'lo', kind: 'lottie', name: 'Lottie', data, keys: [] };

	it('its frame drawn by the page, ids its own, nothing before it starts; always changing; kept when read', () => {
		lottieDraw.set(lottieKey(data), (f) => `<g id="__lottie_element_1" data-f="${f}"/>`);
		const c = content(l, full(M([l]), l, 1), 'x', measure, 1);
		expect([c.w, c.h]).toEqual([200, 100]);
		expect(c.svg).toContain('data-f="5"');
		expect(c.svg).toContain('id="xlo1"');
		expect(content(l, full(M([l]), l, 0), 'x', measure, 0).svg).not.toContain('data-f');
		expect(changes(l)).toBe(true);
		expect(readMotion(JSON.stringify(M([l])), M()).layers[0]!.kind).toBe('lottie');
		lottieDraw.clear();
	});

	it('in the Lottie file: its file inside, played from its start, a round a layer', () => {
		const file = { fr: 10, ip: 0, op: 10, w: 200, h: 100, layers: [{ ty: 4, shapes: [] }], assets: [] };
		const out = lottie(M([l]), measure, new Map(), new Map([['lo', file]])) as { assets: { id: string }[]; layers: { ty: number; refId: string; ip: number }[] };
		expect(out.assets.map((a) => a.id)).toEqual(['L0_comp']);
		expect(out.layers.filter((x) => x.refId === 'L0_comp').map((x) => x.ip).sort((a, b) => a - b)).toEqual([5, 15]);
		expect((lottie(M([l]), measure, new Map()) as { layers: { refId?: string }[] }).layers.some((x: { refId?: string }) => x.refId === 'L0_comp')).toBe(false);
	});
});
