<script lang="ts">
	// Around every module: the settings each module has of its own (docs/DECISIONS.md, Module settings).
	// The header strip is also a handle to grab the module by, which is what notes and folders need.
	// Colours, border and corners are drawn by the shape layer underneath; this part is the header, the
	// space around the content, and the module's own text colours.
	import type { Snippet } from 'svelte';
	import type { ModuleLook } from '#lib/schema.js';
	import { ROUND_MAX, type TileLook } from '#lib/theme.js';

	/** The name, when shown, is a band for every module (a Note's look since 2026-10-01; every module's, owner,
	 *  2026-10-14): centred on a band a little brighter than the tile, an Accent line under it, 18 px. */
	let { look, name, tile, children }: { look: ModuleLook; name: string; tile: TileLook; children: Snippet<[Room]> } = $props();
	/** The room the content really has, in px: the tile less its name band and edges (sizes check, 2026-10-27: modules
	 *  sized themselves to the whole tile and spilled out under a name band). 0 until measured. */
	type Room = { width: number; height: number };
	let width = $state(0);
	let height = $state(0);
	const nameSize = 18;
	// The band sits inside the tile, under its top corners (never rounder than the band is tall).
	const bandRadius = $derived(`${Math.min(tile.radii[0], nameSize * 1.6)}px ${Math.min(tile.radii[1], nameSize * 1.6)}px 0 0`);
	// Content keeps clear of the gap between tiles and of rounded corners, so nothing spills over the shape.
	// A circular tile asks for a radius past any real tile, so the room kept is capped at what the
	// roundest ordinary tile needs.
	const inset = $derived(tile.gap / 2 + Math.min(Math.max(...tile.radii), ROUND_MAX) * 0.3 + tile.strokeWidth);
	/** Where the tile's top edge is inside the module box (the gap to the next tile, plus its border). */
	const edge = $derived(tile.gap / 2 + (tile.stroke === 'transparent' ? 0 : tile.strokeWidth));
</script>

<div class="frame" class:has-header={look.header} style:--space={look.space !== undefined ? `${look.space}px` : undefined} style:--inset="{inset}px" style:--edge="{edge}px" style:color={tile.text} style:--muted={tile.muted} style:--tile-accent={tile.accent} style:--tile-accent-2={tile.accent2}>
	{#if look.header}
		<div class="header band" title={name} style:font-size="calc({nameSize}px * var(--text-scale, 1))" style:border-radius={bandRadius}>{name}</div>
	{/if}
	<div class="body"><div class="room" bind:clientWidth={width} bind:clientHeight={height}>{@render children({ width, height })}</div></div>
</div>

<style>
	.frame {
		height: 100%;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	/* The header is a handle: pressing it drags the module (the grid handles that). */
	.header {
		flex: none;
		/* 6 px of clear space above the words: the 1.75 px is the room the letters leave above their caps. */
		padding: calc(var(--edge) + 6px - 1.75px) calc(var(--inset) + min(var(--space), 8%)) 0;
		font-size: calc(11px * var(--text-scale, 1));
		line-height: 1;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
		text-align: center; /* centred (owner, 2026-10-06), like a Note's band and a bookmark's name */
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		cursor: grab;
	}

	/* A band: inside the tile's edge, the words centred with the same room above and below, on the tile's
	   colour brightened a little (content shading, like a field; the tile itself is still the shape layer's). */
	.header.band {
		margin: var(--edge) var(--edge) 0;
		padding: calc(6px - 1.75px) calc(var(--inset) - var(--edge) + min(var(--space), 8%)) calc(6px - 1px);
		background: var(--band, color-mix(in srgb, #fff 9%, transparent));
		/* The one line in a tile (owner's call, an exception to "no decorative lines"): under a Note's name,
		   in the Accent colour as worked out for this tile (every module's since 2026-10-14). */
		border-bottom: 2px solid var(--tile-accent);
	}

	.body {
		flex: 1;
		min-height: 0;
		/* Just the tile's own edge (the gap to its neighbour and its border) plus the Inner space setting. */
		padding: calc(var(--edge) + min(var(--space), 8%));
	}

	.room {
		height: 100%;
	}

	/* With a header, the space under the words matches the space above them: the 2 px is the room the
	   letters leave below the baseline (measured on the tile, not guessed). */
	/* And 6 px below them: the 1.75 px is the room the letters leave below the baseline. */
	.has-header .body {
		padding-top: calc(6px - 1px);
	}

	/* Under a band, the body keeps its own top room. */
	.has-header:has(.band) .body {
		padding-top: calc(min(var(--space), 8%) + 4px);
	}
</style>
