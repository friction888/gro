<script lang="ts">
	// Rings inside rings (owner's calls, 2026-10-03/05), shared by Time past and the monitors' Rings look: one
	// ring per item, the first outermost, filled clockwise from the top. `onRing`: each item's name and percent
	// written along its ring, switching to a colour that reads on the fill where the ring is filled. As big as
	// the box it is put in allows.
	type Ring = { label: string; pct: number; shade?: number };
	// `colour2`/`onAccent2`: every other ring (the Accent's Mixed, owner 2026-11-18); the same as the first unless given.
	let { items, onRing = true, colour, onAccent, colour2 = colour, onAccent2 = onAccent }: { items: Ring[]; onRing?: boolean; colour: string; onAccent: string; colour2?: string; onAccent2?: string } = $props();
	const uid = $props.id();

	const stroke = $derived(onRing ? (items.length > 3 ? 9 : 11) : items.length > 3 ? 7 : 9);
	const r = (i: number) => 50 - stroke / 2 - 0.5 - i * (stroke + (onRing ? 1.5 : 3));
	// A circle as a path from the top, clockwise (the svg is turned a quarter, so it starts at the right here).
	const circlePath = (radius: number) => `M ${50 + radius} 50 A ${radius} ${radius} 0 1 1 ${50 - radius} 50 A ${radius} ${radius} 0 1 1 ${50 + radius} 50`;
	const fill = (pct: number) => Math.min(100, Math.max(0, pct));
</script>

<div class="box" style:--fill={colour} style:--fill-2={colour2}>
	<svg viewBox="0 0 100 100" role="img" aria-label={items.map((s) => `${s.label} ${Math.round(s.pct)}%`).join(', ')}>
		{#each items as s, i (s.label)}
			<circle class="track" cx="50" cy="50" r={r(i)} stroke-width={stroke} />
			<circle class="arc" class:two={i % 2} cx="50" cy="50" r={r(i)} stroke-width={stroke} pathLength="100" stroke-dasharray="{fill(s.pct)} 100" opacity={s.shade ?? 1} />
			{#if onRing}
				<path id="{uid}-p{i}" d={circlePath(r(i))} fill="none" />
				<mask id="{uid}-m{i}" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
					<circle cx="50" cy="50" r={r(i)} fill="none" stroke="#fff" stroke-width={stroke} pathLength="100" stroke-dasharray="{fill(s.pct)} 100" />
				</mask>
				{#each [false, true] as over (over)}
					<text class="on-ring" font-size={stroke * 0.58} fill={over ? (i % 2 ? onAccent2 : onAccent) : 'currentColor'} mask={over ? `url(#${uid}-m${i})` : undefined} aria-hidden="true"
						><textPath href="#{uid}-p{i}" startOffset="1.2%">{s.label.toUpperCase()} {Math.round(s.pct)}%</textPath></text
					>
				{/each}
			{/if}
		{/each}
	</svg>
</div>

<style>
	.box {
		width: 100%;
		height: 100%;
		min-height: 0;
		container-type: size;
		display: grid;
		place-items: center;
	}

	svg {
		width: min(100cqw, 100cqh);
		height: min(100cqw, 100cqh);
		transform: rotate(-90deg);
	}

	circle {
		fill: none;
		stroke-linecap: round;
	}

	.track {
		stroke: color-mix(in srgb, currentColor 12%, transparent);
	}

	.arc {
		stroke: var(--fill);
	}

	.arc.two {
		stroke: var(--fill-2);
	}

	.on-ring {
		font-weight: 800;
		letter-spacing: 0.06em;
		dominant-baseline: central;
	}
</style>
