<script lang="ts">
	// One value as a ring with its number in the middle and its name under it: the 1 × 1 face of System Monitor,
	// Disk Monitor and Time past (owner, 2026-10-16). Sized by its tile (container units).
	let { pct, label, colour = 'var(--tile-accent, currentColor)' }: { pct: number; label: string; colour?: string } = $props();
	const p = $derived(Math.max(0, Math.min(100, pct)));
	const R = 42;
	const C = 2 * Math.PI * R;
</script>

<div class="dial" role="img" aria-label="{label} {Math.round(p)}%">
	<svg viewBox="0 0 100 100" aria-hidden="true">
		<circle class="bg" cx="50" cy="50" r={R} />
		<circle class="fg" cx="50" cy="50" r={R} style:stroke={colour} stroke-dasharray="{(p / 100) * C} {C}" />
	</svg>
	<span class="pct">{Math.round(p)}<small>%</small></span>
	<span class="label">{label}</span>
</div>

<style>
	.dial {
		position: relative;
		height: 100%;
		display: grid;
		place-items: center;
		container-type: size;
	}

	svg {
		position: absolute;
		width: 92cqmin;
		height: 92cqmin;
		transform: rotate(-90deg);
	}

	circle {
		fill: none;
		stroke-width: 8;
		stroke-linecap: round;
	}

	.bg {
		stroke: color-mix(in srgb, currentColor 14%, transparent);
	}

	.pct {
		font-size: 24cqmin;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		transform: translateY(-8%);
	}

	.pct small {
		font-size: 0.5em;
		font-weight: 600;
	}

	.label {
		position: absolute;
		top: 62%;
		max-width: 60cqmin;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: max(10px, 10cqmin); /* never under 10 px (UI review #8) */
		color: var(--muted);
	}

	/* Too small for a readable label: the ring and its share alone (the name is in its label for screen readers). */
	@container (max-width: 55px) {
		.label {
			display: none;
		}
	}
</style>
