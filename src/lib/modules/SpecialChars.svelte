<script lang="ts">
	// Special Characters, drawn directly (owner, 2026-10-09; rules in chars.ts): a click copies the character,
	// puts it first in Latest (kept with the module) and shows a tick on it for a moment. Pointing at one names it.
	// Buttons grow to fill a big tile; on a small one Latest comes first, then as many rows of Common as fit.
	import Icon from '#lib/Icon.svelte';
	import { copyText } from '#lib/copy.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { addLatest, charLabel, charName, COMMON, fit, readLatest } from '#lib/modules/chars.js';

	let { config, setValue }: ModuleProps<{ recent?: string }> = $props();
	const latest = $derived(readLatest(config.recent));

	let width = $state(0);
	let height = $state(0);
	const shown = $derived(fit(width, height, latest.length, COMMON.length));

	let copied = $state('');
	let timer: ReturnType<typeof setTimeout>;
	async function copy(c: string) {
		if (!(await copyText(c))) return;
		setValue?.('recent', JSON.stringify(addLatest(latest, c)));
		copied = c;
		clearTimeout(timer);
		timer = setTimeout(() => (copied = ''), 1200);
	}
</script>

{#snippet section(title: string, chars: string[])}
	<section>
		<h4>{title}</h4>
		<div class="chars" style:grid-template-columns="repeat(auto-fill, {shown.size}px)" style:--s="{shown.size}px">
			{#each chars as c (c)}
				<button class:wide={c !== charLabel(c)} class:done={copied === c} title={copied === c ? 'Copied' : charName(c)} aria-label={charName(c)} onclick={() => copy(c)}>
					{#if copied === c}<Icon name="check" />{:else}{charLabel(c)}{/if}
				</button>
			{/each}
		</div>
	</section>
{/snippet}

<div class="room" bind:clientWidth={width} bind:clientHeight={height}>
	{#if shown.latest}{@render section('Latest', latest.slice(0, shown.latest))}{/if}
	{#if shown.common}{@render section('Common', COMMON.slice(0, shown.common).map(([c]) => c))}{/if}
	<p class="said" aria-live="polite">{copied ? `Copied ${charName(copied)}` : ''}</p>
</div>

<style>
	/* Sizes match `fit` in chars.ts: a 16 px title (12 + 4) and 4 px gaps. */
	.room {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
		overflow: hidden;
	}

	h4 {
		height: 12px;
		margin: 0 0 4px;
		font-size: 11px; /* a group caption (DESIGN, Type); its row stays 12 px, which the fitting counts on */
		line-height: 12px;
		font-weight: 400;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--muted);
	}

	.chars {
		display: grid;
		gap: 4px;
	}

	button {
		all: unset;
		box-sizing: border-box;
		display: grid;
		place-items: center;
		width: var(--s);
		height: var(--s);
		border-radius: calc(var(--s) * 0.25);
		background: color-mix(in srgb, currentColor 10%, transparent);
		font-size: calc(var(--s) * 0.5);
		line-height: 1;
		cursor: pointer;
	}

	button.wide {
		font-size: calc(var(--s) * 0.26);
		letter-spacing: 0.02em;
	}

	button:hover {
		background: color-mix(in srgb, currentColor 18%, transparent);
	}

	button:focus-visible {
		outline: 2px solid var(--tile-accent, currentColor);
		outline-offset: 1px;
	}

	button.done {
		color: var(--tile-accent, currentColor);
		background: color-mix(in srgb, var(--tile-accent, currentColor) 20%, transparent);
	}

	button :global(svg.i) {
		width: 50%;
		height: 50%;
	}

	.said {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
