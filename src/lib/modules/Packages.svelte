<script lang="ts">
	// Packages, drawn directly (owner, 2026-10-29; rules in packages.ts): parcels on their way, each opening the
	// carrier's tracking page in a new tab; × when it has come. Add parcel: what it is, the tracking number, and the
	// carrier (Auto guesses it from the number).
	import Icon from '#lib/Icon.svelte';
	import Empty from '#lib/modules/Empty.svelte';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { addParcel, CARRIERS, carrierOf, guessCarrier, readParcels, removeParcel, trackUrl, type Carrier, type Parcel } from '#lib/modules/packages.js';

	let { config, setValue }: ModuleProps<{ parcels?: string }> = $props();
	const parcels = $derived(readParcels(config.parcels));
	const save = (next: Parcel[]) => setValue?.('parcels', JSON.stringify(next));

	let adding = $state(false);
	let name = $state('');
	let number = $state('');
	let carrier = $state<Carrier | ''>('');
	function add(e: SubmitEvent) {
		e.preventDefault();
		save(addParcel(parcels, name, number, carrier || undefined));
		[name, number, carrier, adding] = ['', '', '', false];
	}
</script>

<div class="packages">
	<ul>
		{#each parcels as p (p.id)}
			<li>
				<a href={trackUrl(p)} target="_blank" rel="noopener noreferrer" title="Track it at {CARRIERS[carrierOf(p)][0]}">
					<Icon name="box" />
					<span class="what"><b>{p.name || p.number}</b><small>{CARRIERS[carrierOf(p)][0]}{p.name ? ` · ${p.number}` : ''}</small></span>
				</a>
				<button class="drop" aria-label="It has come: take out {p.name || p.number}" title="It has come" onclick={() => save(removeParcel(parcels, p.id))}><Icon name="check" /></button>
			</li>
		{:else}
			{#if !adding}<li class="none"><Empty icon="box" text="No parcels on their way." /></li>{/if}
		{/each}
	</ul>
	{#if adding}
		<form onsubmit={add}>
			<input class="input" aria-label="What it is" placeholder="What it is" bind:value={name} />
			<input class="input" aria-label="Tracking number" placeholder="Tracking number" bind:value={number} />
			<select class="input" aria-label="Carrier" bind:value={carrier}>
				<option value="">Auto{number.trim() ? `: ${CARRIERS[guessCarrier(number)][0]}` : ''}</option>
				{#each Object.entries(CARRIERS) as [k, [label]] (k)}<option value={k}>{label}</option>{/each}
			</select>
			<div class="row">
				<button type="button" class="btn small ghost" onclick={() => (adding = false)}>Cancel</button>
				<button class="btn small primary" disabled={!number.trim()}>Add</button>
			</div>
		</form>
	{:else}
		<button class="btn small add" onclick={() => (adding = true)}><Icon name="plus" />Add parcel</button>
	{/if}
</div>

<style>
	.packages {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 8px;
		font-size: calc(13px * var(--text-scale, 1));
	}

	ul {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: thin;
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		align-content: start;
		gap: 2px;
	}

	li {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	a {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 8px;
		border-radius: var(--radius-sm, 6px);
		color: inherit;
		text-decoration: none;
	}

	a:hover {
		background: color-mix(in srgb, currentColor 8%, transparent);
	}

	a :global(svg.i) {
		flex: none;
		width: 18px;
		height: 18px;
		color: var(--tile-accent, currentColor);
	}

	.what {
		min-width: 0;
		display: grid;
	}

	.what b,
	.what small {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.what b {
		font-weight: 600;
	}

	small {
		color: var(--muted);
	}

	/* Nothing on its way: the shared empty look, in the middle of the tile. */
	ul:has(.none) {
		align-content: stretch;
	}

	.none {
		height: 100%;
	}

	.drop {
		all: unset;
		flex: none;
		display: grid;
		padding: 6px;
		border-radius: var(--radius-sm, 6px);
		opacity: 0.5;
		cursor: pointer;
	}

	.drop :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	.drop:hover,
	.drop:focus-visible {
		opacity: 1;
	}

	form {
		display: grid;
		gap: 6px;
	}

	.row {
		display: flex;
		justify-content: flex-end;
		gap: 6px;
	}

	.add {
		align-self: flex-start;
	}
</style>
