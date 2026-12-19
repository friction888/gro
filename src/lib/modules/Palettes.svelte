<script lang="ts">
	// Palettes, drawn directly (owner's calls, 2026-10-06): the tile is only a way in (a placeholder icon until
	// the owner's own logo), opening the Palettes tool in a gro window (PalettesTool.svelte). The window is moved
	// to the page's top level, so pressing inside it never drags the tile it belongs to.
	import { setContext } from 'svelte';
	import Modal from '#lib/Modal.svelte';
	import Wordmark from '#lib/modules/Wordmark.svelte';
	import { toBody } from '#lib/portal.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	// The window's code is loaded when it first opens, not with every new tab (speed review, 2026-11-22).

	let { config, setValue }: ModuleProps<Record<string, unknown>> = $props();
	setContext('studio-right', true); // draw's layout (owner, 2026-11-22): tools on the left, settings on the right
	let button = $state<HTMLButtonElement>();
	let modal = $state<Modal>();
	let shown = $state(false);
</script>

<button bind:this={button} class="open" aria-label="palette" title="palette (colour palettes)" onclick={() => ((shown = true), modal?.open())}>
	<Wordmark name="palette" />
</button>

<div use:toBody>
	<Modal bind:this={modal} title="palette" full besideTitle tile={() => button?.getBoundingClientRect()} onclosed={() => (shown = false)}>
		{#if shown}{#await import('#lib/modules/PalettesTool.svelte') then { default: PalettesTool }}<PalettesTool values={config} set={(k, v) => setValue?.(k, v)} />{/await}{/if}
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
		gap: 0.45em;
		font-weight: 700;
		cursor: pointer;
	}

</style>
