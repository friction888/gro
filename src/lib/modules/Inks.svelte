<script lang="ts">
	// draw's colours (owner, 2026-10-29): 16 round ones in two rows of eight, as Deluxe Paint showed its palette, PICO-8's to
	// start, and any other colour with gro's picker. A click picks one; a double click changes it (gro's picker,
	// over that colour), kept for this draw in every mode (`colours`); Reset brings PICO-8's back.
	import { untrack } from 'svelte';
	import { picker } from '#lib/ColourPicker.svelte';
	import { PICO8, readColours } from '#lib/modules/draw.js';

	let { value, onpick, values, set }: { value: string; onpick: (colour: string) => void; values: Record<string, unknown>; set: (key: string, value: string) => void } = $props();
	let list = $state(readColours(untrack(() => values.colours))); // read once: made fresh each time a mode opens
	const own = $derived(!list.includes(value.toUpperCase()));
	const changed = $derived(list.some((c, i) => c !== PICO8[i]));

	const editors: HTMLInputElement[] = [];
	function change(i: number, colour: string) {
		const was = list[i];
		list[i] = colour.toUpperCase();
		set('colours', JSON.stringify(list));
		if (value.toUpperCase() === was) onpick(list[i]!); // the colour in use changes with it
	}
	function reset() {
		if (list.includes(value.toUpperCase()) && !PICO8.includes(value.toUpperCase())) onpick(PICO8[list.indexOf(value.toUpperCase())]!);
		list = [...PICO8];
		set('colours', JSON.stringify(list));
	}
</script>

<div class="inks" role="group" aria-label="Colour">
	<div class="sixteen">
		{#each list as c, i (i)}
			<button class="ink" aria-pressed={value.toUpperCase() === c} aria-label="Colour {c}" title="{c}: double-click to change it" style:background={c} onclick={() => onpick(c)} ondblclick={() => editors[i]?.click()}>
				<input type="color" use:picker tabindex="-1" aria-label="Change colour {i + 1}" bind:this={editors[i]} value={c.toLowerCase()} onchange={(e) => change(i, e.currentTarget.value)} />
			</button>
		{/each}
	</div>
	<label class="ink any" class:on={own} title="Any colour" style:background={own ? value : undefined}><input type="color" use:picker aria-label="Any colour" value={value.toLowerCase()} onchange={(e) => onpick(e.currentTarget.value.toUpperCase())} /></label>
	{#if changed}<button class="btn small ghost" title="PICO-8's 16 colours again" onclick={reset}>Reset</button>{/if}
</div>

<style>
	/* Bigger and cleaner (owner, 2026-11-16): 22 px colours in two rows of eight with room between, Any and Reset
	   under them. */
	.inks {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
	}

	.sixteen {
		display: grid;
		grid-template-columns: repeat(8, 22px);
		gap: 8px;
	}

	.ink {
		all: unset;
		position: relative;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		box-shadow: var(--bead);
		cursor: pointer;
	}

	/* The colour's own picker, opened by a double click: under the colour, never in the way of a click. */
	.sixteen input {
		position: absolute;
		inset: 0;
		opacity: 0;
		pointer-events: none;
	}

	.ink[aria-pressed='true'],
	.ink.on {
		outline: 2px solid var(--text);
		outline-offset: 2px;
	}

	.ink:focus-visible {
		outline: 2px solid var(--focus);
	}

	.any {
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: conic-gradient(#f55, #fd4, #5e7, #4cf, #85f, #f5c, #f55);
	}

	.any input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}
</style>
