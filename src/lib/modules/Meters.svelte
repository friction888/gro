<script lang="ts">
	// Meters for the monitor modules (owner's calls, 2026-10-04/05): each a label, a share 0 to 100 and a value in
	// words, shown as Circles (side by side, the share inside, the value under), Bars (the label and value, the
	// bar under them) or Rings (one inside the other, the label and share along each, as in Time past). Laid
	// out by the tile's own size.
	import NestedRings from '#lib/modules/NestedRings.svelte';

	type Meter = { label: string; pct: number; value: string };
	let { meters, look = 'circles', colour, onAccent, colour2 = colour, onAccent2 = onAccent }: { meters: Meter[]; look?: 'circles' | 'bars' | 'rings'; colour: string; onAccent: string; colour2?: string; onAccent2?: string } = $props();
</script>

<div class="room" style:--fill={colour} style:--fill-2={colour2} style:--n={meters.length}>
	{#if look === 'rings'}
		<NestedRings items={meters} {colour} {onAccent} {colour2} {onAccent2} />
	{:else if look === 'circles'}
		<ul class="rings">
			{#each meters as m, i (m.label)}
				<li class:two={i % 2} role="meter" aria-label={m.label} aria-valuenow={Math.round(m.pct)} aria-valuemin="0" aria-valuemax="100" aria-valuetext={m.value}>
					<div class="ring">
						<svg viewBox="0 0 100 100" aria-hidden="true">
							<circle class="track" cx="50" cy="50" r="43" />
							<circle class="arc" cx="50" cy="50" r="43" pathLength="100" stroke-dasharray="{Math.min(100, m.pct)} 100" />
						</svg>
						<span class="pct">{Math.round(m.pct)}<small>%</small></span>
					</div>
					<span class="label">{m.label}</span>
					<span class="value">{m.value}</span>
				</li>
			{/each}
		</ul>
	{:else}
		<ul class="bars">
			{#each meters as m, i (m.label)}
				<li class:two={i % 2} role="meter" aria-label={m.label} aria-valuenow={Math.round(m.pct)} aria-valuemin="0" aria-valuemax="100" aria-valuetext={m.value}>
					<span class="label">{m.label}</span>
					<span class="value">{m.value}</span>
					<span class="bar"><b style:width="{Math.min(100, m.pct)}%"></b></span>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.room {
		height: 100%;
		container-type: size;
		display: grid;
		align-items: center;
		font-variant-numeric: tabular-nums;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.label {
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.08em;
		font-size: max(10px, 0.78em); /* never under 10 px (UI review #8) */
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.value {
		max-width: 100%;
		font-weight: 700;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis; /* each one within its own share of the width (sizes check, 2026-10-27) */
	}

	/* Rings side by side, each as big as its share of the width (or the height) allows. */
	.rings {
		--s: min(calc(100cqw / var(--n)), 62cqh);
		display: flex;
		justify-content: space-around;
		align-items: center;
		font-size: max(10px, calc(var(--s) * 0.11));
	}

	.rings li {
		flex: 1 1 0;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15em;
	}

	.ring {
		position: relative;
		width: calc(var(--s) * 0.78);
		height: calc(var(--s) * 0.78);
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

	.two .arc {
		stroke: var(--fill-2);
	}

	.pct {
		font-size: 1.6em;
		font-weight: 800;
		letter-spacing: -0.03em;
	}

	.pct small {
		font-size: 0.55em;
		color: var(--muted);
	}

	/* Bars: the label and the value on one line, the bar the whole width under them. */
	.bars {
		display: flex;
		flex-direction: column;
		gap: 0.8em;
		font-size: max(10px, min(16px, calc(100cqh / var(--n) * 0.28), 6cqw));
	}

	.bars li {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: baseline;
		gap: 0.3em 0.8em;
	}

	.bar {
		grid-column: 1 / -1;
		height: 0.5em;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 12%, transparent);
		overflow: hidden;
	}

	.bar b {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--fill);
	}

	.two .bar b {
		background: var(--fill-2);
	}
</style>
