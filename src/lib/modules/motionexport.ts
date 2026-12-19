// motion's files (MotionTool.svelte): video (WebM), GIF, animated SVG and Lottie, and the moment at the playhead as
// a PNG. Fonts and photos are written into each file, as a file cannot reach gro's server. `say` tells the window
// how far it has come.
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { fontFaceIn } from '#lib/modules/gfonts.js';
import { animatedSvg, content, frameSvg, full, lottie, type Layer, type Motion, type Stop } from '#lib/modules/motion.js';
import { recolour, type LottieData } from '#lib/modules/lottiefile.js';
import { canvasPng } from '#lib/modules/topng.js';

type Measures = Parameters<typeof frameSvg>[2];
/** What an export needs: the motion, the letters' measure, the ground for pictures when the motion has none (the
 * dashboard's), and where to say how it goes. */
export type Job = { m: Motion; measure: Measures; ground: string; say: (note: string) => void };

/** The file's name: the top layer's, made safe. */
export const fileName = (m: Motion) => (m.layers.at(-1)?.name || 'motion').replace(/[^\p{L}\p{N}-]+/gu, '-').slice(0, 30) || 'motion';
/** Every photo the layers show, by address. */
export const photosOf = (m: Motion) =>
	new Set(m.layers.flatMap((l) => (l.kind === 'photo' ? [String(l.data.src)] : l.kind === 'free' && l.data.photo ? [String(l.data.photo)] : l.kind === 'stop' ? (l.data as unknown as Stop).frames.flatMap((f) => (f.photo ? [f.photo] : [])) : [])));

/** The fonts written into a file. */
const fontCss = async (m: Motion) => (await Promise.all(m.layers.filter((l) => l.kind === 'text').map((l) => fontFaceIn(String(l.data.font), 700)))).join('');
/** Photos written in, as a file cannot reach gro's picture store. */
async function inline(m: Motion, svg: string) {
	for (const src of photosOf(m)) {
		if (src.startsWith('data:')) continue;
		const blob = await (await fetch(src)).blob();
		const data = await new Promise<string>((ok) => Object.assign(new FileReader(), { onload: (e: ProgressEvent<FileReader>) => ok(String(e.target?.result)) }).readAsDataURL(blob));
		svg = svg.replaceAll(`href="${src}"`, `href="${data}"`);
	}
	return svg;
}
async function bitmap(svg: string) {
	const img = new Image();
	img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
	await img.decode();
	URL.revokeObjectURL(img.src);
	return img;
}
/** Every frame drawn, `fps` a second, `scale` of the canvas; the ground the dashboard's when there is none. */
async function frames({ m, measure, ground, say }: Job, fps: number, scale: number, draw: (c: CanvasRenderingContext2D, i: number) => void | Promise<void>) {
	const css = await fontCss(m);
	const c = Object.assign(document.createElement('canvas'), { width: Math.round(m.w * scale), height: Math.round(m.h * scale) });
	const g = c.getContext('2d', { willReadFrequently: true })!;
	const n = Math.max(1, Math.round(m.length * fps));
	for (let i = 0; i < n; i++) {
		say(`Drawing frame ${i + 1} of ${n}…`);
		const img = await bitmap(await inline(m, frameSvg({ ...m, ground: m.ground || ground }, (i / n) * m.length, measure, css)));
		g.drawImage(img, 0, 0, c.width, c.height);
		await draw(g, i);
	}
	return c;
}

/** The moment `t` as a PNG, for Send to…. */
export async function framePng({ m, measure, ground }: Job, t: number) {
	const img = await bitmap(await inline(m, frameSvg({ ...m, ground: m.ground || ground }, t, measure, await fontCss(m))));
	const c = Object.assign(document.createElement('canvas'), { width: m.w, height: m.h });
	c.getContext('2d')!.drawImage(img, 0, 0, m.w, m.h);
	return canvasPng(c);
}
export async function gifFile(job: Job) {
	const { m } = job;
	const gif = GIFEncoder();
	const fps = Math.min(m.fps, 20);
	await frames(job, fps, Math.min(1, 600 / Math.max(m.w, m.h)), (g, i) => {
		const { data, width, height } = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
		const pal = quantize(data, 256);
		gif.writeFrame(applyPalette(data, pal), width, height, { palette: pal, delay: Math.round(1000 / fps), ...(i ? {} : { repeat: 0 }) });
	});
	gif.finish();
	return new Blob([new Uint8Array(gif.bytes())], { type: 'image/gif' });
}
export async function videoFile(job: Job) {
	const { m, say } = job;
	const shots: ImageBitmap[] = [];
	const c = await frames(job, m.fps, 1, async (g) => void shots.push(await createImageBitmap(g.canvas)));
	say('Recording…');
	const g = c.getContext('2d')!;
	const stream = c.captureStream(m.fps);
	const type = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
	const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 });
	const parts: Blob[] = [];
	rec.ondataavailable = (e) => parts.push(e.data);
	const done = new Promise((ok) => (rec.onstop = ok));
	rec.start();
	// Recorded as it plays: a frame each 1/fps of a second.
	for (const s of shots) {
		g.drawImage(s, 0, 0);
		await new Promise((ok) => setTimeout(ok, 1000 / m.fps));
	}
	rec.stop();
	await done;
	return new Blob(parts, { type: 'video/webm' });
}
export async function svgFile({ m, measure }: Job) {
	return new Blob([await inline(m, animatedSvg(m, measure, Math.min(m.fps, 24), await fontCss(m)))], { type: 'image/svg+xml' });
}
export async function lottieFile({ m, measure, say }: Job) {
	const css = await fontCss(m);
	const pics = new Map<string, { data: string; w: number; h: number }>();
	const files = new Map<string, Record<string, unknown>>();
	const picture = async (key: string, l: Layer, tag: string) => {
		const c = content(l, full(m, l, 0), tag, measure);
		const img = await bitmap(await inline(m, c.svg.replace(/^(<svg[^>]*>)/, `$1<style>${css}</style>`)));
		const cv = Object.assign(document.createElement('canvas'), { width: Math.round(c.w), height: Math.round(c.h) });
		cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
		pics.set(key, { data: cv.toDataURL('image/png'), w: cv.width, h: cv.height });
	};
	for (const [i, l] of m.layers.entries()) {
		if (l.kind === 'shape' || l.kind === 'free') continue;
		if (l.kind === 'lottie') {
			const d = l.data as unknown as LottieData;
			files.set(l.id, recolour(await (await fetch(d.src)).json(), d.colours));
			continue;
		}
		say(`Drawing ${l.name}…`);
		if (l.kind !== 'stop') await picture(l.id, l, `p${i}`);
		// Each stop-motion frame a picture of its own: the layer with that frame alone.
		else for (const [k, f] of (l.data as unknown as Stop).frames.entries()) await picture(`${l.id}#${k}`, { ...l, data: { ...l.data, frames: [f] } }, `p${i}f${k}`);
	}
	return new Blob([JSON.stringify(lottie(m, measure, pics, files))], { type: 'application/json' });
}
