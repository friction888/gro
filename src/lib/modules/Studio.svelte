<script lang="ts">
	// The creative tools' layout (owner's sketch, 2026-10-30): the settings in a column on the left, the work as big as
	// the rest allows; on phones the settings above. `top` (saving, Send to…) goes in the window's title row. A tool
	// inside another (draw's Free in a story's frame) adds its settings to the same column and fills the work.
	import { getContext, setContext, type Snippet } from 'svelte';
	import { into } from '#lib/portal.js';

	// `rail` (draw, owner 2026-11-16, as Photopea's and Figma's): the tools in a narrow column of their own on the left,
	// each with its name; then the settings go on the right (Sketch.svelte asks for that, `studio-right`).
	// `narrow`: a settings column with little in it (board's, owner 2026-11-23) takes 260 px, not 320.
	let { side, top, rail, children, narrow = false }: { side: Snippet; top?: Snippet; rail?: Snippet; children: Snippet; narrow?: boolean } = $props();
	const right = getContext<boolean | undefined>('studio-right') ?? false;
	const slot = getContext<(() => HTMLElement | undefined) | undefined>('modal-actions');
	const outer = getContext<(() => HTMLElement | undefined) | undefined>('studio-side');
	// A tool inside another (draw in a story's frame) puts its tools in the outer one's tools column, when it has one
	// on the left (owner, 2026-11-22: story in draw's layout).
	const outerRail = getContext<(() => HTMLElement | undefined) | undefined>('studio-rail');
	let column = $state<HTMLElement>();
	let railBox = $state<HTMLElement>();
	if (!outer) setContext('studio-side', () => column);
	if (!outer) setContext('studio-rail', () => (right ? railBox : undefined));
</script>

{#if top}<div class="top" use:into={slot}>{@render top()}</div>{/if}
{#if outer}
	{#if rail && right}<div class="sub" use:into={outerRail}>{@render rail()}</div>{/if}
	<div class="part" use:into={outer}>{#if rail && !right}<div class="tools">{@render rail()}</div>{/if}{@render side()}</div>
	<div class="work">{@render children()}</div>
{:else}
	<div class="studio" class:right>
		{#if rail || right}<nav class="rail" aria-label="Tools" bind:this={railBox}>{#if rail}{@render rail()}{/if}</nav>{/if}
		<aside class="side" class:narrow bind:this={column} aria-label="Settings">{@render side()}</aside>
		<div class="work">{@render children()}</div>
	</div>
{/if}

<style>
	.top {
		display: flex;
		flex-wrap: wrap; /* on a phone the buttons wrap rather than run off the screen */
		align-items: center;
		gap: 8px;
	}

	.top :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	.part {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.studio {
		flex: 1;
		min-height: 0;
		display: flex;
		gap: 14px;
		padding: 0 14px 14px;
	}

	.side {
		flex: none;
		width: 320px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		overflow-y: auto;
	}

	.side.narrow {
		width: 260px;
	}

	/* Short choices wrap in the narrow column rather than run out of it. */
	.side :global(.seg) {
		flex-wrap: wrap;
		max-width: 100%;
	}

	/* What spread a row out in a wide toolbar starts a line of its own in the column. */
	.side :global(.gap) {
		flex-basis: 100%;
		text-align: left;
	}

	/* draw: the settings on the right, the work between them and the tools. */
	.studio.right > .side {
		order: 3;
		padding: 16px;
		border-radius: var(--radius);
		background: var(--section); /* a shade darker, as the tools' column (owner, 2026-11-16) */
		gap: 18px;
	}

	/* Its sliders as wide as the column. */
	.studio.right > .side :global(input[type='range']) {
		width: 100%;
	}

	/* A card in it a step darker again, so it still stands apart. */
	.studio.right > .side :global(.card) {
		background: color-mix(in srgb, var(--well) 55%, var(--section));
	}

	.studio.right > .work {
		order: 2;
	}

	/* The tools: a narrow column, each tool its icon with its name under it. */
	.rail {
		flex: none;
		order: 1;
		width: 64px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		padding: 8px 0;
		border-radius: var(--radius);
		background: var(--section);
		overflow-y: auto;
	}

	/* No tools (story's board): no column. */
	.rail:not(:has(.tool)) {
		display: none;
	}

	/* An inner tool's tools, under the outer one's. */
	.rail :global(.sub) {
		padding-top: 10px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
	}

	.rail :global(.tool),
	.tools :global(.tool) {
		all: unset;
		box-sizing: border-box;
		width: 54px;
		padding: 7px 0 5px;
		border-radius: var(--radius-sm);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		color: var(--page-muted);
		font-size: calc(10px * var(--text-scale, 1));
		font-weight: 600;
		text-align: center;
		cursor: pointer;
	}

	.rail :global(.tool svg.i),
	.tools :global(.tool svg.i) {
		width: 19px;
		height: 19px;
	}

	.rail :global(.tool:hover) {
		color: var(--text);
	}

	.rail :global(.tool[aria-pressed='true']),
	.tools :global(.tool[aria-pressed='true']) {
		background: var(--well);
		color: var(--accent);
	}

	.rail :global(.tool:focus-visible),
	.tools :global(.tool:focus-visible) {
		outline: 2px solid var(--focus);
		outline-offset: -2px;
	}

	/* Inside another tool's column (a story's frame): the tools in a row. */
	.tools {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	/* Each page in the row: a × to delete it on pointing (owner, 2026-11-16). */
	.work :global(.page) {
		position: relative;
	}

	.work :global(.drop) {
		all: unset;
		position: absolute;
		top: -7px;
		right: -7px;
		display: none;
		place-items: center;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: var(--panel);
		box-shadow: var(--float);
		cursor: pointer;
	}

	.work :global(.drop svg.i) {
		width: 12px;
		height: 12px;
	}

	.work :global(.page:hover .drop),
	.work :global(.drop:focus-visible) {
		display: grid;
	}

	.work {
		flex: 1;
		min-width: 0;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	@media (max-width: 640px) {
		.studio {
			flex-direction: column;
		}

		.side,
		.side.narrow {
			width: auto;
			max-height: 50%;
		}

		/* On a phone the tools are a row above the work. */
		.rail {
			width: auto;
			flex-direction: row;
			overflow-x: auto;
			padding: 4px;
		}

		.rail :global(.sub) {
			flex-direction: row;
			padding: 0 0 0 10px;
		}

		.work {
			min-height: 240px;
		}
	}
</style>
