<script lang="ts">
	// raster's window (owner, 2026-10-28; rules in raster.ts): a photo (Photo, or dropped on the paper) made to look
	// printed. The effect, then its own settings (Size, Angle and Shape for the screens, Method for Dither, how many
	// inks and Misprint for Riso), then Contrast, Brightness, the inks and the paper (the palette's to start).
	// Each ink's picker offers the real riso inks too (owner, 2026-10-28). Downloaded as PNG (2400 px across; Duotone at the photo's own size) or SVG (not Duotone: it has no shapes).
	// The photo is kept in gro's picture store, the settings in the module's values.
	import { download } from '#lib/download.js';
	import { picker } from '#lib/ColourPicker.svelte';
	import Icon from '#lib/Icon.svelte';
	import { getApp } from '#lib/app.js';
	import { keepPicture } from '#lib/pictures.js';
	import { contrast, DEFAULT_LOOK, paletteOf } from '#lib/theme.js';
	import { cellsFor, EFFECTS, RISO_INKS, METHODS, paint, readPhoto, readRaster, SHAPES, toSvg, type Pixels, type Raster } from '#lib/modules/raster.js';
	import Studio from '#lib/modules/Studio.svelte';
	import SendTo from '#lib/modules/SendTo.svelte';
	import { canvasPng } from '#lib/modules/topng.js';
	import { ASPECTS, bytes, framePixels } from '#lib/modules/photo.js';

	let { values, set }: { values: Record<string, unknown>; set: (key: string, value: string) => void } = $props();
	const app = getApp();

	/** The palette's darkest as the first ink, its lightest as the paper, Primary and Secondary as Riso's others. */
	function start(): Raster {
		const p = paletteOf(app?.look() ?? DEFAULT_LOOK);
		const byLight = [...p].sort((a, b) => contrast(a, '#000000') - contrast(b, '#000000'));
		return { effect: 'halftone', count: 70, angle: 45, shape: 'dot', method: 'floyd', contrast: 0, brightness: 0, inks: [byLight[0]!, p[2]!, p[3]!], layers: 2, paper: byLight[4]!, misprint: 2 };
	}
	// Read once: the tool is made fresh each time the window opens.
	const stored = (key: string) => values[key];
	let s = $state(readRaster(stored('raster'), start()));
	let photo = $state(String(stored('photo') ?? ''));
	const keep = () => set('raster', JSON.stringify(s));
	const RISO = { name: 'Riso inks', list: RISO_INKS };

	let pixels = $state.raw<Pixels | null>(null);
	let problem = $state('');
	$effect(() => {
		if (!photo) return;
		fetch(photo)
			.then((r) => r.blob())
			.then((b) => readPhoto(b))
			.then((px) => ((pixels = px), (problem = px ? '' : 'That photo could not be read.')))
			.catch(() => (problem = 'The photo could not be loaded.'));
	});
	async function take(file: File | undefined) {
		if (!file?.type.startsWith('image/')) return;
		const px = await readPhoto(file);
		if (!px) return void (problem = 'That file could not be read as a picture.');
		[pixels, problem] = [px, ''];
		photo = await keepPicture(file);
		set('photo', photo);
	}
	let input = $state<HTMLInputElement>();
	let dragging = $state(false);

	// The photo cropped to a shape and turned first (owner, 2026-11-16: Photo's tools, now where the photo is used).
	let aspect = $state(Number(stored('photoAspect')) || 0);
	let turns = $state(Number(stored('photoTurns')) || 0);
	const framed = $derived(pixels ? (aspect || turns % 4 ? framePixels(pixels, aspect, turns) : pixels) : null);
	const cells = $derived(framed ? cellsFor(framed, s) : null);

	// The preview: as big as the paper allows, the photo's shape, drawn sharp on any screen.
	let room = $state({ w: 0, h: 0 });
	let canvas = $state<HTMLCanvasElement>();
	const fit = $derived.by(() => {
		if (!cells || !room.w || !room.h) return null;
		const k = Math.min((room.w - 24) / cells.cols, (room.h - 24) / cells.rows); // a margin of paper round the print
		return { w: Math.floor(cells.cols * k), h: Math.floor(cells.rows * k) };
	});
	$effect(() => {
		if (!canvas || !cells || !fit) return;
		const dpr = devicePixelRatio || 1;
		[canvas.width, canvas.height] = [Math.round(fit.w * dpr), Math.round(fit.h * dpr)];
		paint(canvas, cells, s);
	});

	const change = (patch: Partial<Raster>) => ((s = { ...s, ...patch }), keep());
	const ink = (i: number, colour: string) => change({ inks: s.inks.map((c, k) => (k === i ? colour : c)) });
	const screens = $derived(s.effect === 'halftone' || s.effect === 'riso');
	const inkCount = $derived(s.effect === 'riso' ? s.layers : 1);

	let exporting = $state(false);
	/** The print as a PNG, 1600 px across, for Send to…. */
	function printPng() {
		if (!cells) return Promise.resolve(null);
		const c = Object.assign(document.createElement('canvas'), { width: 1600, height: Math.round((1600 * cells.rows) / cells.cols) });
		paint(c, cells, s);
		return canvasPng(c);
	}
	function exportPng() {
		if (!cells) return;
		const w = s.effect === 'duotone' ? cells.cols : 2400;
		const c = Object.assign(document.createElement('canvas'), { width: w, height: Math.round((w * cells.rows) / cells.cols) });
		paint(c, cells, s);
		c.toBlob((b) => b && download(b, `print-${s.effect}.png`), 'image/png');
	}
	// A smaller file (owner, 2026-11-16, from Photo): the print as WebP, its size shown once made.
	let webpSize = $state('');
	function exportWebp() {
		if (!cells) return;
		const c = Object.assign(document.createElement('canvas'), { width: 1600, height: Math.round((1600 * cells.rows) / cells.cols) });
		paint(c, cells, s);
		c.toBlob((b) => b && ((webpSize = bytes(b.size)), download(b, `print-${s.effect}.webp`)), 'image/webp', 0.85);
	}
	const exportSvg = () => cells && download(new Blob([toSvg(cells, s, 2400)], { type: 'image/svg+xml' }), `print-${s.effect}.svg`);
</script>

<Studio>
	{#snippet top()}
		{#if cells}<SendTo from="sketch" parcel={() => ({ kind: 'picture', name: 'Print' })} png={printPng} />{/if}
		<button class="btn opens" aria-expanded={exporting} disabled={!cells} onclick={() => (exporting = !exporting)}>Export<Icon name="down" /></button>
	{/snippet}
	{#snippet side()}
		<div class="bar" role="toolbar" aria-label="print">
			<button class="btn" onclick={() => input?.click()}><Icon name="image" />Photo</button>
			<div class="seg" role="group" aria-label="Effect">
				{#each EFFECTS as [e, label] (e)}<button aria-pressed={s.effect === e} onclick={() => change({ effect: e })}>{label}</button>{/each}
			</div>
		</div>
		{#if pixels}
			<section class="card framing">
				<h3>Photo</h3>
				<label class="line"><span class="caption">Crop</span>
					<select class="input" aria-label="Crop" value={aspect} onchange={(e) => ((aspect = Number(e.currentTarget.value)), set('photoAspect', String(aspect)))}>
						{#each ASPECTS as [label, r] (label)}<option value={r}>{label}</option>{/each}
					</select>
				</label>
				<div class="line"><span class="caption">Turn</span>
					<button class="btn small" onclick={() => ((turns = (turns + 3) % 4), set('photoTurns', String(turns)))}>↺ Left</button>
					<button class="btn small" onclick={() => ((turns = (turns + 1) % 4), set('photoTurns', String(turns)))}>↻ Right</button>
				</div>
			</section>
		{/if}
		<input type="file" accept="image/*" hidden aria-label="Photo" bind:this={input} onchange={(e) => (take(e.currentTarget.files?.[0]), (e.currentTarget.value = ''))} />

		<div class="bar">
			{#if s.effect !== 'duotone'}
				<label class="slide" title={s.effect === 'dither' ? 'How many pixels across' : 'How many dots across'}><span class="caption">Size <span class="value">{s.count}</span></span><input class="slider" type="range" min="20" max={s.effect === 'dither' ? 400 : 200} aria-label="Size" value={s.count} oninput={(e) => change({ count: Number(e.currentTarget.value) })} /></label>
			{/if}
			{#if screens}
				<label class="slide"><span class="caption">Angle <span class="value">{s.angle}°</span></span><input class="slider" type="range" min="0" max="90" aria-label="Angle" value={s.angle} oninput={(e) => change({ angle: Number(e.currentTarget.value) })} /></label>
				<div class="seg" role="group" aria-label="Shape">
					{#each SHAPES as [k, label] (k)}<button aria-pressed={s.shape === k} onclick={() => change({ shape: k })}>{label}</button>{/each}
				</div>
			{/if}
			{#if s.effect === 'dither'}
				<div class="seg" role="group" aria-label="Method">
					{#each METHODS as [k, label] (k)}<button aria-pressed={s.method === k} onclick={() => change({ method: k })}>{label}</button>{/each}
				</div>
			{/if}
			{#if s.effect === 'riso'}
				<div class="seg" role="group" aria-label="Inks">
					{#each [2, 3] as n (n)}<button aria-pressed={s.layers === n} onclick={() => change({ layers: n })}>{n} inks</button>{/each}
				</div>
				<label class="slide" title="The inks a little off, as on a real riso print"><span class="caption">Misprint <span class="value">{s.misprint}</span></span><input class="slider" type="range" min="0" max="10" aria-label="Misprint" value={s.misprint} oninput={(e) => change({ misprint: Number(e.currentTarget.value) })} /></label>
			{/if}
		</div>

		<div class="bar">
			<label class="slide"><span class="caption">Contrast <span class="value">{s.contrast}</span></span><input class="slider" type="range" min="-100" max="100" aria-label="Contrast" value={s.contrast} oninput={(e) => change({ contrast: Number(e.currentTarget.value) })} /></label>
			<label class="slide"><span class="caption">Brightness <span class="value">{s.brightness}</span></span><input class="slider" type="range" min="-100" max="100" aria-label="Brightness" value={s.brightness} oninput={(e) => change({ brightness: Number(e.currentTarget.value) })} /></label>
			<span class="gap"></span>
			{#each s.inks.slice(0, inkCount) as c, i (i)}
				{@const name = inkCount > 1 ? `Ink ${i + 1}` : 'Ink'}
				<label class="colour"><span class="caption">{name}</span><span class="ink" style:background={c}><input type="color" use:picker={RISO} aria-label={name} value={c} onchange={(e) => ink(i, e.currentTarget.value)} /></span></label>
			{/each}
			<label class="colour"><span class="caption">Paper</span><span class="ink" style:background={s.paper}><input type="color" use:picker aria-label="Paper" value={s.paper} onchange={(e) => change({ paper: e.currentTarget.value })} /></span></label>
		</div>
	{/snippet}

	{#if exporting && cells}
		<div class="pane" aria-label="Export">
			<span class="group">Download as</span>
			<button class="btn small" onclick={exportPng}><Icon name="download" />PNG ({s.effect === 'duotone' ? cells.cols : 2400} px)</button>
			{#if s.effect !== 'duotone'}<button class="btn small" onclick={exportSvg}><Icon name="download" />SVG</button>{/if}
			<button class="btn small" onclick={exportWebp}><Icon name="download" />WebP, smaller{webpSize ? ` (${webpSize})` : ''}</button>
		</div>
	{/if}

	<!-- svelte-ignore a11y_no_static_element_interactions (dropping a photo; the Photo button does the same) -->
	<div
		class="paper"
		class:dragging
		bind:clientWidth={room.w}
		bind:clientHeight={room.h}
		ondragover={(e) => (e.preventDefault(), (dragging = true))}
		ondragleave={() => (dragging = false)}
		ondrop={(e) => (e.preventDefault(), (dragging = false), take(e.dataTransfer?.files[0]))}
	>
		{#if cells && fit}
			<canvas bind:this={canvas} style:width="{fit.w}px" style:height="{fit.h}px" aria-label="The print"></canvas>
		{:else if !photo}
			<div class="empty">
				<Icon name="halftone" />
				<p>Drop a photo here, or pick one.</p>
				<button class="btn" onclick={() => input?.click()}><Icon name="image" />Photo</button>
			</div>
		{/if}
		{#if problem}<p class="problem" role="alert">{problem}</p>{/if}
		{#if dragging}<p class="drop">Drop the photo</p>{/if}
	</div>
</Studio>

<style>
	.framing {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.framing .line {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.framing .caption {
		width: 44px;
	}

	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 14px;
	}

	.bar :global(svg.i),
	.pane :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	.gap {
		flex: 1;
		min-width: 8px;
	}

	.slide,
	.colour {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.slide .slider {
		width: 100px;
		accent-color: var(--accent);
	}

	.value {
		font-variant-numeric: tabular-nums;
	}

	.ink {
		position: relative;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		box-shadow: var(--bead);
		cursor: pointer;
	}

	.ink input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}

	.ink:focus-within {
		outline: 2px solid var(--focus);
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

	/* Export's panel, in the shade its button takes while open (DESIGN, Controls). */
	.pane {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 10px 12px;
		border-radius: var(--radius);
		background: var(--section);
	}

	/* The print, as big as the window allows. */
	.paper {
		position: relative;
		flex: 1;
		min-height: 240px;
		display: grid;
		place-items: center;
		border-radius: var(--radius);
		background: var(--section);
		overflow: hidden;
	}

	.paper canvas {
		display: block;
	}

	.paper.dragging {
		outline: 2px dashed var(--accent);
		outline-offset: -6px;
	}

	.empty {
		display: grid;
		justify-items: center;
		gap: 10px;
		color: var(--page-muted);
	}

	.empty > :global(svg.i) {
		width: 40px;
		height: 40px;
	}

	.empty p,
	.problem,
	.drop {
		margin: 0;
	}

	.problem,
	.drop {
		position: absolute;
		bottom: 12px;
		padding: 6px 10px;
		border-radius: var(--radius-sm);
		background: var(--panel);
	}
</style>
