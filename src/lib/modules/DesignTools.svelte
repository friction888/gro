<script lang="ts">
	// QuickKit (was Design tools), drawn directly (owner's calls, 2026-10-07): the tile is only a way in (an icon, until the
	// owner's own logo), opening the tools in a gro window moved to the page's top level, like Palettes'.
	import Modal from '#lib/Modal.svelte';
	import Wordmark from '#lib/modules/Wordmark.svelte';
	import { toBody } from '#lib/portal.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	// The window's code is loaded when it first opens, not with every new tab (speed review, 2026-11-22).

	let { config, setValue }: ModuleProps<Record<string, unknown>> = $props();
	let button = $state<HTMLButtonElement>();
	let modal = $state<Modal>();
	let shown = $state(false);
</script>

<button bind:this={button} class="open" aria-label="style" title="style (ratios, fonts, CSS)" onclick={() => ((shown = true), modal?.open())}>
	<Wordmark name="style" />
</button>

<div use:toBody>
	<Modal bind:this={modal} title="style" full tile={() => button?.getBoundingClientRect()} onclosed={() => (shown = false)}>
		{#if shown}{#await import('#lib/modules/DesignToolsWindow.svelte') then { default: DesignToolsWindow }}<DesignToolsWindow values={config} set={(k, v) => setValue?.(k, v)} />{/await}{/if}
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
