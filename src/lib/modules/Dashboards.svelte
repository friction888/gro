<script lang="ts">
	// Dashboards, drawn directly (owner's calls, 2026-10-12): every dashboard as a button (its icon and name, in its
	// colour), the one shown marked; a click goes there, with the Switching animation. The buttons fill the tile: a
	// Row shares its width, a Column its height, Squares are the biggest squares that fit; their text and icons are
	// sized to them. How many dashboards there are is set in Edit (the page adds or deletes them on Save). The names
	// come from the page, which keeps them, so they show at once. Each dashboard's name, icon and colour (a module
	// colour) and adding or deleting dashboards are in Edit, a card for each (owner, 2026-10-19; a ✎ on each button
	// opened a floating panel before). They belong to the dashboard, so every Dashboards tile shows them.
	import { getApp } from '#lib/app.js';
	import Icon, { type IconName } from '#lib/Icon.svelte';
	import { rolesOf, textOn } from '#lib/theme.js';
	import { paintBase, paintHex } from '#lib/modules/paint.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { fitButtons } from '#lib/modules/dashfit.js';

	type Config = { style?: string; size?: string; layout?: string; align?: string; buttons?: string; current?: string; animation?: string; speed?: number };
	let { config, tile }: ModuleProps<Config> = $props();
	const app = getApp();
	const current = $derived(app?.dashboard() ?? 'home');
	const list = $derived(app?.dashboards() ?? []);
	const look = $derived(app?.look());
	const accent = $derived(tile?.accent ?? 'currentColor');
	const onAccent = $derived(look && tile ? textOn(tile.accent, look) : 'inherit');

	/** The palette's colours, for colours picked as Tile, Primary… (paint.ts). */
	const roles = $derived(look ? rolesOf(look) : {});
	/** Button colour (Edit; owner, 2026-10-16): every button's in this tile, over each dashboard's own colour, which
	 * shows when this is Auto. Coloured buttons mark the one shown bold and ringed. None makes see-through buttons,
	 * Solid shows the tile through them. */
	const buttons = $derived(config.buttons && look ? paintHex(config.buttons, '', roles) || 'transparent' : undefined);
	/** A dashboard's own colour (its card in Edit), or none (Auto). */
	const own = (c?: string) => (c && look ? paintHex(c, '', roles) || 'transparent' : undefined);
	/** A colour without its Solid, for the text on it. */
	const base = (c: string) => (look ? paintBase(c, '', roles) || (tile?.on ?? '') : '');

	let width = $state(0);
	let height = $state(0);
	// What each button shows (its card in Edit): icon and name, the icon only (its name when it has no icon), or the name.
	const iconOf = (d: { icon?: string; show?: string }) => (d.show !== 'text' ? d.icon : undefined);
	const nameShown = (d: { icon?: string; show?: string }) => d.show !== 'icon' || !d.icon;
	const fit = $derived(fitButtons(width, height, list.map((d) => (nameShown(d) ? d.name : '')), { layout: config.style === 'squares' ? 'squares' : config.layout === 'column' ? 'column' : 'row', size: config.size ?? 'm', icons: list.some((d) => iconOf(d)) }));

	// A round tile (corners at least half its size) centres the names: left, they sit off the circle (UI review, Also #18).
	const round = $derived(!!tile && Math.min(...tile.radii) * 2 >= Math.min(width, height) * 0.9);
	const go = (id: string, from?: Element) => app?.switchTo(id, { animation: config.animation, speed: config.speed, from: from?.getBoundingClientRect() });
</script>

<div class="room" bind:clientWidth={width} bind:clientHeight={height}>
	<nav
		class="list {config.style ?? 'pills'} {fit.layout}"
		class:centre={config.align === 'centre' || round}
		class:bold={config.current === 'bold'}
		aria-label="Dashboards"
		style:--accent-fill={accent}
		style:--accent-text={onAccent}
		style:--cols={fit.cols}
		style:--rows={fit.rows}
		style:--cell="{fit.cell}px"
		style:--gap="{fit.gap}px"
		style:font-size="{fit.font}px"
	>
		{#each list as d (d.id)}
			{@const fill = buttons ?? own(d.colour)}
			<span class="pill" class:on={d.id === current} class:coloured={!!fill} style:--own={fill} style:--own-text={fill && look ? textOn(base(config.buttons || d.colour || ''), look) : undefined}>
				<button class="go" aria-current={d.id === current ? 'page' : undefined} aria-label={nameShown(d) ? undefined : d.name} title={nameShown(d) ? undefined : d.name} onclick={(e) => d.id !== current && go(d.id, e.currentTarget)}>
					{#if iconOf(d)}<Icon name={iconOf(d) as IconName} />{/if}{#if nameShown(d)}<span class="name">{d.name}</span>{/if}
				</button>
			</span>
		{/each}
	</nav>
</div>

<style>
	.room {
		position: relative;
		height: 100%;
		min-width: 0;
		overflow: hidden;
	}

	/* The buttons fill the tile (dashfit.ts works out the grid and the sizes). */
	.list {
		display: grid;
		gap: var(--gap);
		height: 100%;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		grid-template-rows: repeat(var(--rows), minmax(0, 1fr));
	}

	.list.squares {
		height: auto;
		grid-template-columns: repeat(var(--cols), var(--cell));
		grid-template-rows: repeat(var(--rows), var(--cell));
		align-content: start;
	}

	.list.squares.centre {
		justify-content: center;
		align-content: center;
		height: 100%;
	}

	.pill {
		position: relative;
		display: flex;
		min-width: 0;
		min-height: 0;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.squares .pill {
		border-radius: var(--radius-sm, 6px);
	}

	.text .pill {
		background: none;
	}

	/* A dashboard's own colour, its text worked out to read on it. */
	.pill.coloured {
		background: var(--own);
		color: var(--own-text);
	}

	/* The dashboard shown: filled in the tile's accent (text worked out), or only bold; with a colour of its own,
	   bold and ringed in that colour's text. */
	.pill.on {
		font-weight: 800;
	}

	.pill.on:not(.coloured) {
		background: var(--accent-fill);
		color: var(--accent-text);
	}

	.bold .pill.on:not(.coloured) {
		background: color-mix(in srgb, currentColor 10%, transparent);
		color: inherit;
	}

	.text .pill.on:not(.coloured) {
		background: none;
		color: var(--accent-fill);
	}

	.pill.on.coloured {
		box-shadow: inset 0 0 0 2px var(--own-text);
	}

	.go {
		all: unset;
		box-sizing: border-box;
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 0.45em;
		padding: 0 0.9em;
		cursor: pointer;
	}

	.centre .go,
	.squares .go {
		justify-content: center;
	}

	.squares .go {
		flex-direction: column;
		gap: 0.3em;
		padding: 0.4em;
		text-align: center;
	}

	.go :global(svg.i) {
		flex: none;
		width: 1.2em;
		height: 1.2em;
	}

	.squares .go :global(svg.i) {
		width: 2em;
		height: 2em;
	}

	/* The icon alone: a little bigger, as it is all there is. */
	.go:not(:has(.name)) :global(svg.i) {
		width: 1.6em;
		height: 1.6em;
	}

	.squares .go:not(:has(.name)) :global(svg.i) {
		width: 2.6em;
		height: 2.6em;
	}

	.name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.squares .name {
		max-width: 100%;
	}

	.pill:not(.on):not(.coloured):hover,
	.go:focus-visible {
		background: color-mix(in srgb, currentColor 16%, transparent);
	}

	.pill.coloured:not(.on):hover {
		filter: brightness(1.08);
	}

</style>
