<script lang="ts">
	// draw's Pixel mode (owner, 2026-10-29; rules in pixel.ts): pixel graphics on a small canvas (16, 32, 64 or 128
	// across) shown zoomed in. Pencil (drag), Line (press, drag, let go), Fill (the area of one colour) and Eraser;
	// PICO-8's 16 colours or any. Several pictures; PNG at 1× or big, or SVG. Kept in the module's values (`pixels`,
	// `pixelAt`).
	import { download } from '#lib/download.js';
	import { untrack } from 'svelte';
	import Icon from '#lib/Icon.svelte';
	import { ask } from '#lib/ask.svelte.js';
	import Inks from '#lib/modules/Inks.svelte';
	import { area, blankPixel, line, paint, pixelFile, pixelSvg, readPixels, resize, SIZES, type PixelArt } from '#lib/modules/pixel.js';
	import Studio from '#lib/modules/Studio.svelte';
	import SendTo from '#lib/modules/SendTo.svelte';
	import { svgPng } from '#lib/modules/topng.js';
	import IconFrame from '#lib/modules/IconFrame.svelte';
	import IconMaker from '#lib/modules/IconMaker.svelte';

	// `iconOn`: draw's Icon switch (owner, 2026-11-16): the icon framed on the canvas, and made in the settings (IconMaker).
	let { values, set, iconOn = false }: { values: Record<string, unknown>; set: (key: string, value: string) => void; iconOn?: boolean } = $props();
	let iconBox = $state<[number, number, number] | null>(null);
	const stored = (key: string) => untrack(() => values[key]); // read once: made fresh each time the window opens

	const first = readPixels(stored('pixels'));
	let pictures = $state(first);
	let at = $state(Math.min(Number(stored('pixelAt')) || 0, first.length - 1));
	const a = $derived(pictures[at]!);
	const keep = () => (set('pixels', JSON.stringify(pictures)), set('pixelAt', String(at)));

	type Tool = 'pencil' | 'line' | 'fill' | 'eraser';
	const TOOLS: [Tool, string, string][] = [['pencil', 'pencil', 'Pencil'], ['line', 'line', 'Line'], ['fill', 'bucket', 'Fill'], ['eraser', 'eraser', 'Eraser']];
	let tool = $state<Tool>('pencil');
	let ink = $state('#000000');

	let undos: PixelArt[] = [];
	function change(next: PixelArt, step = true) {
		if (next.data === a.data && next.w === a.w) return;
		if (step) undos = [...undos.slice(-100), $state.snapshot(a) as PixelArt];
		pictures[at] = next;
		keep();
	}
	const undo = () => {
		const prev = undos.pop();
		if (prev) (pictures[at] = prev), keep();
	};

	// Pressing on the canvas: the pixel under the pointer; a drag carries on from the last one (no gaps).
	let svg = $state<SVGSVGElement>();
	const cellOf = (e: PointerEvent): [number, number] => {
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg!.getScreenCTM()!.inverse());
		return [Math.max(0, Math.min(a.w - 1, Math.floor(p.x))), Math.max(0, Math.min(a.h - 1, Math.floor(p.y)))];
	};
	let last: [number, number] | null = null;
	let start: [number, number] | null = null;
	let ghost = $state<[number, number][] | null>(null);
	function down(e: PointerEvent) {
		if (e.button !== 0) return;
		const c = cellOf(e);
		if (tool === 'fill') return change(paint(a, area(a, ...c), ink));
		svg!.setPointerCapture(e.pointerId);
		if (tool === 'line') return void ((start = c), (ghost = [c]));
		last = c;
		change(paint(a, [c], tool === 'eraser' ? null : ink));
	}
	function move(e: PointerEvent) {
		const c = cellOf(e);
		if (start) return void (ghost = line(start, c));
		if (!last || (c[0] === last[0] && c[1] === last[1])) return;
		change(paint(a, line(last, c), tool === 'eraser' ? null : ink), false); // one Undo step for the whole drag
		last = c;
	}
	function up() {
		if (start && ghost) change(paint(a, ghost, ink));
		[last, start, ghost] = [null, null, null];
	}
	const shown = $derived(ghost ? paint(a, ghost, ink) : a);
	/** Each pixel outlined faintly while they are big enough to aim at (up to 64 across). */
	const lines = $derived(Array.from({ length: a.w - 1 }, (_, i) => `M${i + 1} 0V${a.h}M0 ${i + 1}H${a.w}`).join(''));

	function onkey(e: KeyboardEvent) {
		if ((e.target as Element).closest?.('input, textarea, select')) return;
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
			e.preventDefault(); // the dashboard's own undo leaves this window alone
			undo();
		}
	}
	$effect(() => {
		window.addEventListener('keydown', onkey, true);
		return () => window.removeEventListener('keydown', onkey, true);
	});

	async function clear() {
		if (!/[^.]/.test(a.data) || !(await ask('Clear this picture?', 'Ctrl+Z brings it back while this window is open.', 'Clear'))) return;
		change(blankPixel(a.w));
	}
	function newPicture() {
		pictures = [...pictures, blankPixel(a.w)];
		at = pictures.length - 1;
		undos = [];
		keep();
	}
	async function deletePicture(which = at) {
		if (!(await ask(`Delete picture ${which + 1}?`, pictures.length > 1 ? 'The others stay.' : 'A blank one takes its place.', 'Delete'))) return;
		pictures = pictures.length > 1 ? pictures.filter((_, k) => k !== which) : [blankPixel(a.w)];
		at = Math.min(which < at ? at - 1 : at, pictures.length - 1);
		undos = [];
		keep();
	}

	let exporting = $state(false);
	/** Big: as many whole pixels a pixel as reach 1024 across, kept sharp. */
	const bigScale = $derived(Math.ceil(1024 / a.w));
	async function exportPng(scale: number) {
		const img = new Image();
		img.src = URL.createObjectURL(new Blob([pixelFile(a, scale)], { type: 'image/svg+xml' }));
		await img.decode();
		const c = Object.assign(document.createElement('canvas'), { width: a.w * scale, height: a.h * scale });
		const g = c.getContext('2d')!;
		g.imageSmoothingEnabled = false;
		g.drawImage(img, 0, 0);
		URL.revokeObjectURL(img.src);
		c.toBlob((b) => b && download(b, `pixels-${at + 1}${scale > 1 ? `-${scale}x` : ''}.png`), 'image/png');
	}
	const exportSvg = () => download(new Blob([pixelFile(a)], { type: 'image/svg+xml' }), `pixels-${at + 1}.svg`);
</script>

<Studio>
	{#snippet top()}
		<button class="btn" onclick={undo} title="Undo (Ctrl+Z)"><Icon name="undo" />Undo</button>
		<button class="btn" onclick={clear}><Icon name="trash" />Clear</button>
		<SendTo from="sketch" parcel={() => ({ kind: 'pixel', name: `Pixel ${at + 1}`, data: $state.snapshot(a) })} png={() => svgPng(pixelFile(a, Math.max(1, Math.round(512 / a.w))), false)} />
		<button class="btn opens" aria-expanded={exporting} onclick={() => (exporting = !exporting)}>Export<Icon name="down" /></button>
	{/snippet}
	{#snippet rail()}
		{#each TOOLS as [t, icon, label] (t)}<button class="tool" aria-pressed={tool === t} title={label} onclick={() => (tool = t)}><Icon name={icon as 'pen'} />{label}</button>{/each}
	{/snippet}
	{#snippet side()}
		<div class="bar" role="toolbar" aria-label="Pixel tools">
			<Inks value={ink} onpick={(c) => (ink = c)} {values} {set} />
			<label class="size"><span class="caption">Canvas</span>
				<select class="input" aria-label="Canvas" title="Pixels across and down; a smaller canvas cuts off the right and the bottom" value={a.w} onchange={(e) => change(resize(a, Number(e.currentTarget.value)))}>
					{#each SIZES as n (n)}<option value={n}>{n} × {n}</option>{/each}
				</select>
			</label>
		</div>
		{#if iconOn}<IconMaker kind="pixel" data={a} {values} {set} bind:box={iconBox} />{/if}
	{/snippet}
	{#if exporting}
		<div class="pane" aria-label="Export">
			<span class="group">Download as</span>
			<button class="btn small" onclick={() => exportPng(1)}><Icon name="download" />PNG ({a.w} px)</button>
			<button class="btn small" onclick={() => exportPng(bigScale)}><Icon name="download" />PNG big ({a.w * bigScale} px)</button>
			<button class="btn small" onclick={exportSvg}><Icon name="download" />SVG</button>
		</div>
	{/if}

	<div class="canvas">
		<svg bind:this={svg} viewBox="0 0 {a.w} {a.h}" role="application" aria-label="Pixels, {a.w} by {a.h}" shape-rendering="crispEdges" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
			<rect class="paper" width={a.w} height={a.h} />
			{@html pixelSvg(shown)}
			{#if a.w <= 64}<path class="lines" d={lines} />{/if}
			{#if iconOn && iconBox}<IconFrame box={iconBox} view={[0, 0, a.w, a.h]} />{/if}
		</svg>
	</div>

	<div class="drawings" aria-label="Pictures">
		{#each pictures as one, i (i)}
			<span class="page">
				<button class="thumb" aria-pressed={i === at} aria-label="Picture {i + 1}" onclick={() => ((at = i), (undos = []), keep())}>
					<svg viewBox="0 0 {one.w} {one.h}" shape-rendering="crispEdges" aria-hidden="true">{@html pixelSvg(one)}</svg>
				</button>
				<button class="drop" aria-label="Delete picture {i + 1}" title="Delete picture" onclick={() => deletePicture(i)}><Icon name="x" /></button>
			</span>
		{/each}
		<button class="thumb add" aria-label="New picture" title="New picture" onclick={newPicture}><Icon name="plus" /></button>
		<span class="gap"></span>
		<button class="btn small ghost" onclick={() => deletePicture()}><Icon name="trash" />Delete picture</button>
	</div>
</Studio>

<style>
	.bar,
	.drawings {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.bar :global(svg.i),
	.drawings :global(svg.i),
	.pane :global(svg.i) {
		width: 15px;
		height: 15px;
	}



	.gap {
		flex: 1;
		min-width: 8px;
	}

	.size {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.size .input {
		width: auto;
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

	/* The canvas: as big as the window allows; empty pixels in the well's shade (see-through when saved). */
	.canvas {
		flex: 1;
		min-height: 200px;
		display: grid;
		place-items: center;
		padding: 10px;
		border-radius: var(--radius);
		background: var(--section);
		overflow: hidden;
	}

	.canvas svg {
		width: 100%;
		height: 100%;
		touch-action: none;
		cursor: crosshair;
	}

	.paper {
		fill: var(--well);
	}

	.lines {
		stroke: color-mix(in srgb, var(--text) 12%, transparent);
		stroke-width: 1px;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}

	.thumb {
		all: unset;
		width: 56px;
		height: 56px;
		display: grid;
		place-items: center;
		border-radius: var(--radius-sm);
		background: var(--well);
		cursor: pointer;
	}

	.thumb svg {
		width: 80%;
		height: 80%;
	}

	.thumb[aria-pressed='true'] {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.thumb:focus-visible {
		outline: 2px solid var(--focus);
	}

	.add {
		color: var(--page-muted);
	}
</style>
