<script lang="ts">
	// print's Poster tab (owner, 2026-10-30; rules in poster.ts): a page in a size (A4, A3, Square, Story, 16:9) and a
	// background colour; Text, Rectangle, Circle, Line and Picture added in its middle, moved by dragging and resized by
	// the corner handle, on a grid (Snap); the one selected set below (text, font, size, bold, alignment, colour; a
	// picture's print effect), To front, To back, Delete. Undo. Saved as PNG (300 dpi for A4 and A3) or PDF. The page is
	// drawn in the page's own fonts; the file is drawn on a canvas, so the fonts are the same. Kept in the module's
	// values (`poster`); pictures in gro's picture store.
	import { download } from '#lib/download.js';
	import { untrack } from 'svelte';
	import Icon from '#lib/Icon.svelte';
	import { getApp } from '#lib/app.js';
	import { keepPicture } from '#lib/pictures.js';
	import Inks from '#lib/modules/Inks.svelte';
	import { contrast, FONTS, DEFAULT_LOOK, paletteOf } from '#lib/theme.js';
	import { cellsFor, duotone, layers, paint, readPhoto, readRaster, type Pixels, type Raster } from '#lib/modules/raster.js';
	import { EFFECTS, local, matrixOf, placed, shapesBelow, moved, newPicture, newShape, newText, PAGE_W, pageH, pdfOf, pixelsAcross, points, posterSvg, readPoster, reorder, resized, SIZES, turns, wrap, type Effect, type Item, type Poster, type ShapeItem, type TextItem } from '#lib/modules/poster.js';
	import Studio from '#lib/modules/Studio.svelte';
	import SendTo from '#lib/modules/SendTo.svelte';
	import { canvasPng } from '#lib/modules/topng.js';

	let { values, set }: { values: Record<string, unknown>; set: (key: string, value: string) => void } = $props();
	const app = getApp();
	const palette = paletteOf(app?.look() ?? DEFAULT_LOOK);
	const byLight = [...palette].sort((a, b) => contrast(a, '#000000') - contrast(b, '#000000'));
	const [dark, light] = [byLight[0]!, byLight[4]!];

	let p = $state(readPoster(untrack(() => values.poster), { size: 'a4', background: light, items: [] }));
	const h = $derived(pageH(p.size, p.landscape));
	let sel = $state<string | null>(null);
	const selected = $derived(p.items.find((x) => x.id === sel) ?? null);
	let snapOn = $state(true);
	/** A text's colours: which one the colours set, the text's own or the one over shapes. */
	let paintOver = $state(false);

	// Undo: earlier pages, in this window only.
	let undos: Poster[] = [];
	const keep = () => set('poster', JSON.stringify(p));
	function change(next: Poster, step = true) {
		if (step) undos = [...undos.slice(-80), $state.snapshot(p) as Poster];
		p = next;
		keep();
	}
	const undo = () => {
		const prev = undos.pop();
		if (prev) (p = prev), keep();
	};
	const withItem = (it: Item, step = true) => change({ ...p, items: p.items.map((x) => (x.id === it.id ? it : x)) }, step);
	const add = (it: Item) => (change({ ...p, items: [...p.items, it] }), (sel = it.id));
	const patch = (fields: Partial<Item>) => selected && withItem({ ...selected, ...fields } as Item);
	const remove = () => sel && (change({ ...p, items: p.items.filter((x) => x.id !== sel) }), (sel = null));

	let input = $state<HTMLInputElement>();
	async function addPicture(file: File | undefined) {
		if (!file?.type.startsWith('image/')) return;
		const bmp = await createImageBitmap(file).catch(() => null);
		if (!bmp) return;
		add(newPicture(await keepPicture(file), h, bmp.width / bmp.height));
	}

	// Dragging: an item moves, or its corner handle resizes it; in page units, snapped to the grid. Always worked out
	// from where the drag began (the item as it was, the pointer's first spot), so it keeps up with the pointer exactly.
	let svg = $state<SVGSVGElement>();
	let drag: { mode: 'move' | 'size'; x: number; y: number; from: Item; changed: boolean } | null = null;
	const at = (e: PointerEvent) => {
		const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg!.getScreenCTM()!.inverse());
		return [q.x, q.y] as const;
	};
	function down(e: PointerEvent) {
		if (e.button !== 0) return;
		const el = e.target as Element;
		const [x, y] = at(e);
		if (el.closest('.handle') && selected) drag = { mode: 'size', x, y, from: $state.snapshot(selected) as Item, changed: false };
		else {
			const hit = el.closest('[data-id]')?.getAttribute('data-id');
			sel = hit ?? null;
			const it = p.items.find((x) => x.id === hit);
			if (!it) return;
			drag = { mode: 'move', x, y, from: $state.snapshot(it) as Item, changed: false };
		}
		svg!.setPointerCapture(e.pointerId);
	}
	function move(e: PointerEvent) {
		if (!drag || !selected) return;
		const [x, y] = at(e);
		const [dx, dy] = [x - drag.x, y - drag.y];
		const next = drag.mode === 'move' ? moved(drag.from, dx, dy, h, snapOn) : resized(drag.from, ...local(drag.from, dx, dy), snapOn);
		if (next.x === selected.x && next.y === selected.y && next.w === selected.w && next.h === selected.h) return;
		withItem(next, !drag.changed); // one Undo step for the whole drag
		drag.changed = true;
	}
	function onkey(e: KeyboardEvent) {
		if ((e.target as Element).closest?.('input, textarea, select')) return;
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') return void (e.preventDefault(), undo());
		if ((e.key === 'Delete' || e.key === 'Backspace') && sel) return void (e.preventDefault(), remove());
	}
	$effect(() => {
		window.addEventListener('keydown', onkey, true);
		return () => window.removeEventListener('keydown', onkey, true);
	});

	// Pictures with a print effect: worked out from the picture, drawn into its box.
	const effectSettings = (effect: Exclude<Effect, 'none'>): Raster =>
		readRaster(undefined, { effect, count: 70, angle: 45, shape: 'dot', method: 'floyd', contrast: 0, brightness: 0, inks: [dark, palette[2]!, palette[3]!], layers: 2, paper: light, misprint: 2 });
	const photos = new Map<string, Promise<Pixels | null>>();
	const pixelsOf = (src: string) => {
		if (!photos.has(src)) photos.set(src, fetch(src).then((r) => r.blob()).then((b) => readPhoto(b, 900)).catch(() => null));
		return photos.get(src)!;
	};
	let insides = $state(new Map<string, string>());
	$effect(() => {
		const pics = p.items.filter((x) => x.kind === 'picture' && x.effect !== 'none') as Extract<Item, { kind: 'picture' }>[];
		let live = true;
		Promise.all(
			pics.map(async (it) => {
				const px = await pixelsOf(it.src);
				if (!px) return [it.id, ''] as const;
				const s = effectSettings(it.effect as Exclude<Effect, 'none'>);
				const c = cellsFor(px, s, 600);
				if (s.effect === 'duotone') {
					const can = Object.assign(document.createElement('canvas'), { width: c.cols, height: c.rows });
					can.getContext('2d')!.putImageData(new ImageData(duotone(c, s) as Uint8ClampedArray<ArrayBuffer>, c.cols, c.rows), 0, 0);
					return [it.id, `<image href="${can.toDataURL()}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice"/>`] as const;
				}
				const paths = layers(c, s).map((l) => `<path d="${l.d}" fill="${l.colour}"${s.effect === 'riso' ? ' style="mix-blend-mode:multiply"' : ''}/>`).join('');
				return [it.id, `<svg viewBox="0 0 ${c.cols} ${c.rows}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice"><rect width="${c.cols}" height="${c.rows}" fill="${s.paper}"/><g style="isolation:isolate">${paths}</g></svg>`] as const;
			})
		).then((done) => live && (insides = new Map(done.filter(([, v]) => v))));
		return () => void (live = false);
	});
	// Lines measured in their own font, so the page, the file and the wrapping agree.
	const ruler = document.createElement('canvas').getContext('2d')!;
	const measureIn = (family: string) => (line: string, size: number, bold: boolean) => ((ruler.font = `${bold ? 700 : 400} ${size}px ${family}`), ruler.measureText(line).width);
	let fontsReady = $state(0);
	$effect(() => void document.fonts.ready.then(() => fontsReady++));
	const page = $derived((void fontsReady, posterSvg(p, FONTS, insides, measureIn)));

	// ---- Saving: the page drawn on a canvas (the page's fonts, the pictures as they are) ----
	let exporting = $state(false);
	let note = $state('');
	const loadImage = (src: string) =>
		new Promise<HTMLImageElement | null>((ok) => {
			const img = new Image();
			img.onload = () => ok(img);
			img.onerror = () => ok(null);
			img.src = src;
		});
	/** A picture drawn to fill its box, cut to it, from its middle. */
	function cover(g: CanvasRenderingContext2D, src: CanvasImageSource, sw: number, sh: number, x: number, y: number, w: number, hh: number) {
		const k = Math.max(w / sw, hh / sh);
		const [cw, ch] = [w / k, hh / k];
		g.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, x, y, w, hh);
	}
	async function render(widthPx: number): Promise<HTMLCanvasElement> {
		const k = widthPx / PAGE_W;
		const c = Object.assign(document.createElement('canvas'), { width: widthPx, height: Math.round(h * k) });
		const g = c.getContext('2d')!;
		g.scale(k, k);
		g.fillStyle = p.background;
		g.fillRect(0, 0, PAGE_W, h);
		/** A shape's outline, in its own place (not turned), for filling or for cutting a text to it. */
		const shapePath = (it: ShapeItem) => {
			const path = new Path2D();
			if (it.shape === 'circle') path.ellipse(it.x + it.w / 2, it.y + it.h / 2, it.w / 2, it.h / 2, 0, 0, Math.PI * 2);
			else if (it.shape === 'line') path.rect(it.x, it.y + it.h / 2 - Math.max(2, it.h / 2) / 2, it.w, Math.max(2, it.h / 2));
			else path.rect(it.x, it.y, it.w, it.h);
			return path;
		};
		const drawText = async (it: TextItem, colour: string) => {
			const family = FONTS[it.font] ?? it.font;
			const font = `${it.bold ? 700 : 400} ${it.size}px ${family}`;
			await document.fonts.load(font).catch(() => {});
			Object.assign(g, { font, fillStyle: colour, textAlign: it.align, textBaseline: 'alphabetic' });
			const x = it.align === 'left' ? it.x : it.align === 'right' ? it.x + it.w : it.x + it.w / 2;
			wrap(it.text, it.size, it.w, it.bold, measureIn(family)).forEach((line, i) => g.fillText(line, x, it.y + it.size * 0.9 + i * it.size * 1.15));
		};
		for (const it of p.items) {
			g.save();
			if (it.kind === 'text' && it.over && shapesBelow(p.items, it).length) {
				// The text, then again in its other colour, cut to the shapes below it (each in its own place).
				g.save();
				g.transform(...matrixOf(it));
				await drawText(it, it.colour);
				g.restore();
				const clip = new Path2D();
				for (const s of shapesBelow(p.items, it)) clip.addPath(shapePath(s), new DOMMatrix(matrixOf(s)));
				g.clip(clip);
				g.transform(...matrixOf(it));
				await drawText(it, it.over);
				g.restore();
				continue;
			}
			g.transform(...matrixOf(it));
			if (it.kind === 'shape') {
				g.fillStyle = it.colour;
				g.fill(shapePath(it));
			} else if (it.kind === 'text') await drawText(it, it.colour);
			else {
				g.beginPath();
				g.rect(it.x, it.y, it.w, it.h);
				g.clip();
				if (it.effect === 'none') {
					const img = await loadImage(it.src);
					if (img) cover(g, img, img.naturalWidth, img.naturalHeight, it.x, it.y, it.w, it.h);
				} else {
					const px = await pixelsOf(it.src);
					if (px) {
						const s = effectSettings(it.effect);
						const cells = cellsFor(px, s, 1600);
						const off = Object.assign(document.createElement('canvas'), { width: Math.round((it.w * k * cells.cols) / Math.min(cells.cols, cells.rows)), height: Math.round((it.w * k * cells.rows) / Math.min(cells.cols, cells.rows)) });
						paint(off, cells, s);
						cover(g, off, off.width, off.height, it.x, it.y, it.w, it.h);
					}
				}
			}
			g.restore();
		}
		return c;
	}
	const pxWide = $derived(pixelsAcross(p.size, p.landscape));
	async function exportPng() {
		note = 'Making it…';
		const c = await render(pxWide);
		c.toBlob((b) => b && (download(b, `poster-${p.size}${p.landscape && turns(p.size) ? '-landscape' : ''}.png`), (note = '')), 'image/png');
	}
	async function exportPdf() {
		note = 'Making it…';
		const c = await render(pxWide);
		const jpeg = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
		if (!jpeg) return void (note = 'It could not be made.');
		const [w, hh] = points(p.size, p.landscape);
		download(new Blob([pdfOf(new Uint8Array(await jpeg.arrayBuffer()), c.width, c.height, w, hh) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), `poster-${p.size}${p.landscape && turns(p.size) ? '-landscape' : ''}.pdf`);
		note = '';
	}
	const fontNames = Object.keys(FONTS);
	const firstFont = fontNames.includes('Inter') ? 'Inter' : fontNames[0]!;
</script>

<Studio>
	{#snippet top()}
		<button class="btn" onclick={undo} title="Undo (Ctrl+Z)"><Icon name="undo" />Undo</button>
		<SendTo from="sketch" parcel={() => ({ kind: 'picture', name: 'Poster' })} png={async () => canvasPng(await render(1600))} />
		<button class="btn opens" aria-expanded={exporting} onclick={() => (exporting = !exporting)}>Export<Icon name="down" /></button>
	{/snippet}
	{#snippet side()}
		<div class="bar">
			<label class="pair"><span class="caption">Size</span>
				<select class="input fit" aria-label="Size" value={p.size} onchange={(e) => change({ ...p, size: e.currentTarget.value as Poster['size'] })}>
					{#each SIZES as [k, label] (k)}<option value={k}>{label}</option>{/each}
				</select>
			</label>
			{#if turns(p.size)}
				<div class="seg" role="group" aria-label="Orientation">
					<button aria-pressed={!p.landscape} onclick={() => change({ ...p, landscape: false })}>Portrait</button>
					<button aria-pressed={!!p.landscape} onclick={() => change({ ...p, landscape: true })}>Landscape</button>
				</div>
			{/if}
			<span class="caption">Add</span>
			<div class="adds" role="group" aria-label="Add">
				<button class="btn small" onclick={() => add(newText(h, dark, firstFont))}><Icon name="type" />Text</button>
				<button class="btn small" onclick={() => add(newShape('rect', h, palette[2]!))}>Rectangle</button>
				<button class="btn small" onclick={() => add(newShape('circle', h, palette[3]!))}>Circle</button>
				<button class="btn small" onclick={() => add(newShape('line', h, dark))}>Line</button>
				<button class="btn small" onclick={() => input?.click()}><Icon name="image" />Picture</button>
			</div>
			<label class="switch"><input type="checkbox" bind:checked={snapOn} /><span class="track"></span>Snap</label>
		</div>
		<input type="file" accept="image/*" hidden aria-label="Picture" bind:this={input} onchange={(e) => (addPicture(e.currentTarget.files?.[0]), (e.currentTarget.value = ''))} />
		<!-- The one selected's settings, or the page's. -->
		<div class="props" aria-label={selected ? 'The one selected' : 'The page'}>
			{#if selected}
				{#if selected.kind === 'text'}
					<textarea class="input words" aria-label="Words" rows="1" value={selected.text} oninput={(e) => patch({ text: e.currentTarget.value })}></textarea>
					<select class="input fit" aria-label="Font" value={selected.font} onchange={(e) => patch({ font: e.currentTarget.value })}>
						{#each fontNames as f (f)}<option value={f}>{f}</option>{/each}
					</select>
					<label class="pair"><span class="caption">Size <span class="value">{selected.size}</span></span><input class="slider" type="range" min="12" max="300" aria-label="Text size" value={selected.size} onchange={(e) => patch({ size: Number(e.currentTarget.value) })} /></label>
					<label class="switch"><input type="checkbox" checked={selected.bold} onchange={(e) => patch({ bold: e.currentTarget.checked })} /><span class="track"></span>Bold</label>
					<div class="seg" role="group" aria-label="Align">
						{#each [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']] as const as [a, label] (a)}<button aria-pressed={selected.align === a} onclick={() => patch({ align: a })}>{label}</button>{/each}
					</div>
				{:else if selected.kind === 'picture'}
					<label class="pair"><span class="caption">Print effect</span>
						<select class="input fit" aria-label="Print effect" value={selected.effect} onchange={(e) => patch({ effect: e.currentTarget.value as Effect })}>
							{#each EFFECTS as [k, label] (k)}<option value={k}>{label}</option>{/each}
						</select>
					</label>
				{/if}
				{#if selected.kind === 'text'}
					<label class="switch" title="Where the text lies over a shape below it, another colour"><input type="checkbox" checked={!!selected.over} onchange={(e) => (patch({ over: e.currentTarget.checked ? light : undefined }), (paintOver = e.currentTarget.checked))} /><span class="track"></span>Over shapes</label>
					{#if selected.over}
						<div class="seg" role="group" aria-label="Colour of">
							<button aria-pressed={!paintOver} onclick={() => (paintOver = false)}>Text</button>
							<button aria-pressed={paintOver} onclick={() => (paintOver = true)}>Over shapes</button>
						</div>
					{/if}
				{/if}
				{#if selected.kind === 'text' && selected.over && paintOver}<Inks value={selected.over} onpick={(c) => patch({ over: c })} {values} {set} />
				{:else if selected.kind !== 'picture'}<Inks value={selected.colour} onpick={(c) => patch({ colour: c })} {values} {set} />{/if}
				<div class="turns" role="group" aria-label="Turn and flip">
					<button class="btn small" aria-label="Turn left" title="Turn left 15°" onclick={() => patch({ turn: ((selected.turn ?? 0) + 345) % 360 })}><Icon name="undo" /></button>
					<input class="input deg" type="number" min="0" max="359" aria-label="Turn" title="Degrees" value={selected.turn ?? 0} onchange={(e) => patch({ turn: ((Number(e.currentTarget.value) % 360) + 360) % 360 })} />
					<button class="btn small" aria-label="Turn right" title="Turn right 15°" onclick={() => patch({ turn: ((selected.turn ?? 0) + 15) % 360 })}><Icon name="reload" /></button>
					<button class="btn small" aria-pressed={!!selected.flipX} title="Flip side to side" onclick={() => patch({ flipX: !selected.flipX })}>Flip ↔</button>
					<button class="btn small" aria-pressed={!!selected.flipY} title="Flip upside down" onclick={() => patch({ flipY: !selected.flipY })}>Flip ↕</button>
				</div>
				<span class="gap"></span>
				<button class="btn small" onclick={() => change({ ...p, items: reorder(p.items, sel!, 'front') })}>To front</button>
				<button class="btn small" onclick={() => change({ ...p, items: reorder(p.items, sel!, 'back') })}>To back</button>
				<button class="btn small ghost" onclick={remove}><Icon name="trash" />Delete</button>
			{:else}
				<span class="caption">Background</span>
				<Inks value={p.background} onpick={(c) => change({ ...p, background: c })} {values} {set} />
				<span class="gap quiet">Drag to move, the corner to resize. Delete takes the one selected out.</span>
			{/if}
		</div>
	{/snippet}
	{#if exporting}
		<div class="pane" aria-label="Export">
			<span class="group">Download as</span>
			<button class="btn small" onclick={exportPng}><Icon name="download" />PNG ({pxWide} px)</button>
			<button class="btn small" onclick={exportPdf}><Icon name="download" />PDF</button>
			<span class="quiet" aria-live="polite">{note}</span>
		</div>
	{/if}
	<div class="room">
		<svg bind:this={svg} viewBox="-20 -20 {PAGE_W + 40} {h + 40}" role="application" aria-label="The poster, {SIZES.find(([k]) => k === p.size)?.[1]}" onpointerdown={down} onpointermove={move} onpointerup={() => (drag = null)} onpointercancel={() => (drag = null)}>
			<g class="page">{@html page}</g>
			{#each p.items as it (it.id)}<rect class="hit" data-id={it.id} x={it.x} y={it.y} width={it.w} height={it.h} transform="matrix({matrixOf(it).join(' ')})" />{/each}
			{#if selected}
				{@const corner = placed(selected, selected.x + selected.w, selected.y + selected.h)}
				<rect class="picked" x={selected.x} y={selected.y} width={selected.w} height={selected.h} transform="matrix({matrixOf(selected).join(' ')})" />
				<circle class="handle" cx={corner[0]} cy={corner[1]} r="14" />
			{/if}
		</svg>
	</div>
</Studio>

<style>
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
	}

	.bar :global(svg.i),
	.pane :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	.props {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		padding: 12px;
		border-radius: var(--radius);
		background: var(--section);
	}

	.props > .gap {
		flex-basis: 100%;
	}

	.adds {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.gap {
		flex: 1;
	}

	.pair {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.fit {
		width: auto;
	}

	.turns {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.deg {
		width: 4.2em;
		text-align: center;
	}

	.turns .btn[aria-pressed='true'] {
		background: var(--text);
		color: var(--base);
	}

	.words {
		width: 100%;
		height: 36px;
		resize: none;
	}

	.slider {
		width: 100px;
		accent-color: var(--accent);
	}

	.value {
		font-variant-numeric: tabular-nums;
	}

	.quiet {
		margin: 0;
		color: var(--page-muted);
		font-size: calc(12px * var(--text-scale, 1));
	}

	.opens {
		gap: 6px;
	}

	.opens[aria-expanded='true'] {
		background: var(--section);
	}

	.opens[aria-expanded='true'] :global(svg.i) {
		transform: rotate(180deg);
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

	/* The page, as big as the window allows, on the window's shade. */
	.room {
		flex: 1;
		min-height: 260px;
		display: grid;
		place-items: center;
		border-radius: var(--radius);
		background: var(--section);
		overflow: hidden;
	}

	.room svg {
		width: 100%;
		height: 100%;
		touch-action: none;
	}

	.page {
		pointer-events: none;
	}

	.hit {
		fill: transparent;
		cursor: move;
	}

	.picked {
		fill: none;
		stroke: var(--accent);
		stroke-width: 3;
		pointer-events: none;
	}

	.handle {
		fill: var(--accent);
		cursor: nwse-resize;
	}
</style>
