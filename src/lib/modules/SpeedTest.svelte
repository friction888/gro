<script lang="ts">
	// Speed test (owner, 2026-11-02; rules in speedtest.ts): the latest test from Speedtest Tracker (download and upload
	// big, ping, when, the server) and the last day, week or month as a chart (download in the accent, upload fainter,
	// failed tests as red ticks under it), with the averages. Read on gro's server (/api/speedtest) every 5 minutes
	// while the page is shown. A short tile shows the numbers alone.
	import Empty from '#lib/modules/Empty.svelte';
	import { poll } from '#lib/modules/poll.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { ago } from '#lib/modules/feeds.js';
	import { averages, chart, speed, type SpeedInfo } from '#lib/modules/speedtest.js';

	type Config = { connection?: string; days?: string };
	let { config, size }: ModuleProps<Config> = $props();
	let info = $state<SpeedInfo | null>(null);
	let problem = $state('');
	let now = $state(Date.now());
	const days = $derived(Math.max(1, Math.min(30, Number(config.days) || 7)));
	async function load(id: string, d: number) {
		const res = await fetch(`/api/speedtest?c=${encodeURIComponent(id)}&days=${d}`).catch(() => null);
		if (!res?.ok) return void (problem = (await res?.json().catch(() => null))?.message ?? 'gro could not be reached.');
		[info, problem, now] = [await res.json(), '', Date.now()];
	}
	$effect(() => {
		const [id, d] = [config.connection ?? '', days];
		[info, problem] = [null, ''];
		if (!id) return void (problem = 'Pick a Speedtest Tracker connection in Edit.');
		return poll(() => load(id, d), 5 * 60_000);
	});
	const W = 300;
	const H = 100;
	const from = $derived(now - days * 86_400_000);
	const lines = $derived(info ? chart(info.history, from, now, W, H) : null);
	const avg = $derived(info ? averages(info.history) : null);
	const tall = $derived((size?.height ?? 0) >= 200);
	const span = $derived(days === 1 ? 'day' : days === 7 ? 'week' : `${days} days`);
</script>

{#if info?.latest}
	{@const l = info.latest}
	<div class="speed">
		<div class="now">
			<span class="big" title="Download"><span class="arrow">↓</span>{speed(l.ok ? l.down : 0)}</span>
			<span class="big up" title="Upload"><span class="arrow">↑</span>{speed(l.ok ? l.up : 0)}</span>
		</div>
		<p class="meta">{l.ok ? `Ping ${l.ping} ms · ` : 'Failed · '}{ago(l.at, now)}{l.server ? ` · ${l.server}` : ''}</p>
		{#if tall && lines}
			<svg class="chart" viewBox="0 -4 {W} {H + 12}" preserveAspectRatio="none" role="img" aria-label="The last {span}">
				<path class="upline" d={lines.up} vector-effect="non-scaling-stroke" />
				<path class="downline" d={lines.down} vector-effect="non-scaling-stroke" />
				{#each lines.failed as x, i (i)}<rect class="fail" x={x - 1} y={H + 3} width="2" height="5" />{/each}
			</svg>
			{#if avg}<p class="meta">The last {span}: on average ↓ {speed(avg.down)} ↑ {speed(avg.up)}, ping {avg.ping} ms</p>{/if}
		{/if}
	</div>
{:else if info}
	<Empty icon="activity" text="Speedtest Tracker has no test yet." />
{:else}
	<Empty icon="activity" text={problem || 'Asking Speedtest Tracker…'} />
{/if}

<style>
	.speed {
		box-sizing: border-box;
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 0.4em;
		container-type: inline-size;
	}

	.now {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.8em;
	}

	.big {
		font-size: clamp(18px, 11cqw, 44px);
		font-weight: 800;
		line-height: 1.05;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.big.up {
		font-size: clamp(14px, 7cqw, 28px);
		color: var(--muted);
	}

	.arrow {
		margin-right: 0.1em;
		color: var(--tile-accent, currentColor);
	}

	.meta {
		margin: 0;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--muted);
	}

	.chart {
		flex: 1;
		min-height: 0;
		width: 100%;
	}

	.chart path {
		fill: none;
		stroke-width: 2;
		stroke-linejoin: round;
	}

	.downline {
		stroke: var(--tile-accent, currentColor);
	}

	.upline {
		stroke: color-mix(in srgb, currentColor 40%, transparent);
	}

	.fail {
		fill: var(--status-down);
	}
</style>
