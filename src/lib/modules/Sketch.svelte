<script lang="ts">
	// draw (owner, 2026-10-29: form, ikon and a new Free mode made one; print merged in 2026-11-16; the stored kind is
	// still `sketch`), drawn directly: the tile is its name, as board's and palette's are; a click opens the window,
	// moved to the page's top level, in the mode last used. The mode is picked from a menu by the name (owner,
	// 2026-11-16: modes are switched rarely, and the menu says what each is): Draw: Sketch (FreeTool.svelte, free.ts),
	// Pixel (PixelTool.svelte, pixel.ts), Shapes (SketchTool.svelte, sketch.ts); Print: Print (RasterTool.svelte,
	// raster.ts), Poster (PosterTool.svelte, poster.ts).
	import Icon from '#lib/Icon.svelte';
	import Modal from '#lib/Modal.svelte';
	import { toBody } from '#lib/portal.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { MODES, modeOf, type Mode } from '#lib/modules/draw.js';
	// Each mode's code is loaded when it is first shown, not with every new tab (speed review, 2026-11-22).
	const TOOLS = {
		free: () => import('#lib/modules/FreeTool.svelte'),
		pixel: () => import('#lib/modules/PixelTool.svelte'),
		grid: () => import('#lib/modules/SketchTool.svelte'),
		print: () => import('#lib/modules/RasterTool.svelte'),
		poster: () => import('#lib/modules/PosterTool.svelte')
	};
	import Wordmark from '#lib/modules/Wordmark.svelte';
	import ModeMenu from '#lib/modules/ModeMenu.svelte';
	import { setContext, tick } from 'svelte';
	import DrawStart from '#lib/modules/DrawStart.svelte';
	import { nothingMade } from '#lib/modules/drawstart.js';

	let { config, setValue }: ModuleProps<Record<string, unknown>> = $props();
	setContext('studio-right', true); // the settings on the right, the tools on the left (Studio.svelte)
	let button = $state<HTMLButtonElement>();
	let modal = $state<Modal>();
	let shown = $state(false);
	const mode = $derived<Mode>(modeOf(config));
	const set = (k: string, v: string) => setValue?.(k, v);
	// Icon (owner, 2026-11-16): any drawing framed as a bookmark icon, in every drawing mode; on for this window only.
	let iconOn = $state(false);
	const drawing = $derived(mode === 'free' || mode === 'pixel' || mode === 'grid');
	// The start screen (owner, 2026-11-16): first while nothing is made, and from New; otherwise the last work opens.
	let start = $state(false);
	async function begin(patch: Record<string, unknown>) {
		for (const [k, v] of Object.entries(patch)) (set(k, String(v)), await tick()); // one value at a time: each is written from the board as drawn
		start = false;
	}

	function pick(m: Mode) {
		set('mode', m);
		start = false;
	}
	const ICONS: Record<Mode, 'pencil' | 'pixels' | 'shapes' | 'halftone' | 'image'> = { free: 'pencil', pixel: 'pixels', grid: 'shapes', print: 'halftone', poster: 'image' };
	const ITEMS = MODES.map(([id, name, about, group]) => ({ id, name, about, group, icon: ICONS[id] }));
</script>

<button bind:this={button} class="open" aria-label="draw" title="draw (by hand, in pixels, shapes, print and posters)" onclick={() => ((shown = true), (start = nothingMade(config)), modal?.open())}>
	<Wordmark name="draw" />
</button>

<div use:toBody>
	<Modal bind:this={modal} title="draw" full besideTitle tile={() => button?.getBoundingClientRect()} onclosed={() => (shown = false)}>
		{#snippet middle()}
			<!-- Not on the start screen, which asks for one (UI review #7: "Sketch ▾" read as if already chosen). -->
			{#if !start}<ModeMenu items={ITEMS} value={mode} onpick={(m) => pick(m as Mode)} />{/if}
			<button class="btn ghost new" aria-pressed={start} onclick={() => (start = true)}><Icon name="plus" />New</button>
			{#if drawing && !start}<button class="btn icon-switch" aria-pressed={iconOn} title="Frame it as a bookmark icon, preview it and save it" onclick={() => (iconOn = !iconOn)}><Icon name="star" />Icon</button>{/if}
		{/snippet}
		{#if shown && start}
			<DrawStart values={config} onpick={begin} onback={nothingMade(config) ? undefined : () => (start = false)} />
		{:else if shown}
			{#key mode}
				{#await TOOLS[mode]() then { default: Tool }}<Tool values={config} {set} {iconOn} />{/await}
			{/key}
		{/if}
	</Modal>
</div>

<style>
	.open {
		all: unset;
		box-sizing: border-box;
		container-type: size;
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
	}

	.open:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: -2px;
	}

	.new {
		gap: 6px;
	}

	.new :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	.icon-switch {
		gap: 8px;
		margin-left: 8px;
	}

	.icon-switch :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	.icon-switch[aria-pressed='true'] {
		color: var(--accent);
		box-shadow: inset 0 0 0 1.5px var(--accent);
	}

</style>
