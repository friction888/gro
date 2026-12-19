<script lang="ts">
	// The LED Sign's own mark between lines (owner, 2026-10-15), drawn in Modules: a grid as tall as the sign's letters
	// (ROWS) and OWN_WIDE across, each dot switched on or off with a click. Stored as each column's dots in hex
	// ("0,1c,22,…", bit 0 the top row); the sign leaves out empty columns at either end (`ownMark` in led.ts).
	import { OWN_WIDE, ROWS } from '#lib/modules/led.js';

	let { value, label, onset }: { value: unknown; label: string; onset: (v: string) => void } = $props();

	const cols = $derived.by(() => {
		const got = String(value ?? '').split(',').map((h) => parseInt(h, 16) & 0x7f);
		return Array.from({ length: OWN_WIDE }, (_, i) => (Number.isNaN(got[i]) ? 0 : (got[i] ?? 0)));
	});
	const flip = (x: number, y: number) => onset(cols.map((c, i) => (i === x ? c ^ (1 << y) : c).toString(16)).join(','));
	const empty = $derived(cols.every((c) => !c));
</script>

<div class="head"><span class="caption">{label}<small>Click the dots to draw your mark</small></span>
	<button class="btn small" disabled={empty} onclick={() => onset('')}>Clear</button>
</div>
<div class="dots" role="group" aria-label={label} style:--wide={OWN_WIDE}>
	{#each Array.from({ length: ROWS }, (_, y) => y) as y (y)}
		{#each cols as c, x (x)}
			<button class="dot" aria-label="Row {y + 1}, column {x + 1}" aria-pressed={!!((c >> y) & 1)} onclick={() => flip(x, y)}></button>
		{/each}
	{/each}
</div>

<style>
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	.dots {
		display: grid;
		grid-template-columns: repeat(var(--wide), 1fr);
		gap: 4px;
		width: min(100%, calc(var(--wide) * 26px));
		padding: 8px;
		box-sizing: border-box;
		border-radius: var(--radius-sm);
		background: var(--well);
	}

	.dot {
		all: unset;
		aspect-ratio: 1;
		border-radius: 50%;
		background: color-mix(in srgb, currentColor 16%, transparent);
		cursor: pointer;
		transition: background 100ms ease-out;
	}

	.dot:hover {
		background: color-mix(in srgb, currentColor 30%, transparent);
	}

	.dot[aria-pressed='true'] {
		background: var(--accent);
	}

	.dot:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
</style>
