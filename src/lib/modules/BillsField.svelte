<script lang="ts">
	// Subscriptions and bills in Modules (owner, 2026-10-07): one row each, name, price, how often and a charge
	// date (any one: past dates roll on to the next). Stored as the module's `bills` (JSON). Rules in bills.ts.
	import Icon from '#lib/Icon.svelte';
	import { EVERY, readBills, type Bill } from '#lib/modules/bills.js';

	let { bills, onset }: { bills: unknown; onset: (key: 'bills', value: string) => void } = $props();

	const list = $derived(readBills(bills));
	const save = (next: Bill[]) => onset('bills', JSON.stringify(next));
	const change = (i: number, part: Partial<Bill>) => save(list.map((b, k) => (k === i ? { ...b, ...part } : b)));
	const today = () => new Date().toLocaleDateString('sv-SE'); // 2026-10-07
	let added = $state(-1);
	function add() {
		added = list.length;
		save([...list, { name: '', price: 0, every: 'month', date: today() }]);
	}
	const focus = (el: HTMLInputElement, on: boolean) => void (on && el.focus());
</script>

<div class="bills">
	<span class="caption">Subscriptions<small>Any charge date works: a past one rolls on to the next.</small></span>
	{#if list.length}
		<ul aria-label="Subscriptions">
			{#each list as b, i (i)}
				<li>
					<input class="input name" aria-label="Name" placeholder="Name (Spotify…)" value={b.name} use:focus={i === added} onchange={(e) => change(i, { name: e.currentTarget.value.trim() })} />
					<input class="input price" aria-label="Price for {b.name || 'this one'}" type="number" min="0" step="0.01" value={b.price} onchange={(e) => change(i, { price: Math.max(0, Number(e.currentTarget.value) || 0) })} />
					<select class="input every" aria-label="How often for {b.name || 'this one'}" value={b.every} onchange={(e) => change(i, { every: e.currentTarget.value as Bill['every'] })}>
						{#each EVERY as [v, l] (v)}<option value={v}>{l}</option>{/each}
					</select>
					<input class="input date" aria-label="Charge date for {b.name || 'this one'}" type="date" value={b.date} onchange={(e) => e.currentTarget.value && change(i, { date: e.currentTarget.value })} />
					<button class="btn small ghost icon" aria-label="Delete {b.name || 'this one'}" title="Delete" onclick={() => save(list.filter((_, k) => k !== i))}><Icon name="trash" /></button>
				</li>
			{/each}
		</ul>
	{/if}
	<button class="btn small add" onclick={add}><Icon name="plus" />Add a subscription</button>
</div>

<style>
	.bills,
	ul {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(8em, 10em) auto;
		gap: 6px;
		padding: 8px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}

	/* Name and price on the first line, how often and the date on the second, Delete beside both. */
	li > button {
		grid-row: 1 / 3;
		grid-column: 3;
		align-self: center;
	}

	.every {
		grid-column: 1;
	}

	.date {
		grid-column: 2;
	}

	.price {
		grid-row: 1;
		grid-column: 2;
	}

	.name {
		grid-row: 1;
		grid-column: 1;
	}

	.add {
		align-self: flex-start;
		gap: 6px;
	}

	.bills :global(svg.i) {
		width: 14px;
		height: 14px;
	}
</style>
