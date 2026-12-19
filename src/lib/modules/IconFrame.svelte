<svelte:options namespace="svg" />

<script lang="ts">
	// The icon's square on a drawing's canvas (owner, 2026-11-16; IconMaker.svelte): what is outside it dimmed, the square
	// outlined in the accent, in the canvas's own units (`view`: its viewBox). Never in the way of drawing.
	let { box, view }: { box: [number, number, number]; view: [number, number, number, number] } = $props();
	const [x, y, s] = $derived(box);
	const [vx, vy, vw, vh] = $derived(view);
	// The outline drawn twice as wide and clipped to the square: only its inner half shows, so a square at the canvas's
	// edge keeps its whole outline (it was cut off at the top; owner's list, 2026-11-23).
	const clip = $props.id();
</script>

<g class="iconframe" aria-hidden="true">
	<path d="M{vx} {vy}h{vw}v{vh}h{-vw}Z M{x} {y}v{s}h{s}v{-s}Z" fill-rule="evenodd" />
	<clipPath id={clip}><rect {x} {y} width={s} height={s} rx={s * 0.18} /></clipPath>
	<rect class="edge" {x} {y} width={s} height={s} rx={s * 0.18} clip-path="url(#{clip})" />
</g>

<style>
	.iconframe {
		pointer-events: none;
	}

	path {
		fill: rgb(0 0 0 / 0.35);
	}

	.edge {
		fill: none;
		stroke: var(--accent);
		stroke-width: 4;
		vector-effect: non-scaling-stroke;
	}
</style>
