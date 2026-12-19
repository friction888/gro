<script lang="ts">
	// Time past, drawn directly: Bars (a label, a slim bar, the percent) or Rings (one inside the other, with a
	// legend), owner's calls 2026-10-03. Every graphic has its number beside it; one colour, the Accent unless
	// set, each ring a step lighter so they tell apart in the legend too.
	import { paint, paintBase, readPaint } from '#lib/modules/paint.js';
	import { iconColourOn } from '#lib/theme.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import Dial from '#lib/modules/Dial.svelte';
	import NestedRings from '#lib/modules/NestedRings.svelte';
	import { percent, SPANS, timePast, type Span } from '#lib/modules/timepast.js';

	type PastConfig = { style?: string; onRing?: boolean; locale?: string; barColour?: string; face?: string } & Partial<Record<Span, boolean>>;
	let { config, size, tile }: ModuleProps<PastConfig> = $props();

	let now = $state(new Date());
	$effect(() => {
		const t = setInterval(() => (now = new Date()), 30_000);
		return () => clearInterval(t);
	});

	const WORDS: Record<string, Record<Span, string>> = {
		'en-GB': { day: 'Day', week: 'Week', month: 'Month', year: 'Year' },
		'sv-SE': { day: 'Dag', week: 'Vecka', month: 'Månad', year: 'År' }
	};
	const words = $derived(WORDS[config.locale ?? 'en-GB'] ?? WORDS['en-GB']!);
	const past = $derived(timePast(now));
	// Rings by default (owner's call, 2026-10-03); Bars set up before then stay Bars.
	const rings = $derived(config.style !== 'bars');
	// Text on the rings: each ring's name and percent along its curve, so no legend; the rings at full colour.
	const onRing = $derived(rings && !!config.onRing);
	const shown = $derived(SPANS.filter((s) => config[s] !== false).map((s, i) => ({ span: s, label: words[s], pct: percent(past[s]), shade: onRing ? 1 : 1 - i * 0.2 })));
	const colour = $derived(paint(config.barColour, 'var(--tile-accent, currentColor)', tile?.roles));

	// Bars: text grows with the room each row has.
	const text = $derived(Math.max(10, Math.min(16, (size.height / Math.max(1, shown.length)) * 0.32, size.width * 0.07)));
	// Rings: beside the legend on a wide tile, above it on a tall one.
	const wide = $derived(size.width > size.height * 1.3);
	const onAccent = $derived(tile ? iconColourOn(paintBase(config.barColour, tile.accent, tile.roles) || tile.accent) : '#fff');
	// Accent on Mixed (owner, 2026-11-18): every other ring or bar in the second accent, while the colour is Auto.
	const auto2 = $derived(!readPaint(config.barColour).pick);
	const colour2 = $derived(auto2 ? 'var(--tile-accent-2, var(--tile-accent, currentColor))' : colour);
	const onAccent2 = $derived(auto2 && tile ? iconColourOn(tile.accent2) : onAccent);
	/** 1 × 1 (owner, 2026-10-16): one ring, the span picked in Edit (`face`); a click grows them all out (ModuleView). */
	const tiny = $derived(size.w <= 2 && size.h <= 2);
	const faceSpan = $derived((SPANS as readonly string[]).includes(config.face ?? '') ? (config.face as Span) : 'day');
</script>

{#if tiny}
	<Dial pct={percent(past[faceSpan])} label={words[faceSpan]} {colour} />
{:else}
<div class="past" style:--fill={colour} style:font-size="{text}px">
	{#if rings}
		<div class="rings" class:wide={wide && !onRing}>
			<div class="art"><NestedRings items={shown} {onRing} {colour} {onAccent} {colour2} {onAccent2} /></div>
			{#if !onRing}<ul class="legend" aria-hidden="true">
				{#each shown as s (s.span)}
					<li><i style:opacity={s.shade}></i><span class="label">{s.label}</span><span class="pct">{s.pct}%</span></li>
				{/each}
			</ul>{/if}
		</div>
	{:else}
		<ul class="bars">
			{#each shown as s (s.span)}
				<li>
					<span class="label">{s.label}</span>
					<span class="bar" role="meter" aria-label={s.label} aria-valuenow={s.pct} aria-valuemin="0" aria-valuemax="100"><b style:width="{s.pct}%"></b></span>
					<span class="pct">{s.pct}%</span>
				</li>
			{/each}
		</ul>
	{/if}
</div>

{/if}
<style>
	.past {
		height: 100%;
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
		font-size: 0.8em;
		white-space: nowrap;
	}

	.pct {
		font-weight: 700;
		text-align: right;
	}

	/* Bars: three columns, the bar taking the room left. */
	.bars {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 0.7em 0.8em;
	}

	.bars li {
		display: contents;
	}

	.bar {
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

	/* Rings: the circles as big as the room allows, the legend under them or beside them. */
	.rings {
		height: 100%;
		min-height: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.6em;
	}

	.rings.wide {
		flex-direction: row;
		gap: 1.2em;
	}

	/* The rings take the room the legend leaves. */
	.art {
		flex: 1 1 auto;
		align-self: stretch;
		min-height: 0;
		min-width: 0;
	}

	.wide .art {
		align-self: stretch;
	}

	.legend {
		display: grid;
		grid-template-columns: auto auto auto;
		align-items: center;
		gap: 0.3em 0.6em;
	}

	.rings:not(.wide) .legend {
		grid-template-columns: repeat(2, auto auto auto);
	}

	.legend li {
		display: contents;
	}

	.legend i {
		width: 0.6em;
		height: 0.6em;
		border-radius: 50%;
		background: var(--fill);
	}
</style>
