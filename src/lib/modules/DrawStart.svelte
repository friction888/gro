<script lang="ts">
	// draw's start screen (owner, 2026-11-16; rules in drawstart.ts; mockup docs/mockups/draw-start.png): what to make,
	// in two groups as the mode menu, and what is made so far to go back to. Shown while nothing is made, and from New.
	import type { IconName } from '#lib/Icon.svelte';
	import StartScreen from '#lib/modules/StartScreen.svelte';
	import { MODES, RAINBOW, type Mode } from '#lib/modules/draw.js';
	import { madeLately, startNew } from '#lib/modules/drawstart.js';
	import { freeSvg, PAPER, readFree } from '#lib/modules/free.js';
	import { pixelSvg, readPixels } from '#lib/modules/pixel.js';
	import { readDrawings, toSvg } from '#lib/modules/sketch.js';

	let { values, onpick, onback }: { values: Record<string, unknown>; onpick: (patch: Record<string, unknown>) => void; onback?: () => void } = $props();
	const ICONS: Record<Mode, IconName> = { free: 'pencil', pixel: 'pixels', grid: 'shapes', print: 'halftone', poster: 'image' };
	const NAMES: Partial<Record<Mode, string>> = { pixel: 'Pixel art', print: 'Print effect' };
	// Each kind's icon in gro's palette (owner, 2026-11-17; gro's colours 2026-11-18): Sketch all of them, the others a
	// colour a part (Poster's frame all of them), in the order of each icon's parts.
	const [TURQUOISE, GREEN, YELLOW, MUSTARD, PINK, PURPLE] = RAINBOW as [string, string, string, string, string, string];
	const COLOURS: Partial<Record<Mode, (string | null)[]>> = {
		pixel: [PINK, GREEN],
		grid: [PURPLE, YELLOW, MUSTARD],
		print: [PINK, MUSTARD, YELLOW, GREEN, TURQUOISE, PURPLE],
		poster: [null, YELLOW, GREEN] // the frame, the sun, the hill
	};
	const made = $derived(madeLately(values).slice(0, 12));
	const thumb = (mode: 'free' | 'pixel' | 'grid', at: number) => {
		if (mode === 'free') {
			const d = readFree(values.free)[at]!;
			return { view: `0 0 ${d.w} ${d.h}`, svg: freeSvg(d, d.photo, `s${at}-`), crisp: false };
		}
		if (mode === 'pixel') {
			const a = readPixels(values.pixels)[at]!;
			return { view: `0 0 ${a.w} ${a.h}`, svg: pixelSvg(a), crisp: true };
		}
		const d = readDrawings(values.drawings)[at]!;
		return { view: `0 0 ${d.cols} ${d.rows}`, svg: toSvg(d).replace(/^<svg[^>]*>|<\/svg>$/g, ''), crisp: false };
	};
	const label = (m: Mode) => MODES.find(([x]) => x === m)![1];
	const GROUPS = ['Draw', 'Print'].map((name) => ({ name, kinds: MODES.filter((x) => x[3] === name).map(([m, , about]) => ({ id: m, icon: ICONS[m], name: NAMES[m] ?? label(m), about, colours: COLOURS[m] })) }));
	const go = (m: 'free' | 'pixel' | 'grid', at: number) => onpick({ mode: m, [{ free: 'freeAt', pixel: 'pixelAt', grid: 'at' }[m]]: String(at) });
</script>

<StartScreen groups={GROUPS} hint="Pick one. Any drawing can become a bookmark icon: turn on Icon at the top." onpick={(m) => onpick(startNew(values, m as Mode))} {onback}>
	{#if made.length}
		<h4 class="lately">Made lately</h4>
		<div class="made">
			{#each made as { mode, at } (mode + at)}
				{@const t = thumb(mode, at)}
				<button class="one" onclick={() => go(mode, at)} aria-label="{label(mode)} {at + 1}">
					<svg viewBox={t.view} style:background={PAPER} preserveAspectRatio="xMidYMid meet" shape-rendering={t.crisp ? 'crispEdges' : undefined} aria-hidden="true">{@html t.svg}</svg>
					<span>{label(mode)} {at + 1}</span>
				</button>
			{/each}
		</div>
	{/if}
</StartScreen>

<style>
	.lately {
		margin: 10px 0 0;
	}

	.made {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
		gap: 12px;
	}

	.one svg {
		width: 100%;
		height: 110px;
		margin-bottom: 6px;
	}

	.one span {
		padding: 0 12px;
		font-size: calc(12px * var(--text-scale, 1));
	}
</style>
