<script lang="ts">
	// Save to board (owner, 2026-10-23): a pin on a News, YouTube or Wikipedia card and in its window; the link lands on
	// board's Landing board (`saveToBoard` in app.ts; one board for every tile). A ✓ for a moment when it is there.
	// `round`: the small round button on a card; else a button in a window's title row.
	import Icon from '#lib/Icon.svelte';
	import { getApp } from '#lib/app.js';

	// `picture`: one of gro's addresses for its picture; `about`: where it is from (a channel, a newspaper, a year).
	let { url, title, picture = '', about = '', round = false }: { url: string; title: string; picture?: string; about?: string; round?: boolean } = $props();
	const app = getApp();
	let saved = $state<'' | 'done' | 'none'>('');
	async function save(e: MouseEvent) {
		e.preventDefault();
		e.stopPropagation();
		saved = (await app?.saveToBoard(url, title, { picture, about })) ? 'done' : 'none';
		setTimeout(() => (saved = ''), saved === 'done' ? 1500 : 3000);
	}
	const label = $derived(saved === 'done' ? 'Saved to board' : saved === 'none' ? 'gro could not save it' : 'Save to board');
</script>

{#if round}
	<button class="round" aria-label="{label}: {title}" title={label} onclick={save}><Icon name={saved === 'done' ? 'check' : 'pin'} /></button>
{:else}
	<button class="btn small ghost" title={label} onclick={save}><Icon name={saved === 'done' ? 'check' : 'pin'} />{saved === 'done' ? 'Saved to board' : 'Save to board'}</button>
{/if}

<style>
	/* As the other small round buttons on cards (YouTube's Play small, Open, Hide). */
	.round {
		all: unset;
		display: grid;
		place-items: center;
		width: 1.9em;
		height: 1.9em;
		border-radius: 50%;
		color: var(--text);
		background: color-mix(in srgb, var(--base) 75%, transparent);
		cursor: pointer;
	}

	.round :global(.i) {
		width: 1.05em;
		height: 1.05em;
	}

	.round:hover,
	.round:focus-visible {
		background: var(--base);
		outline: 2px solid var(--tile-accent, currentColor);
	}
</style>
