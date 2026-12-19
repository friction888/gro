<script lang="ts">
	// Design tools → Ratio & scale (owner, 2026-10-07): an aspect ratio from a width and height (and the other side
	// for a new width), px ↔ rem both ways, and a type scale from a base size, copied as CSS variables.
	import Icon from '#lib/Icon.svelte';
	import { fitSide, RATIOS, ratioOf, SCALES, scaleCss, toPx, toRem, typeScale } from '#lib/modules/designtools.js';

	let { copy }: { copy: (text: string, what: string) => void } = $props();

	let w = $state(1920);
	let h = $state(1080);
	let fitW = $state(1280);
	const r = $derived(ratioOf(w, h));

	let root = $state(16);
	let px = $state(24);
	let rem = $state(1.5);

	let base = $state(16);
	let scale = $state(1.25);
	const steps = $derived(typeScale(base, scale, root));
	const num = (e: Event) => Number((e.currentTarget as HTMLInputElement).value);
</script>

<section class="card">
	<h3>Aspect ratio</h3>
	<div class="row">
		<label class="pair"><span class="caption">Width</span><input class="input n" type="number" min="1" aria-label="Width" bind:value={w} /></label>
		<span class="x">×</span>
		<label class="pair"><span class="caption">Height</span><input class="input n" type="number" min="1" aria-label="Height" bind:value={h} /></label>
		<output class="big" aria-label="Ratio">{r ? `${r.a}:${r.b}` : '–'}</output>
		{#if r}<span class="muted">{r.decimal}</span>{/if}
	</div>
	<div class="chips" role="group" aria-label="Ready ratios">
		{#each RATIOS as [name, k] (name)}<button class="chip" aria-pressed={!!r && Math.abs(r.decimal - +k.toFixed(3)) < 0.002} onclick={() => (h = Math.round(w / k))}>{name}</button>{/each}
	</div>
	{#if r}
		<div class="row">
			<span class="muted">At this ratio, a width of</span>
			<input class="input n" type="number" min="1" aria-label="New width" bind:value={fitW} />
			<span class="muted">is</span>
			<output class="mid" aria-label="New height">{fitSide(w / h, fitW, true)}</output>
			<span class="muted">high.</span>
		</div>
	{/if}
</section>

<section class="card">
	<h3>px ↔ rem</h3>
	<div class="row">
		<label class="pair"><span class="caption">px</span><input class="input n" type="number" aria-label="Pixels" value={px} oninput={(e) => ((px = num(e)), (rem = toRem(px, root)))} /></label>
		<span class="x">=</span>
		<label class="pair"><span class="caption">rem</span><input class="input n" type="number" step="0.0625" aria-label="Rem" value={rem} oninput={(e) => ((rem = num(e)), (px = toPx(rem, root)))} /></label>
		<span class="gap"></span>
		<label class="pair"><span class="caption">Root size</span><input class="input n small" type="number" min="1" aria-label="Root size in px" value={root} oninput={(e) => ((root = num(e) || 16), (rem = toRem(px, root)))} /></label>
	</div>
</section>

<section class="card">
	<h3>Type scale</h3>
	<div class="row">
		<label class="pair"><span class="caption">Base</span><input class="input n small" type="number" min="4" aria-label="Base size in px" bind:value={base} /></label>
		<select class="input fit" aria-label="Scale" bind:value={scale}>
			{#each SCALES as [name, k] (name)}<option value={k}>{name} ({k})</option>{/each}
		</select>
		<button class="btn small" onclick={() => copy(scaleCss(steps), 'Type scale CSS')}><Icon name="copy" />Copy CSS</button>
	</div>
	<ul class="scale" aria-label="Type scale">
		{#each [...steps].reverse() as s (s.step)}
			<li class:base={s.step === 0}>
				<span class="step">{s.step > 0 ? `+${s.step}` : s.step}</span>
				<span class="sample" style:font-size="{s.px}px">Grow something</span>
				<span class="size">{s.px}px · {s.rem}rem</span>
			</li>
		{/each}
	</ul>
</section>

<style>
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.pair {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.n {
		width: 6.5em;
	}

	.n.small {
		width: 4.5em;
	}

	.fit {
		width: auto;
	}

	.x,
	.muted {
		color: var(--page-muted);
		font-size: calc(12px * var(--text-scale, 1));
	}

	.big {
		margin-left: 8px;
		font-size: calc(22px * var(--text-scale, 1));
		font-weight: 800;
	}

	.mid {
		font-weight: 700;
	}

	.gap {
		flex: 1;
	}

	/* Ready-made picks, quick to try (owner, 2026-10-08), as Palettes' filters. */
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.chip {
		all: unset;
		padding: 4px 10px;
		border-radius: 999px;
		background: var(--well);
		color: var(--page-muted);
		font-size: calc(12px * var(--text-scale, 1));
		cursor: pointer;
	}

	.chip[aria-pressed='true'] {
		background: var(--text);
		color: var(--base);
		font-weight: 700;
	}

	.chip:focus-visible {
		outline: 2px solid var(--focus);
	}

	.btn :global(svg.i) {
		width: 14px;
		height: 14px;
	}

	.scale {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 2px;
	}

	.scale li {
		display: grid;
		grid-template-columns: 2.2em minmax(0, 1fr) auto;
		align-items: baseline;
		gap: 10px;
		padding: 4px 8px;
		border-radius: var(--radius-sm);
	}

	.scale li.base {
		background: var(--well);
	}

	.step,
	.size {
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--page-muted);
		font-variant-numeric: tabular-nums;
	}

	.sample {
		line-height: 1.15;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
