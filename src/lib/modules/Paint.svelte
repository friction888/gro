<script lang="ts">
	// Paint (owner, 2026-11-16): the tile is a canvas to sketch something fast, any size. A small strip at the top
	// moves the tile (the grid drags it, as a Note's name band) and holds the tools: Pencil, Eraser, three of the
	// palette's colours, Undo and Clear. The canvas is `.gro-interactive`, so a press there draws, never drags.
	// Strokes are draw's Free strokes (free.ts) in the tile's pixels from its top-left: a bigger tile shows more room,
	// a smaller one crops, nothing is stretched. Colours are kept as palette roles, so a drawing follows the theme.
	import Icon from '#lib/Icon.svelte';
	import { ask } from '#lib/ask.svelte.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { addPoint, freeSvg, readFree, type Brush, type FreeStroke } from '#lib/modules/free.js';

	type Config = { drawing?: string; penSize?: number };
	let { config, size, setValue }: ModuleProps<Config> = $props();

	/** The colours offered: the words' colour on this tile and two of the palette's, as CSS (they follow the theme). */
	// Primary and Secondary as chosen, not the readable stand-ins "gro helps" puts on tiles: three colours that differ.
	const INKS: [css: string, label: string][] = [['currentColor', 'Ink'], ['var(--primary)', 'Primary'], ['var(--secondary)', 'Secondary']];

	const strokes = $derived(readFree(config.drawing)[0]!.strokes);
	let brush = $state<Brush>('pen');
	let ink = $state(INKS[0]![0]);
	let drawing = $state<FreeStroke | null>(null);
	let canvas = $state<SVGSVGElement>();

	const save = (next: FreeStroke[]) => setValue?.('drawing', JSON.stringify([{ w: 1, h: 1, strokes: next }]));
	// The eraser's masks must cover the whole canvas, however big the tile grows.
	const svg = $derived(freeSvg({ w: 20000, h: 20000, strokes: drawing ? [...strokes, drawing] : strokes }, undefined, 'p', false));

	function at(e: PointerEvent): [number, number, number] {
		const r = canvas!.getBoundingClientRect();
		return [e.clientX - r.left, e.clientY - r.top, e.pointerType === 'pen' ? e.pressure : 1];
	}
	function down(e: PointerEvent) {
		if (e.button !== 0) return;
		(e.currentTarget as Element).setPointerCapture(e.pointerId);
		drawing = { brush, colour: ink, size: config.penSize ?? 4, points: addPoint([], at(e)) };
	}
	function move(e: PointerEvent) {
		if (drawing) drawing = { ...drawing, points: addPoint(drawing.points, at(e)) };
	}
	function up() {
		if (!drawing) return;
		save([...strokes, drawing]);
		drawing = null;
	}
	async function clear() {
		if (strokes.length && (await ask('Clear the drawing?', 'Everything drawn on this tile goes. Undo cannot bring it back.', 'Clear'))) save([]);
	}
	// Room for every tool, or only Pencil, Eraser and Undo on a narrow tile.
	const roomy = $derived(size.width >= 190);
</script>

<div class="paint">
	<div class="strip" role="toolbar" aria-label="Paint tools">
		<button class="tool" aria-label="Pencil" aria-pressed={brush === 'pen'} onclick={() => (brush = 'pen')}><Icon name="pencil" /></button>
		<button class="tool" aria-label="Eraser" aria-pressed={brush === 'eraser'} onclick={() => (brush = 'eraser')}><Icon name="eraser" /></button>
		{#if roomy}
			{#each INKS as [css, label] (css)}
				<button class="ink" aria-label={label} title={label} aria-pressed={brush === 'pen' && ink === css} style:background={css} onclick={() => ((ink = css), (brush = 'pen'))}></button>
			{/each}
		{/if}
		<span class="gap"></span>
		<button class="tool" aria-label="Undo" title="Undo" disabled={!strokes.length} onclick={() => save(strokes.slice(0, -1))}><Icon name="undo" /></button>
		{#if roomy}<button class="tool" aria-label="Clear" title="Clear" disabled={!strokes.length} onclick={clear}><Icon name="trash" /></button>{/if}
	</div>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<svg bind:this={canvas} class="canvas gro-interactive" class:erasing={brush === 'eraser'} role="img" aria-label="Drawing" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
		{@html svg}
	</svg>
</div>

<style>
	.paint {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	/* The strip: pressing it (not a button) moves the tile. */
	.strip {
		flex: none;
		display: flex;
		align-items: center;
		gap: 4px;
		min-height: 26px;
		padding: 0 4px;
		border-radius: var(--radius-sm);
		background: color-mix(in srgb, currentColor 8%, transparent);
		cursor: grab;
	}

	.gap {
		flex: 1;
	}

	.tool {
		all: unset;
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: var(--radius-sm);
		cursor: pointer;
		opacity: 0.7;
	}

	.tool:hover,
	.tool[aria-pressed='true'] {
		opacity: 1;
		background: color-mix(in srgb, currentColor 16%, transparent);
	}

	.tool:disabled {
		opacity: 0.3;
		cursor: default;
		background: none;
	}

	.tool :global(svg) {
		width: 15px;
		height: 15px;
	}

	.ink {
		all: unset;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		box-shadow: var(--bead);
		cursor: pointer;
	}

	.ink[aria-pressed='true'] {
		outline: 2px solid currentColor;
		outline-offset: 2px;
	}

	.tool:focus-visible,
	.ink:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}

	.canvas {
		flex: 1;
		min-height: 0;
		width: 100%;
		display: block;
		touch-action: none;
		cursor: crosshair;
	}

	.canvas.erasing {
		cursor: cell;
	}
</style>
