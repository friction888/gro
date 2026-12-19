<script lang="ts">
	// motion's window (owner, 2026-10-30; rules in motion.ts): the canvas (size, length, ground), Add (Text, Shape,
	// Photo, or a copy of a draw drawing from this dashboard), the layers, and the one
	// picked: what it is, and its values at the playhead (changing one keys it there), how it eases on. The stage shows
	// the moment at the playhead (drag a layer to move it); the timeline below plays, and shows each layer's
	// keyframes. Export: video (WebM), GIF, animated SVG, Lottie. Kept in the module's values (`motion`). A Lottie file
	// opened here (owner, 2026-11-02) is a layer: its colours swapped, how fast and when it plays (lottiefile.ts).
	import { download } from '#lib/download.js';
	import { setContext, untrack } from 'svelte';
	import { picker } from '#lib/ColourPicker.svelte';
	import Icon from '#lib/Icon.svelte';
	import { getApp } from '#lib/app.js';
	import { keepPicture } from '#lib/pictures.js';
	import { DEFAULT_LOOK, paletteOf } from '#lib/theme.js';
	import { FONT_KINDS, stack } from '#lib/modules/fontlist.js';
	import { readFree } from '#lib/modules/free.js';
	import { loadFont } from '#lib/modules/gfonts.js';
	import { content, DRAWN, EASES, FIELDS, fitSize, frameSvg, full, keyAt, lottieDraw, lottieKey, MOVES, readMotion, SHAPES, SIZES, STOP_FPS, stopStart, type Kind, type Layer, type Motion, type Stop, type StopFrame, type Value } from '#lib/modules/motion.js';
	import FreeTool from '#lib/modules/FreeTool.svelte';
	import { freeSvg, WIDTH } from '#lib/modules/free.js';
	import { drawingIn } from '#lib/modules/storyfile.js';
	import { readPixels } from '#lib/modules/pixel.js';
	import { readDrawings, readIcons } from '#lib/modules/sketch.js';
	import Studio from '#lib/modules/Studio.svelte';
	import StartScreen from '#lib/modules/StartScreen.svelte';
	import { RAINBOW } from '#lib/modules/draw.js';
	import SendTo from '#lib/modules/SendTo.svelte';
	import { LOOPS, loopSvg, TYPE_SHAPES } from '#lib/modules/loops.js';
	import { fileName, framePng, gifFile, lottieFile, svgFile, videoFile, type Job } from '#lib/modules/motionexport.js';
	import { lottieColours, loopOf as lottieLoop, readLottie, type LottieData } from '#lib/modules/lottiefile.js';
	import { prepare, release } from '#lib/modules/lottieplay.js';

	let { values, set }: { values: Record<string, unknown>; set: (key: string, value: string) => void } = $props();
	const app = getApp();
	const palette = () => paletteOf(app?.look() ?? DEFAULT_LOOK);
	let m = $state<Motion>(readMotion(untrack(() => values.motion), { w: 1080, h: 1080, length: 3, fps: 24, ground: palette()[0], layers: [] }));
	let timer: ReturnType<typeof setTimeout> | undefined;
	const flush = () => (clearTimeout(timer), (timer = undefined), set('motion', JSON.stringify(m)));
	const change = (next: Motion) => ((m = next), clearTimeout(timer), (timer = setTimeout(flush, 400)));
	$effect(() => () => timer && flush());
	let t = $state(0);
	setContext('studio-right', true); // the tools on the left, the settings on the right, as draw (Studio.svelte)
	// The start screen (owner, 2026-11-21, as draw's): while nothing is added, what shape to make it, or a stop
	// motion or a Lottie file to start from.
	let start = $state(!untrack(() => m.layers.length));
	const [TURQUOISE, GREEN, YELLOW, MUSTARD, PINK, PURPLE] = RAINBOW as [string, string, string, string, string, string];
	const START = [
		{ name: 'Shape', kinds: [
			{ id: 'Square', icon: 'square' as const, name: 'Square', about: '1:1, a post', colours: [TURQUOISE] },
			{ id: '16:9', icon: 'video' as const, name: 'Wide', about: '16:9, a video', colours: [PINK, YELLOW] },
			{ id: '9:16', icon: 'maximize' as const, name: 'Tall', about: '9:16, a story or reel', colours: [PURPLE] },
			{ id: '4:5', icon: 'image' as const, name: 'Portrait', about: '4:5, a feed post', colours: [null, YELLOW, GREEN] }
		] },
		{ name: 'Start from', kinds: [
			{ id: 'stop', icon: 'film' as const, name: 'Stop motion', about: 'Frame by frame, drawn or photographed', colours: [MUSTARD, PINK] },
			{ id: 'lottie', icon: 'sparkle' as const, name: 'Lottie file', about: 'An animation made elsewhere (.json)' }
		] }
	];
	function begin(kind: string) {
		start = false;
		const size = SIZES.find(([label]) => label === kind);
		if (size) return change({ ...m, w: size[1], h: size[2] });
		if (kind === 'stop') add('stop', 'Stop motion', { fps: 12, frames: [blankFrame()] });
		if (kind === 'lottie') lottieInput?.click();
	}
	let sel = $state<string | null>(null);
	const picked = $derived(m.layers.find((l) => l.id === sel));
	const patch = (id: string, f: (l: Layer) => Layer) => change({ ...m, layers: m.layers.map((l) => (l.id === id ? f(l) : l)) });
	const keyNow = (l: Layer, v: Record<string, Value>) => patch(l.id, (x) => keyAt(m, x, t, v));

	// ---- Fonts: the texts' on the page, the letters measured in them once they are there ----
	let ready = $state(0);
	const fonts = $derived([...new Set(m.layers.flatMap((l) => (l.kind === 'text' || l.kind === 'type' ? [String(l.data.font)] : [])))]);
	/** A Type pattern's words as cells (rows of 0 and 1), `high` cells to a line, drawn in its font. Cells stops at
	 * 32: the animated SVG holds every inked cell once (each column moving by itself), a few hundred KB at most. */
	function typeCells(text: string, font: string, high: number): string[] {
		const lines = text.split('\n');
		const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
		const set = () => ((c.font = `700 ${high}px ${stack(font)}`), (c.textBaseline = 'alphabetic'), (c.fillStyle = '#000'));
		set();
		const w = Math.max(1, ...lines.map((l) => Math.ceil(c.measureText(l).width)));
		const lh = Math.ceil(high * 1.2);
		[c.canvas.width, c.canvas.height] = [w, lh * lines.length];
		set();
		lines.forEach((l, i) => c.fillText(l, 0, i * lh + high));
		const px = c.getImageData(0, 0, w, lh * lines.length).data;
		const rows = Array.from({ length: lh * lines.length }, (_, y) => Array.from({ length: w }, (_, x) => (px[(y * w + x) * 4 + 3]! >= 128 ? '1' : '0')).join(''));
		while (rows.length > 1 && !rows[0]!.includes('1')) rows.shift();
		while (rows.length > 1 && !rows.at(-1)!.includes('1')) rows.pop();
		return rows;
	}
	// Type patterns' cells worked out again when their words, font or Cells change, and once their font is there.
	$effect(() => {
		void ready;
		for (const l of m.layers.filter((x) => x.kind === 'type')) {
			const cells = typeCells(String(l.data.text), String(l.data.font), Number(l.data.high));
			if (cells.join() !== (l.data.cells as string[] | undefined)?.join()) patch(l.id, (x) => ({ ...x, data: { ...x.data, cells } }));
		}
	});
	$effect(() => void Promise.all(fonts.map((f) => loadFont(f).then(() => document.fonts.load(`700 200px '${f}'`).catch(() => {})))).then(() => ready++));
	const ruler = document.createElement('canvas').getContext('2d')!;
	const measure = (font: string, weight: number) => (s: string) => ((ruler.font = `${weight} 200px ${stack(font)}`), ruler.measureText(s).width);
	const frame = $derived((void ready, frameSvg(m, t, measure)));
	// Lottie layers' files played out of sight, each drawn once it is there; files no longer used put away.
	const lotties = $derived(m.layers.filter((l) => l.kind === 'lottie').map((l) => l.data as unknown as LottieData));
	$effect(() => {
		release(new Set(lotties.map(lottieKey)));
		for (const d of lotties) if (!lottieDraw.has(lottieKey(d))) prepare(d).then(() => ready++, (e) => (note = `That did not work: ${(e as Error).message}`));
	});
	$effect(() => () => release());

	// ---- Adding ----
	const id = () => Math.random().toString(36).slice(2, 10);
	function add(kind: Kind, name: string, data: Record<string, unknown>) {
		const l: Layer = { id: id(), kind, name, data, keys: [] };
		const c = content(l, full(m, l, 0), 'fit', measure);
		// A stop-motion layer fills the canvas; anything else fits two thirds of it.
		const placed = keyAt(m, l, 0, { size: kind === 'stop' ? Math.round(Math.min(m.w / c.w, m.h / c.h) * 100) : fitSize(m, c) });
		change({ ...m, layers: [...m.layers, placed] });
		sel = l.id;
	}
	let photoInput = $state<HTMLInputElement>();
	async function addPhoto(file?: File) {
		if (!file) return;
		const img = new Image();
		img.src = URL.createObjectURL(file);
		await img.decode();
		const src = await keepPicture(file);
		add('photo', file.name.replace(/\.[^.]+$/, '') || 'Photo', { src, w: img.naturalWidth, h: img.naturalHeight });
		URL.revokeObjectURL(img.src);
	}
	let lottieInput = $state<HTMLInputElement>();
	async function addLottie(file?: File) {
		if (!file) return;
		let json: unknown;
		try {
			json = JSON.parse(await file.text());
		} catch {}
		const info = readLottie(json);
		if (!info) return void (note = 'That is not a Lottie file (a .json from LottieFiles or After Effects).');
		const src = await keepPicture(new Blob([JSON.stringify(json)], { type: 'application/json' }));
		if (!src.startsWith('/api/images/')) return void (note = 'gro could not keep that file (5 MB at most).');
		// Opened on an empty canvas: the canvas takes the file's size, speed and length.
		if (!m.layers.length) m = { ...m, w: Math.round(Math.min(4000, Math.max(100, info.w))), h: Math.round(Math.min(4000, Math.max(100, info.h))), fps: Math.round(Math.min(60, Math.max(6, info.fr))), length: Math.min(30, Math.max(0.5, Math.round(((info.op - info.ip) / info.fr) * 100) / 100)) };
		const data: LottieData = { src, ...info, found: lottieColours(json), colours: {}, speed: 1, start: 0 };
		const l: Layer = { id: id(), kind: 'lottie', name: file.name.replace(/\.[^.]+$/, '') || 'Lottie', data: data as never, keys: [] };
		const fill = Math.round(Math.min(m.w / info.w, m.h / info.h) * 100);
		change({ ...m, layers: [...m.layers, keyAt(m, l, 0, { size: m.layers.length ? fitSize(m, { w: info.w, h: info.h, svg: '' }) : fill })] });
		sel = l.id;
	}
	const lot = $derived(picked?.kind === 'lottie' ? (picked.data as unknown as LottieData) : null);
	const setLottie = (p: Partial<LottieData>) => picked && patch(picked.id, (l) => ({ ...l, data: { ...l.data, ...p } }));

	/** What the other tools on this dashboard have made, to copy in. */
	type Source = { label: string; kind: Kind; data: Record<string, unknown> };
	const sources = $derived.by(() => {
		const out: [group: string, Source[]][] = [];
		const walk = (mods: unknown[]) =>
			mods.forEach((raw) => {
				const mod = raw as { type?: string; config?: { name?: string; modules?: unknown[]; simple?: { template?: string; values?: Record<string, unknown> } } };
				if (Array.isArray(mod.config?.modules)) walk(mod.config.modules);
				const [tpl, v] = [mod.config?.simple?.template, mod.config?.simple?.values ?? {}];
				const list: Source[] = [];
				if (tpl === 'sketch') {
					if (v.free) readFree(v.free).forEach((d, i) => d.strokes.length && list.push({ label: `Free ${i + 1}`, kind: 'free', data: d }));
					if (v.pixels) readPixels(v.pixels).forEach((d, i) => d.data.replace(/\./g, '') && list.push({ label: `Pixel ${i + 1}`, kind: 'pixel', data: d }));
					if (v.drawings) readDrawings(v.drawings).forEach((d, i) => d.shapes.length && list.push({ label: `Grid ${i + 1}`, kind: 'grid', data: d }));
					if (v.icons) readIcons(v.icons).forEach((d, i) => d.shapes.length && list.push({ label: d.name || `Icon ${i + 1}`, kind: 'grid', data: d }));
				}
				if (list.length) out.push([`draw${mod.config?.name ? `: ${mod.config.name}` : ''}`, list]);
			});
		walk(app?.current()?.modules ?? []);
		return out;
	});
	function addFrom(value: string) {
		const [g, i] = value.split(':').map(Number);
		const s = sources[g!]?.[1][i!];
		if (s) add(s.kind, s.label, $state.snapshot(s.data) as Record<string, unknown>);
	}

	// ---- Stop motion (owner, 2026-11-01): the frame worked on, drawn, from the camera or from photos ----
	const stop = $derived(picked?.kind === 'stop' ? (picked.data as unknown as Stop) : null);
	let fi = $state(0);
	let view = $state<'stage' | 'draw' | 'camera'>('stage');
	let onion = $state(true);
	// Another layer picked: its first frame, on the stage.
	$effect(() => {
		void sel;
		fi = 0;
		view = 'stage';
	});
	const frameNow = $derived(stop?.frames[Math.min(fi, stop.frames.length - 1)]);
	const before = $derived(stop && fi > 0 ? stop.frames[fi - 1] : undefined);
	const blankFrame = (): StopFrame => ({ w: WIDTH, h: Math.round((WIDTH * m.h) / m.w), strokes: [] });
	const isBlank = (f: StopFrame) => !f.strokes.length && !f.photo;
	const setStop = (f: (s: Stop) => Stop) => picked && patch(picked.id, (l) => ({ ...l, data: f(l.data as unknown as Stop) as never }));
	const setFrame = (i: number, f: StopFrame) => setStop((s) => ({ ...s, frames: s.frames.map((x, k) => (k === i ? f : x)) }));
	/** To frame `i`: the stage shows it. */
	function goFrame(i: number) {
		if (!stop) return;
		fi = i;
		t = Math.min(m.length, Math.round(stopStart(stop, i) * 100) / 100);
		playing = false;
	}
	/** Frames in after the one worked on (a lone blank frame taken over), the last of them worked on next. */
	function insert(add: StopFrame[]) {
		if (!stop || !add.length) return;
		const fresh = stop.frames.length === 1 && isBlank(stop.frames[0]!);
		const frames = fresh ? add : [...stop.frames.slice(0, fi + 1), ...add, ...stop.frames.slice(fi + 1)];
		setStop((s) => ({ ...s, frames }));
		goFrame(fresh ? add.length - 1 : fi + add.length);
	}
	function shiftFrame(by: number) {
		if (!stop) return;
		const frames = [...stop.frames];
		const [f] = frames.splice(fi, 1);
		frames.splice(fi + by, 0, f!);
		setStop((s) => ({ ...s, frames }));
		goFrame(fi + by);
	}
	function deleteFrame() {
		if (!stop || stop.frames.length < 2) return;
		setStop((s) => ({ ...s, frames: s.frames.filter((_, k) => k !== fi) }));
		goFrame(Math.max(0, fi - 1));
	}
	async function photoFrame(b: Blob): Promise<StopFrame> {
		const bm = await createImageBitmap(b);
		return { w: WIDTH, h: Math.round((WIDTH * bm.height) / bm.width), photo: await keepPicture(b), strokes: [] };
	}
	let framesInput = $state<HTMLInputElement>();
	/** Several photos at once, as frames in their names' order (IMG_2 before IMG_10). */
	async function addPhotos(files: FileList | null) {
		const list = [...(files ?? [])].filter((f) => f.type.startsWith('image/')).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
		const out: StopFrame[] = [];
		for (const f of list) out.push(await photoFrame(f));
		insert(out);
	}
	let video = $state<HTMLVideoElement>();
	let camProblem = $state('');
	$effect(() => {
		if (view !== 'camera' || !stop) return;
		if (!navigator.mediaDevices?.getUserMedia) return void (camProblem = 'The browser lets gro use a camera only over https, or on this computer (localhost).');
		let stream: MediaStream | null = null;
		let gone = false;
		navigator.mediaDevices
			.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
			.then((s) => {
				if (gone) return s.getTracks().forEach((x) => x.stop());
				stream = s;
				if (video) video.srcObject = s;
				camProblem = '';
			})
			.catch((e: Error) => (camProblem = `No camera: ${e.message}`));
		return () => ((gone = true), stream?.getTracks().forEach((x) => x.stop()));
	});
	async function take() {
		if (!video?.videoWidth) return;
		const c = Object.assign(document.createElement('canvas'), { width: video.videoWidth, height: video.videoHeight });
		c.getContext('2d')!.drawImage(video, 0, 0);
		const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
		if (b) insert([await photoFrame(b)]);
	}
	const loopOf = (s: Stop) => s.frames.reduce((a, f) => a + Math.max(1, f.hold ?? 1), 0) / s.fps;

	// ---- Layers ----
	const shift = (i: number, by: number) => {
		const ls = [...m.layers];
		const [l] = ls.splice(i, 1);
		ls.splice(Math.max(0, Math.min(ls.length, i + by)), 0, l!);
		change({ ...m, layers: ls });
	};
	const remove = (lid: string) => (change({ ...m, layers: m.layers.filter((l) => l.id !== lid) }), sel === lid && (sel = null));
	const keyHere = $derived(picked?.keys.findIndex((k) => Math.abs(k.t - t) < 0.005) ?? -1);
	const easeHere = $derived(picked ? ([...picked.keys].reverse().find((k) => k.t <= t + 0.005) ?? picked.keys[0])?.ease : undefined);
	const now = $derived(picked ? full(m, picked, t) : {});
	/** A keyframe at the playhead holding the picked layer's values as they are there (owner, 2026-11-01: one to see). */
	function addKey() {
		if (!picked) return;
		const v = full(m, picked, t);
		const keys = [...MOVES.map(([k]) => k), ...(picked.kind === 'free' || picked.kind === 'grid' ? ['drawn'] : []), ...(FIELDS[picked.kind] ?? []).map(([k]) => `s.${k}`)];
		keyNow(picked, Object.fromEntries(keys.filter((k) => v[k] !== undefined).map((k) => [k, v[k]!])));
		playing = false;
	}

	// ---- The stage: pick a layer, drag it ----
	let stage = $state<HTMLElement>();
	let drag: { id: string; from: DOMPoint; x: number; y: number } | null = null;
	const point = (e: PointerEvent) => {
		const svg = stage?.querySelector('svg');
		const ctm = svg?.getScreenCTM();
		return ctm ? new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse()) : new DOMPoint();
	};
	function down(e: PointerEvent) {
		const hit = (e.target as Element).closest('[data-layer]')?.getAttribute('data-layer');
		sel = hit ?? null;
		const l = m.layers.find((x) => x.id === hit);
		if (!l) return;
		const v = full(m, l, t);
		drag = { id: l.id, from: point(e), x: Number(v.x), y: Number(v.y) };
		stage?.setPointerCapture(e.pointerId);
	}
	function move(e: PointerEvent) {
		if (!drag) return;
		const p = point(e);
		const d = drag;
		m = { ...m, layers: m.layers.map((l) => (l.id === d.id ? keyAt(m, l, t, { x: Math.round(d.x + p.x - d.from.x), y: Math.round(d.y + p.y - d.from.y) }) : l)) };
	}
	const up = () => drag && ((drag = null), change(m));

	// ---- Playing ----
	let playing = $state(false);
	$effect(() => {
		if (!playing) return;
		let last = performance.now();
		let raf = requestAnimationFrame(function tick(now) {
			t = Math.round(((t + (now - last) / 1000) % m.length) * 100) / 100;
			last = now;
			raf = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(raf);
	});
	const secs = (x: number) => `${x.toFixed(2)} s`;

	// ---- Export ----
	let exporting = $state(false);
	let note = $state('');
	let busy = $state(false);
	const job = (): Job => ({ m, measure, ground: palette()[0]!, say: (s) => (note = s) });
	async function run(work: () => Promise<void>) {
		if (busy) return;
		busy = true;
		try {
			await work();
		} catch (e) {
			note = `That did not work: ${(e as Error).message}`;
		}
		busy = false;
	}
	/** Each file made, saved, and said so. */
	const save = (make: (j: Job) => Promise<Blob>, ext: string, done: string, first = '') =>
		run(async () => {
			if (first) note = first;
			download(await make(job()), `${fileName(m)}.${ext}`);
			note = done;
		});
	const exportGif = () => save(gifFile, 'gif', 'GIF saved.');
	const exportVideo = () => save(videoFile, 'webm', 'Video saved.');
	const exportSvg = () => save(svgFile, 'svg', 'Animated SVG saved.', 'Writing the SVG…');
	const exportLottie = () => save(lottieFile, 'json', 'Lottie saved. Shapes, Free drawings and Lottie files stay shapes; the rest are pictures that move.');
</script>

{#snippet bead(label: string, value: string, pick: (c: string) => void)}
	<label class="bead" title="{label} {value}" style:background={value}><input type="color" use:picker aria-label={label} value={value.toLowerCase()} onchange={(e) => pick(e.currentTarget.value.toUpperCase())} /></label>
{/snippet}
{#snippet slider(label: string, value: number, min: number, max: number, pick: (v: number) => void, unit = '', step = 1)}
	<label class="pair"><span class="caption">{label} <span class="value">{Math.round(value * 10) / 10}{unit}</span></span><input class="slider" type="range" {min} {max} {step} aria-label={label} {value} oninput={(e) => pick(Number(e.currentTarget.value))} /></label>
{/snippet}

<svelte:window onkeydown={(e) => view === 'camera' && stop && e.code === 'Space' && !(e.target as Element).closest('input, textarea, select') && (e.preventDefault(), take())} />

<input type="file" accept=".json,application/json" hidden aria-label="Lottie file" bind:this={lottieInput} onchange={(e) => (addLottie(e.currentTarget.files?.[0]), (e.currentTarget.value = ''))} />
<input type="file" accept="image/*" hidden aria-label="Photo" bind:this={photoInput} onchange={(e) => (addPhoto(e.currentTarget.files?.[0]), (e.currentTarget.value = ''))} />
{#if start && !m.layers.length}
	<StartScreen groups={START} hint="Pick a shape to start on; it can change later, under Canvas." onpick={begin} />
{:else}
<Studio>
	{#snippet top()}
		<SendTo from="motion" parcel={() => (m.layers.length ? { kind: 'picture', name: `motion at ${secs(t)}` } : null)} png={() => framePng(job(), t)} tile={{ make: () => svgFile(job()), ratio: m.w / m.h }} />
		<button class="btn opens" aria-expanded={exporting} onclick={() => (exporting = !exporting)}>Export<Icon name="down" /></button>
	{/snippet}
	{#snippet rail()}
		{#if !(stop && view === 'draw')}
		<button class="tool" title="Words that move" onclick={() => add('text', 'Text', { text: 'Hello', font: 'Anton', colour: palette()[4] })}><Icon name="type" />Text</button>
		<button class="tool" title="A circle, square or other shape" onclick={() => add('shape', 'Shape', { shape: 'circle', colour: palette()[2] })}><Icon name="circles" />Shape</button>
		<button class="tool" title="A ready-made shape that moves by itself, once round in the animation's length" onclick={() => add('loop', 'Ring of dots', { loop: 'ring', colour: palette()[2], colour2: palette()[4] })}><Icon name="repeat" />Loops</button>
		<button class="tool" title="Words drawn as a grid of small shapes, a wave running through them" onclick={() => add('type', 'Sample', { text: 'Sample', font: 'Anton', high: 16, cells: typeCells('Sample', 'Anton', 16), shape: 'square', scale: 80, colour: palette()[2], bounce: 30 })}><Icon name="pixels" />Type</button>
		<button class="tool" title="A photo from this computer" onclick={() => photoInput?.click()}><Icon name="image" />Photo</button>
		<button class="tool" title="Frame by frame, drawn or photographed" onclick={() => add('stop', 'Stop motion', { fps: 12, frames: [blankFrame()] })}><Icon name="film" />Stop</button>
		<button class="tool" title="Open a Lottie file (.json)" onclick={() => lottieInput?.click()}><Icon name="sparkle" />Lottie</button>
		{/if}
	{/snippet}
	{#snippet side()}
		<section class="part">
			<span class="caption">Canvas</span>
			<div class="seg" role="group" aria-label="Canvas size">
				{#each SIZES as [label, w, h] (label)}<button aria-pressed={m.w === w && m.h === h} onclick={() => change({ ...m, w, h })}>{label}</button>{/each}
			</div>
			{@render slider('Length', m.length, 0.5, 20, (v) => change({ ...m, length: v }), ' s', 0.5)}
			<div class="row">
				<span class="caption">Background</span>
				<div class="seg" role="group" aria-label="Ground"><button aria-pressed={!m.ground} onclick={() => change({ ...m, ground: '' })}>None</button><button aria-pressed={!!m.ground} onclick={() => change({ ...m, ground: m.ground || palette()[0] })}>Colour</button></div>
				{#if m.ground}{@render bead('Ground', m.ground, (c) => change({ ...m, ground: c }))}{/if}
			</div>
		</section>
		<section class="part">
			<span class="caption">From draw</span>
			<select class="input" aria-label="From a tool" value="" onchange={(e) => (addFrom(e.currentTarget.value), (e.currentTarget.value = ''))}>
				<option value="" disabled>{sources.length ? 'From draw…' : 'Nothing made in draw yet'}</option>
				{#each sources as [group, list], g (g)}<optgroup label={group}>{#each list as s, i (i)}<option value="{g}:{i}">{s.label}</option>{/each}</optgroup>{/each}
			</select>
		</section>
		{#if m.layers.length}
			<section class="part">
				<span class="caption">Layers</span>
				<ol class="layers" aria-label="Layers">
					{#each [...m.layers].reverse() as l (l.id)}
						{@const i = m.layers.indexOf(l)}
						<li>
							<button class="layer" aria-pressed={sel === l.id} onclick={() => (sel = l.id)}>{l.name}</button>
							<button class="btn small ghost icon flip" aria-label="{l.name} up" title="In front" disabled={i === m.layers.length - 1} onclick={() => shift(i, 1)}><Icon name="down" /></button>
							<button class="btn small ghost icon" aria-label="{l.name} down" title="Behind" disabled={i === 0} onclick={() => shift(i, -1)}><Icon name="down" /></button>
							<button class="btn small ghost icon" aria-label="Delete {l.name}" title="Delete" onclick={() => remove(l.id)}><Icon name="trash" /></button>
						</li>
					{/each}
				</ol>
			</section>
		{/if}
		{#if picked}
			<section class="part" aria-label="The one picked">
				<span class="row spread"><span class="caption">{picked.name}</span><span class="value">at {secs(t)}</span></span>
				{#if picked.kind === 'text'}
					<textarea class="input" rows="2" aria-label="Words" value={String(picked.data.text)} oninput={(e) => patch(picked.id, (l) => ({ ...l, name: e.currentTarget.value.split('\n')[0] || 'Text', data: { ...l.data, text: e.currentTarget.value } }))}></textarea>
					<select class="input" aria-label="Font" value={String(picked.data.font)} onchange={(e) => patch(picked.id, (l) => ({ ...l, data: { ...l.data, font: e.currentTarget.value } }))}>
						{#each Object.entries(FONT_KINDS) as [kind, list] (kind)}<optgroup label={kind}>{#each list as f (f)}<option value={f}>{f}</option>{/each}</optgroup>{/each}
					</select>
				{:else if picked.kind === 'stop' && stop && frameNow}
					<div class="seg" role="group" aria-label="Work on">
						{#each [['stage', 'Stage'], ['draw', 'Draw'], ['camera', 'Camera']] as const as [v, label] (v)}<button aria-pressed={view === v} onclick={() => ((view = v), (playing = false))}>{label}</button>{/each}
					</div>
					<ol class="frames" aria-label="Frames">
						{#each stop.frames as f, i (i)}<li><button class="thumb" aria-pressed={i === fi} aria-label="Frame {i + 1}" onclick={() => goFrame(i)}><svg viewBox="0 0 {f.w} {f.h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{@html freeSvg(f, f.photo, `st${i}-`)}</svg></button></li>{/each}
					</ol>
					<span class="caption">Frame {fi + 1} of {stop.frames.length} · loops every {secs(loopOf(stop))}</span>
					<div class="row wrap">
						<button class="btn small" onclick={() => insert([blankFrame()])}><Icon name="plus" />New frame</button>
						<button class="btn small" onclick={() => insert([$state.snapshot(frameNow) as StopFrame])}><Icon name="copy" />Duplicate</button>
						<button class="btn small" onclick={() => framesInput?.click()}><Icon name="image" />Photos</button>
						<button class="btn small ghost icon" aria-label="Frame earlier" title="Earlier" disabled={fi === 0} onclick={() => shiftFrame(-1)}><Icon name="back" /></button>
						<button class="btn small ghost icon later" aria-label="Frame later" title="Later" disabled={fi === stop.frames.length - 1} onclick={() => shiftFrame(1)}><Icon name="back" /></button>
						<button class="btn small ghost icon" aria-label="Delete frame" title="Delete frame" disabled={stop.frames.length < 2} onclick={deleteFrame}><Icon name="trash" /></button>
					</div>
					<input type="file" accept="image/*" multiple hidden aria-label="Photos as frames" bind:this={framesInput} onchange={(e) => (addPhotos(e.currentTarget.files), (e.currentTarget.value = ''))} />
					{@render slider('Hold', frameNow.hold ?? 1, 1, 12, (v) => setFrame(fi, { ...frameNow, hold: v }), (frameNow.hold ?? 1) > 1 ? ' steps' : ' step')}
					<span class="caption">Frames a second</span>
					<div class="seg" role="group" aria-label="Frames a second">
						{#each STOP_FPS as f (f)}<button aria-pressed={stop.fps === f} onclick={() => setStop((s) => ({ ...s, fps: f }))}>{f}</button>{/each}
					</div>
					<label class="switch"><input type="checkbox" bind:checked={onion} /><span class="track"></span>Onion skin</label>
				{:else if lot}
					{#if lot.found.length}
						<span class="caption">Colours</span>
						<div class="row wrap" role="group" aria-label="Colours">
							{#each lot.found as c (c)}{@render bead(`Colour ${c}`, lot.colours[c] ?? c, (to) => setLottie({ colours: { ...lot.colours, [c]: to.toLowerCase() } }))}{/each}
							{#if Object.keys(lot.colours).length}<button class="btn small ghost" onclick={() => setLottie({ colours: {} })}><Icon name="reload" />Its own</button>{/if}
						</div>
					{/if}
					{@render slider('Speed', lot.speed, 0.25, 4, (v) => setLottie({ speed: v }), '×', 0.25)}
					{@render slider('Starts at', lot.start, 0, m.length, (v) => setLottie({ start: v }), ' s', 0.1)}
					<span class="caption">Plays round every {secs(lottieLoop(lot))}</span>
				{:else if picked.kind === 'type'}
					<textarea class="input" rows="2" aria-label="Words" value={String(picked.data.text)} oninput={(e) => patch(picked.id, (l) => ({ ...l, name: e.currentTarget.value.split('\n')[0] || 'Type', data: { ...l.data, text: e.currentTarget.value } }))}></textarea>
					<select class="input" aria-label="Font" value={String(picked.data.font)} onchange={(e) => patch(picked.id, (l) => ({ ...l, data: { ...l.data, font: e.currentTarget.value } }))}>
						{#each Object.entries(FONT_KINDS) as [kind, list] (kind)}<optgroup label={kind}>{#each list as f (f)}<option value={f}>{f}</option>{/each}</optgroup>{/each}
					</select>
					<div class="seg" role="group" aria-label="Cell shape">
						{#each TYPE_SHAPES as [k, label] (k)}<button aria-pressed={picked.data.shape === k} onclick={() => patch(picked.id, (l) => ({ ...l, data: { ...l.data, shape: k } }))}>{label}</button>{/each}
					</div>
					{@render slider('Cells', Number(picked.data.high), 6, 32, (v) => patch(picked.id, (l) => ({ ...l, data: { ...l.data, high: v } })), ' high', 1)}
					{@render slider('Cell size', Number(picked.data.scale), 20, 100, (v) => patch(picked.id, (l) => ({ ...l, data: { ...l.data, scale: v } })), ' %', 5)}
				{:else if picked.kind === 'loop'}
					<div class="loops" role="group" aria-label="Loop">
						{#each LOOPS as [k, label] (k)}<button aria-pressed={picked.data.loop === k} title={label} onclick={() => patch(picked.id, (l) => ({ ...l, name: label, data: { ...l.data, loop: k } }))}><svg viewBox="0 0 600 600" aria-hidden="true">{@html loopSvg(k, 0.15, 'currentColor', 'currentColor')}</svg><span>{label}</span></button>{/each}
					</div>
				{:else if picked.kind === 'shape'}
					<div class="seg" role="group" aria-label="Shape">
						{#each SHAPES as [s, label] (s)}<button aria-pressed={picked.data.shape === s} onclick={() => patch(picked.id, (l) => ({ ...l, name: label, data: { ...l.data, shape: s } }))}>{label}</button>{/each}
					</div>
				{/if}
				{#each [...MOVES, ...(picked.kind === 'free' || picked.kind === 'grid' ? [DRAWN] : [])] as [k, label, min, max, unit] (k)}
					{@render slider(label, Number(now[k]), min, max, (v) => keyNow(picked, { [k]: v }), unit)}
				{/each}
				{#each FIELDS[picked.kind] ?? [] as f (f[0])}
					{#if f.length === 4}{@render slider(f[1], Number(now[`s.${f[0]}`]), f[2], f[3], (v) => keyNow(picked, { [`s.${f[0]}`]: v }))}
					{:else}<div class="row"><span class="caption">{f[1]}</span>{@render bead(f[1], String(now[`s.${f[0]}`]), (c) => keyNow(picked, { [`s.${f[0]}`]: c }))}</div>{/if}
				{/each}
				{#if picked.keys.length > 1}
					<span class="caption">From here on</span>
					<div class="chips" role="group" aria-label="Ease">
						{#each EASES as [e, label] (e)}
							<button class="chip" aria-pressed={easeHere === e} onclick={() => patch(picked.id, (l) => ({ ...l, keys: l.keys.map((k, i) => (k === ([...l.keys].reverse().find((x) => x.t <= t + 0.005) ?? l.keys[0]) ? { ...l.keys[i]!, ease: e } : k)) }))}>{label}</button>
						{/each}
					</div>
				{/if}
				{#if keyHere >= 0}<button class="btn small ghost" onclick={() => patch(picked.id, (l) => ({ ...l, keys: l.keys.filter((_, i) => i !== keyHere) }))}><Icon name="trash" />Delete keyframe</button>{/if}
				<span class="hint">Move the playhead, then change anything here or drag it on the stage: that makes a keyframe there. Add keyframe (below the stage) holds it still at that moment.</span>
			</section>
		{:else if m.layers.length}
			<span class="hint">Pick a layer, on the stage or in the list, to move it.</span>
		{/if}
	{/snippet}
	{#if exporting}
		<div class="pane" aria-label="Export">
			<span class="group">Save as</span>
			<button class="btn small" disabled={busy || !m.layers.length} onclick={exportVideo}><Icon name="download" />Video (WebM)</button>
			<button class="btn small" disabled={busy || !m.layers.length} onclick={exportGif}><Icon name="download" />GIF</button>
			<button class="btn small" disabled={busy || !m.layers.length} onclick={exportSvg}><Icon name="download" />Animated SVG</button>
			<button class="btn small" disabled={busy || !m.layers.length} onclick={exportLottie}><Icon name="download" />Lottie</button>
			<span class="quiet" aria-live="polite">{note}</span>
		</div>
	{/if}
	{#if stop && frameNow && view === 'draw' && picked}
		{#key `${picked.id}-${fi}`}
			{@const own = drawingIn(frameNow, {}, () => {}, (d) => setFrame(fi, { ...d, ...(frameNow.hold ? { hold: frameNow.hold } : {}) }))}
			<FreeTool values={own.values} set={own.set} single sendFrom="motion" under={onion && before ? freeSvg(before, before.photo, 'onion-', false) : ''} />
		{/key}
	{:else if stop && frameNow && view === 'camera'}
		<div class="camera">
			<!-- svelte-ignore a11y_media_has_caption (the camera's own picture, no sound) -->
			<video bind:this={video} autoplay playsinline muted></video>
			{#if onion && !isBlank(frameNow)}<svg class="onion" viewBox="0 0 {frameNow.w} {frameNow.h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">{@html freeSvg(frameNow, frameNow.photo, 'cam-', false)}</svg>{/if}
			{#if camProblem}<p class="first" role="alert">{camProblem}</p>{/if}
		</div>
		<div class="row">
			<button class="btn primary" disabled={!!camProblem} onclick={take}><Icon name="camera" />Take frame</button>
			<span class="hint">Space takes one too. The last frame shows see-through over the camera, to line up the next.</span>
		</div>
	{:else}
	<!-- svelte-ignore a11y_no_static_element_interactions (layers are picked in the list too, and moved with its sliders) -->
	<div class="stage" class:clear={!m.ground} bind:this={stage} role="application" aria-label="The stage" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
		{@html frame}
		{#if !m.layers.length}<p class="first">Add text, a shape, a photo, stop motion or something from draw.</p>{/if}
	</div>
	{/if}
	<div class="timeline">
		<div class="row">
			<button class="btn small" aria-label={playing ? 'Pause' : 'Play'} onclick={() => (playing = !playing)}><Icon name={playing ? 'pause' : 'play'} />{playing ? 'Pause' : 'Play'}</button>
			<button class="btn small" disabled={!picked || keyHere >= 0} title={picked ? `A keyframe for ${picked.name} at ${secs(t)}` : 'Pick a layer first'} onclick={addKey}><span class="diamond" aria-hidden="true"></span>Add keyframe</button>
			<span class="value time" aria-label="Playhead">{secs(t)} / {secs(m.length)}</span>
			<input class="slider scrub" type="range" min="0" max={m.length} step="0.01" aria-label="Time" bind:value={t} oninput={() => (playing = false)} />
		</div>
		{#each [...m.layers].reverse() as l (l.id)}
			<div class="track-row">
				<button class="tname" aria-pressed={sel === l.id} onclick={() => (sel = l.id)}>{l.name}</button>
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the Time slider does the same) -->
				<div class="keys" onclick={(e) => e.target === e.currentTarget && ((t = Math.round(((e.offsetX / e.currentTarget.clientWidth) * m.length) * 100) / 100), (sel = l.id), (playing = false))} ondblclick={(e) => e.target === e.currentTarget && addKey()} title="A click goes there; a double click adds a keyframe">
					{#each l.keys as k, i (i)}<button class="key" class:here={Math.abs(k.t - t) < 0.005} style:left="{(k.t / m.length) * 100}%" aria-label="{l.name} keyframe at {secs(k.t)}" title={secs(k.t)} onclick={() => ((t = k.t), (sel = l.id), (playing = false))}></button>{/each}
					<span class="head" style:left="{(t / m.length) * 100}%"></span>
				</div>
			</div>
		{/each}
	</div>
</Studio>
{/if}

<style>
	/* The settings column's parts, as draw's: a small caption over each. */
	.part {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.row.spread {
		justify-content: space-between;
	}

	.part :global(svg.i),
	.pane :global(svg.i),
	.timeline :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.row.wrap {
		flex-wrap: wrap;
		gap: 6px;
	}

	.part .seg {
		align-self: flex-start;
	}

	/* A slider as draw's: its caption and value over it, the slider as wide as the column. */
	.pair {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.pair .caption {
		display: flex;
		justify-content: space-between;
	}

	.pair .slider {
		accent-color: var(--accent);
	}

	.value {
		font-variant-numeric: tabular-nums;
	}

	.hint {
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.chip {
		all: unset;
		padding: 5px 12px;
		border-radius: 999px;
		background: var(--well);
		color: var(--page-muted);
		cursor: pointer;
	}

	.chip[aria-pressed='true'] {
		background: var(--text);
		color: var(--base);
		font-weight: 700;
	}

	.chip:focus-visible,
	.layer:focus-visible,
	.tname:focus-visible,
	.key:focus-visible {
		outline: 2px solid var(--focus);
	}

	.bead {
		position: relative;
		display: block;
		flex: none;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		box-shadow: var(--bead);
		cursor: pointer;
	}

	.bead input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}

	.layers {
		display: flex;
		flex-direction: column;
		gap: 2px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.flip :global(svg.i) {
		transform: rotate(180deg);
	}

	.layers li {
		display: flex;
		align-items: center;
		gap: 2px;
	}

	.layer,
	.tname {
		all: unset;
		flex: 1;
		min-width: 0;
		padding: 5px 8px;
		border-radius: var(--radius-sm);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		cursor: pointer;
	}

	.layer[aria-pressed='true'],
	.tname[aria-pressed='true'] {
		background: var(--well);
		font-weight: 700;
	}

	.pane {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 10px 12px;
		border-radius: var(--radius);
		background: var(--section);
	}

	.stage {
		position: relative;
		flex: 1;
		min-height: 0;
		display: grid;
		place-items: center;
		padding: 16px;
		border-radius: var(--radius);
		background: var(--well);
		overflow: hidden;
		touch-action: none;
	}

	.stage :global(svg) {
		width: 100%;
		height: 100%;
		max-height: 100%;
		box-shadow: var(--float);
	}

	.stage.clear :global(svg) {
		box-shadow: none;
		outline: 1px dashed var(--page-muted);
	}

	.stage :global([data-layer]) {
		cursor: grab;
	}

	.first {
		position: absolute;
		color: var(--page-muted);
	}

	.frames {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 6px;
		max-height: 200px;
		margin: 0;
		padding: 0;
		overflow-y: auto;
		list-style: none;
	}

	.thumb {
		all: unset;
		display: block;
		width: 100%;
		aspect-ratio: 16 / 10;
		border-radius: var(--radius-sm);
		background: var(--well);
		overflow: hidden;
		cursor: pointer;
	}

	.thumb svg {
		display: block;
		width: 100%;
		height: 100%;
	}

	.thumb[aria-pressed='true'] {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}

	.thumb:focus-visible {
		outline: 2px solid var(--focus);
	}

	.later :global(svg.i) {
		transform: rotate(180deg);
	}

	.camera {
		position: relative;
		flex: 1;
		min-height: 0;
		display: grid;
		place-items: center;
		border-radius: var(--radius);
		background: var(--well);
		overflow: hidden;
	}

	.camera video,
	.camera .onion {
		grid-area: 1 / 1;
		width: 100%;
		height: 100%;
		object-fit: contain;
	}

	.camera .onion {
		opacity: 0.4;
		pointer-events: none;
	}

	.timeline {
		flex: none;
		display: flex;
		flex-direction: column;
		gap: 4px;
		max-height: 32%;
		overflow-y: auto;
		padding: 10px 12px;
		border-radius: var(--radius);
		background: var(--section);
	}

	.time {
		flex: none;
		white-space: nowrap;
	}

	.scrub {
		flex: 1;
		accent-color: var(--accent);
	}

	.track-row {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.tname {
		flex: none;
		width: 8.5em;
		font-size: calc(12px * var(--text-scale, 1));
	}

	.keys {
		position: relative;
		flex: 1;
		height: 22px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}

	.key {
		all: unset;
		position: absolute;
		top: 50%;
		width: 10px;
		height: 10px;
		background: var(--page-muted);
		transform: translate(-50%, -50%) rotate(45deg);
		cursor: pointer;
	}

	.diamond {
		display: inline-block;
		width: 8px;
		height: 8px;
		margin: 0 4px;
		background: currentColor;
		transform: rotate(45deg);
	}

	.key.here {
		background: var(--accent);
	}

	.head {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 2px;
		background: var(--accent);
		pointer-events: none;
	}

	/* Loops (owner, 2026-11-25): each one a small still picture with its name, four to a row. */
	.loops {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 6px;
	}

	.loops button {
		all: unset;
		display: grid;
		justify-items: center;
		gap: 2px;
		padding: 6px 2px;
		border-radius: var(--radius-sm);
		background: var(--well);
		cursor: pointer;
		font-size: calc(10px * var(--text-scale, 1));
		text-align: center;
	}

	.loops svg {
		width: 100%;
		aspect-ratio: 1;
	}

	.loops button[aria-pressed='true'] {
		background: var(--text);
		color: var(--base);
		font-weight: 700;
	}

	.loops button:focus-visible {
		outline: 2px solid var(--focus);
	}
</style>
