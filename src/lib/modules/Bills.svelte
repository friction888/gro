<script lang="ts">
	// Subscriptions and bills, drawn directly (owner's calls, 2026-10-07; rules in bills.ts): what they all cost
	// a month, big, and a year, small; then the next charges, as many as fit, those within three days in the
	// tile's accent colour. Entered in Modules.
	import Empty from '#lib/modules/Empty.svelte';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { money, readBills, totals, upcoming, when } from '#lib/modules/bills.js';

	let { config, size }: ModuleProps<{ bills?: string; currency?: string }> = $props();
	const currency = $derived(config.currency || 'SEK');
	const bills = $derived(readBills(config.bills));
	// The day changes at midnight while the page is open: looked at again every ten minutes.
	let now = $state(new Date());
	$effect(() => {
		const t = setInterval(() => (now = new Date()), 10 * 60_000);
		return () => clearInterval(t);
	});
	const sum = $derived(totals(bills));
	const next = $derived(upcoming(bills, now));
	// Rows that fit under the total (about 22 px each).
	const rows = $derived(Math.max(0, Math.floor((size.height - 92) / 22)));
</script>

<div class="room">
	{#if bills.length}
		<div class="total">
			<span class="month">{money(sum.month, currency, true)}<small>{' / month'}</small></span>
			<span class="year">{money(sum.year, currency, true)} a year · {bills.length} {bills.length === 1 ? 'subscription' : 'subscriptions'}</span>
		</div>
		{#if rows}
			<ul aria-label="Next charges">
				{#each next.slice(0, rows) as b, i (i)}
					<li class:soon={b.days <= 3}>
						<span class="name">{b.name || 'Unnamed'}</span>
						<span class="when">{when(b.days, b.on)}</span>
						<span class="price">{money(b.price, currency)}</span>
					</li>
				{/each}
			</ul>
		{/if}
	{:else}
		<Empty icon="repeat" text="Add your subscriptions and bills in Edit." />
	{/if}
</div>

<style>
	.room {
		container-type: inline-size;
		height: 100%;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 10px;
		min-width: 0;
	}

	.total {
		display: grid;
		gap: 2px;
	}

	.month {
		/* Smaller on a narrow tile, so the total always fits. */
		font-size: min(calc(26px * var(--text-scale, 1)), 13cqw);
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.month small {
		font-size: 0.5em;
		font-weight: 600;
		color: var(--muted);
	}

	.year {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.year,

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 4px;
	}

	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		gap: 10px;
		font-size: calc(13px * var(--text-scale, 1));
		line-height: 18px;
	}

	.name {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.when {
		color: var(--muted);
	}

	.price {
		font-variant-numeric: tabular-nums;
		text-align: right;
	}

	.soon .when {
		color: var(--tile-accent, currentColor);
		font-weight: 700;
	}
</style>
