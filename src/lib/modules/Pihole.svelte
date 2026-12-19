<script lang="ts">
	// Pi-hole, drawn directly (owner's call, 2026-10-04): today's share of blocked queries as a ring, and the
	// numbers beside it (queries, blocked, domains on the blocklist), with blocking On or Off. From one of the
	// owner's connections, read on gro's server (/api/pihole) every 30 seconds. Laid out by the tile's shape:
	// the ring above the numbers on a square or tall tile, beside them on a wide one.
	import Empty from '#lib/modules/Empty.svelte';
	import { poll } from '#lib/modules/poll.js';
	import { paint } from '#lib/modules/paint.js';
	import type { ModuleProps } from '#lib/modules/contract.js';

	type PiholeConfig = { connection?: string; locale?: string; ringColour?: string };
	type Stats = { total: number; blocked: number; percent: number; domains: number; enabled: boolean };
	let { config, tile }: ModuleProps<PiholeConfig> = $props();

	const sv = $derived(config.locale === 'sv-SE');
	const colour = $derived(paint(config.ringColour, 'var(--tile-accent, currentColor)', tile?.roles));
	let stats = $state<Stats | null>(null);
	let problem = $state('');

	$effect(() => {
		const id = config.connection ?? '';
		[stats, problem] = [null, ''];
		if (!id) return void (problem = sv ? 'Välj en Pi-hole i Edit.' : 'Pick a Pi-hole in Edit.');
		const load = async () => {
			const res = await fetch(`/api/pihole?c=${encodeURIComponent(id)}`).catch(() => null);
			if (res?.ok) [stats, problem] = [await res.json(), ''];
			else problem = (await res?.json().catch(() => null))?.message ?? 'gro could not be reached.';
		};
		return poll(load, 30_000);
	});

	const num = (n: number) => n.toLocaleString(config.locale ?? 'en-GB');
	const rows = $derived(
		stats
			? [
					[sv ? 'Frågor' : 'Queries', num(stats.total)],
					[sv ? 'Blockerade' : 'Blocked', num(stats.blocked)],
					[sv ? 'Blocklista' : 'Blocklist', num(stats.domains)]
				]
			: []
	);
</script>

<div class="room">
	{#if stats}
		<div class="pi" style:--fill={colour}>
			<div class="ring" role="img" aria-label="{Math.round(stats.percent)}% {sv ? 'blockerade' : 'blocked'}">
				<svg viewBox="0 0 100 100" aria-hidden="true">
					<circle class="track" cx="50" cy="50" r="44" />
					<circle class="arc" cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="{Math.min(100, stats.percent)} 100" />
				</svg>
				<div class="pct">{stats.percent.toFixed(stats.percent < 10 ? 1 : 0)}<small>%</small></div>
			</div>
			<dl class="nums">
				{#each rows as [label, value] (label)}<div><dt>{label}</dt><dd>{value}</dd></div>{/each}
				<div class="state" class:off={!stats.enabled}><dt>{sv ? 'Blockering' : 'Blocking'}</dt><dd><i></i>{stats.enabled ? (sv ? 'På' : 'On') : sv ? 'Av' : 'Off'}</dd></div>
			</dl>
		</div>
	{:else if problem}
		<Empty icon="shield" text={problem} />
	{/if}
</div>

<style>
	.room {
		height: 100%;
		container-type: size;
		display: grid;
		place-items: center;
	}

	/* Square or tall: the ring above, the numbers under it. */
	.pi {
		--s: min(100cqw, 100cqh);
		display: grid;
		justify-items: center;
		gap: calc(var(--s) * 0.05);
		font-variant-numeric: tabular-nums;
	}

	.ring {
		position: relative;
		width: calc(var(--s) * 0.5);
		height: calc(var(--s) * 0.5);
		display: grid;
		place-items: center;
	}

	svg {
		position: absolute;
		inset: 0;
		transform: rotate(-90deg);
	}

	circle {
		fill: none;
		stroke-width: 9;
		stroke-linecap: round;
	}

	.track {
		stroke: color-mix(in srgb, currentColor 12%, transparent);
	}

	.arc {
		stroke: var(--fill);
	}

	.pct {
		font-size: calc(var(--s) * 0.13);
		font-weight: 800;
		letter-spacing: -0.03em;
	}

	.pct small {
		font-size: 0.55em;
		font-weight: 700;
		color: var(--muted);
	}

	.nums {
		margin: 0;
		display: grid;
		grid-template-columns: auto auto;
		gap: calc(var(--s) * 0.015) calc(var(--s) * 0.06);
		font-size: calc(var(--s) * 0.065);
	}

	.nums div {
		display: contents;
	}

	dt {
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.08em;
		font-size: 0.8em;
		align-self: center;
	}

	dd {
		margin: 0;
		font-weight: 700;
		text-align: right;
	}

	.state i {
		display: inline-block;
		width: 0.5em;
		height: 0.5em;
		margin-right: 0.35em;
		border-radius: 50%;
		background: var(--status-up);
		vertical-align: 0.1em;
	}

	.state.off i {
		background: var(--status-down);
	}

	/* Wide: the ring on the left, the numbers beside it, sized by the height. */
	@container (aspect-ratio > 1.3) {
		.pi {
			--s: min(100cqh, 70cqw);
			grid-auto-flow: column;
			align-items: center;
			gap: calc(var(--s) * 0.12);
		}

		.ring {
			width: calc(var(--s) * 0.8);
			height: calc(var(--s) * 0.8);
		}

		.pct {
			font-size: calc(var(--s) * 0.2);
		}

		.nums {
			font-size: calc(var(--s) * 0.1);
		}
	}

</style>
