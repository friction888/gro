<script lang="ts">
	// story, drawn directly (owner, 2026-10-30; rules in story.ts): the tile is its name, as draw's and print's are; a
	// click opens the storyboard (StoryTool.svelte), moved to the page's top level.
	import { setContext } from 'svelte';
	import Modal from '#lib/Modal.svelte';
	import { toBody } from '#lib/portal.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	// The window's code is loaded when it first opens, not with every new tab (speed review, 2026-11-22).
	import Wordmark from '#lib/modules/Wordmark.svelte';

	let { config, setValue }: ModuleProps<Record<string, unknown>> = $props();
	setContext('studio-right', true); // draw's layout (owner, 2026-11-22): tools on the left, settings on the right
	let button = $state<HTMLButtonElement>();
	let modal = $state<Modal>();
	let shown = $state(false);
</script>

<button bind:this={button} class="open" aria-label="story" title="story (a storyboard)" onclick={() => ((shown = true), modal?.open())}>
	<Wordmark name="story" />
</button>

<div use:toBody>
	<Modal bind:this={modal} title="story" full besideTitle tile={() => button?.getBoundingClientRect()} onclosed={() => (shown = false)}>
		{#if shown}{#await import('#lib/modules/StoryTool.svelte') then { default: StoryTool }}<StoryTool values={config} set={(k, v) => setValue?.(k, v)} />{/await}{/if}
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
