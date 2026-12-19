<script lang="ts">
	// The Design tools window (owner's calls, 2026-10-07; one column and two sections, 2026-10-08; rules in
	// designtools.ts): one scrolling column of cards with titles, as Settings, in two sections, each under a big
	// heading: Sizes and fonts (Aspect ratio, px ↔ rem, Type scale, Fonts), Placeholders (Text, Pictures; 2026-10-29) and CSS (Shadow, Gradient, Easing, Animation).
	// What is copied says so for a moment. The font pair is kept. On the whole screen (2026-10-30), the sections and
	// their cards listed down the left; a click brings that card into view.
	import { copyText } from '#lib/copy.js';
	import Studio from '#lib/modules/Studio.svelte';
	import CssTab from '#lib/modules/CssTab.svelte';
	import FontsTab from '#lib/modules/FontsTab.svelte';
	import PlaceholderTab from '#lib/modules/PlaceholderTab.svelte';
	import RatioTab from '#lib/modules/RatioTab.svelte';

	let { values, set }: { values: Record<string, unknown>; set: (key: string, value: string) => void } = $props();
	// Read once: made fresh each time the window opens.
	const stored = (key: string) => values[key];

	const SECTIONS = [
		['Sizes and fonts', ['Aspect ratio', 'px ↔ rem', 'Type scale', 'Fonts']],
		['Placeholders', ['Text', 'Pictures']],
		['CSS', ['Shadow', 'Gradient', 'Easing', 'Animation']]
	] as const;
	let body = $state<HTMLElement>();
	const show = (title: string) => [...(body?.querySelectorAll('h3') ?? [])].find((h) => h.textContent?.trim() === title)?.closest('.card, section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

	let note = $state('');
	async function copy(text: string, what: string) {
		await copyText(text);
		note = `${what} copied`;
		setTimeout(() => note === `${what} copied` && (note = ''), 2000);
	}
</script>

<Studio>
	{#snippet top()}<span class="note" aria-live="polite">{note}</span>{/snippet}
	{#snippet side()}
		<nav class="toc" aria-label="Cards">
			{#each SECTIONS as [section, cards] (section)}
				<span class="group">{section}</span>
				{#each cards as c (c)}<button class="go" onclick={() => show(c)}>{c}</button>{/each}
			{/each}
		</nav>
	{/snippet}
	<div class="body" bind:this={body}>
		<section class="part two" aria-labelledby="dt-sizes">
			<header><h2 id="dt-sizes">Sizes and fonts</h2><p>Ratios, px and rem, a type scale, and two fonts side by side.</p></header>
			<RatioTab {copy} />
			<FontsTab {copy} head={String(stored('head') || 'Playfair Display')} body={String(stored('body') || 'Inter')} onfonts={(h, b) => (set('head', h), set('body', b))} />
		</section>
		<section class="part two" aria-labelledby="dt-place">
			<header><h2 id="dt-place">Placeholders</h2><p>Dummy text and pictures for a layout, before the real ones are ready.</p></header>
			<PlaceholderTab {copy} />
		</section>
		<section class="part" aria-labelledby="dt-css">
			<header><h2 id="dt-css">CSS</h2><p>Shadows, easing curves and animations, copied as CSS or as a prompt for an AI.</p></header>
			<CssTab {copy} />
		</section>
	</div>
</Studio>

<style>
	/* "… copied", in the title row, for a moment. */
	.note {
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	.toc {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.toc .group {
		margin: 12px 0 4px;
	}

	.toc .group:first-child {
		margin-top: 0;
	}

	.go {
		all: unset;
		padding: 6px 10px;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}

	.go:hover {
		background: var(--well);
	}

	.go:focus-visible {
		outline: 2px solid var(--focus);
	}

	/* Two sections, told apart by a big heading and a wide space between them (no lines: DESIGN, Colour). */
	.body {
		flex: 1;
		min-height: 0;
		overflow: auto;
		display: flex;
		flex-direction: column;
		gap: 36px;
	}

	.part {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	/* Sizes and fonts: its four cards two to a row, never three (owner), when each can be at least 420 px wide (2026-10-21), one
	   under the other below that; the heading across both. The CSS section stays one column. */
	.part.two {
		display: grid;
		/* Never more than two: each at least half the width (less the gap), and at least 420 px, else one column. */
		grid-template-columns: repeat(auto-fit, minmax(min(100%, max(420px, calc((100% - 12px) / 2))), 1fr));
		align-items: stretch; /* the two cards in a row as tall as each other */
	}

	.part.two > header {
		grid-column: 1 / -1;
	}

	header {
		display: grid;
		gap: 2px;
		padding: 4px 2px 0;
	}

	h2 {
		margin: 0;
		font-size: calc(22px * var(--text-scale, 1));
		font-weight: 800;
		letter-spacing: -0.01em;
	}

	header p {
		margin: 0;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}
</style>
