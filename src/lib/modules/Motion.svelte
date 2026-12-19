<script lang="ts">
	// motion (owner, 2026-10-30), drawn directly: the tile is its name, as the other tools' are; a click opens the
	// window (MotionTool.svelte), the whole screen, moved to the page's top level.
	import Modal from '#lib/Modal.svelte';
	import { toBody } from '#lib/portal.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	// The window's code is loaded when it first opens, not with every new tab (speed review, 2026-11-22).
	import Wordmark from '#lib/modules/Wordmark.svelte';

	let { config, setValue }: ModuleProps<Record<string, unknown>> = $props();
	let button = $state<HTMLButtonElement>();
	let modal = $state<Modal>();
	let shown = $state(false);
</script>

<button bind:this={button} class="open" aria-label="motion" title="motion (animation: keyframes, video, GIF, Lottie)" onclick={() => ((shown = true), modal?.open())}>
	<Wordmark name="motion" />
</button>

<div use:toBody>
	<Modal bind:this={modal} title="motion" full tile={() => button?.getBoundingClientRect()} onclosed={() => (shown = false)}>
		{#if shown}{#await import('#lib/modules/MotionTool.svelte') then { default: MotionTool }}<MotionTool values={config} set={(k, v) => setValue?.(k, v)} />{/await}{/if}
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
</style>
