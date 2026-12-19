<script lang="ts">
	import Warning from '#lib/Warning.svelte';
	// A tile's colour and shape: Background (the colours themselves), Tile shape, Corners and Solid. Used by Modules
	// for one module and by Edit group for a whole group; `follow` adds a first choice that leaves the
	// background to each member.
	import { picker, recent } from '#lib/ColourPicker.svelte';
	import { namedRoles, SQUARE, pairsOf, rolesOf, tileLook, type Look } from '#lib/theme.js';
	import { DEFAULT_MODULE_LOOK } from '#lib/schema.js';

	type Radius = number | 'circle' | undefined;
	let {
		background,
		radius,
		solid,
		solidOff,
		look,
		follow,
		space,
		inner = false,
		pair,
		onchange
	}: {
		/** undefined only with `follow`: each member keeps its own. */
		background: string | undefined;
		radius: Radius;
		/** 0 to 100 %; undefined follows the dashboard's Solid. */
		solid: number | undefined;
		/** Why this tile's own Solid has no effect right now (its group decides): greyed out with that note. */
		solidOff?: string;
		look: Look;
		follow?: string;
		/** Inner space of its own, 0 to 40 px; undefined follows Settings. Shown with `inner` (a module, not a group). */
		space?: number;
		inner?: boolean;
		/** Which accent pair, 1 to 3, on a three-pair palette; undefined follows Settings → Pairs. Shown with `inner`. */
		pair?: number;
		onchange: (change: { background?: string; radius?: Radius; solid?: number; space?: number; pair?: number }) => void;
	} = $props();

	// Every colour of the palette (owner, 2026-11-18), Tile stored as `surface`; then None.
	const roles = $derived(rolesOf(look));
	const BACKGROUNDS = $derived<[string, string][]>([...namedRoles(roles).map(([r, l]): [string, string] => [r === 'tile' ? 'surface' : r, l]), ['none', 'None']]);
	const own = $derived(background?.startsWith('#') ? background : roles.tile);
	const readable = $derived(tileLook(look, { ...DEFAULT_MODULE_LOOK, background: background ?? 'surface', radius }).readable);
	// A shortcut for the corner slider below: the dashboard's own square, or a circle (cut to half the
	// tile, so a long tile becomes a pill). The slider has nothing to say about a circle, so it hides.
	// The three colours picked last (this browser), as in every module colour (PaintField.svelte).
	let lately = $state(recent().slice(0, 3));
	function pickOwn(hex: string) {
		lately = [hex, ...lately.filter((c) => c !== hex)].slice(0, 3);
		onchange({ background: hex });
	}
	const chosen = $derived(background === undefined ? (follow ?? '') : background.startsWith('#') ? 'Own' : (BACKGROUNDS.find(([v]) => v === background)?.[1] ?? ''));
	const SHAPE_RADII = [['Follow', undefined], ['Square', SQUARE], ['Circle', 'circle']] as const;
</script>

<!-- One row (owner, 2026-11-25), as every module colour (PaintField.svelte): the chosen one's word in the name. -->
<span class="caption">Background <span class="value">{chosen}</span></span>
<div class="swatches row" role="group" aria-label="Background">
	{#if follow}
		<button class="sw" aria-pressed={background === undefined} title={follow} onclick={() => onchange({ background: undefined })}><i class="each"></i><span>{follow}</span></button>
	{/if}
	{#each BACKGROUNDS as [value, label] (value)}
		<button class="sw" aria-pressed={background === value} title={label} onclick={() => onchange({ background: value })}><i class:none={value === 'none'} style:background={value === 'none' ? undefined : roles[value]}></i><span>{label}</span></button>
	{/each}
	<label class="sw" class:on={!!background?.startsWith('#')} title="Own"><input type="color" use:picker aria-label="Own background colour" value={own} onchange={(e) => pickOwn(e.currentTarget.value)} /><span>Own</span></label>
	{#each lately as c, i (c)}
		<button class="sw small" class:gap={i === 0} aria-pressed={background === c} aria-label="Recent colour {c}" title={c} onclick={() => onchange({ background: c })}><i style:background={c}></i></button>
	{/each}
</div>
{#if !readable}
	<Warning role="status">This colour is hard to read on: neither the palette's darkest nor its brightest text stands out.</Warning>
{/if}
<div class="line"><span class="caption">Tile shape</span>
	<div class="seg" role="group" aria-label="Tile shape">
		{#each SHAPE_RADII as [label, r] (label)}
			<button aria-pressed={radius === r} onclick={() => onchange({ radius: r })}>{label}</button>
		{/each}
	</div>
</div>
{#if radius !== 'circle'}
	<div class="line"><span class="caption">Corners <span class="value">{radius === undefined ? 'as set' : `${radius}px`}</span></span>
		<input class="slider" type="range" min="0" max="40" step="1" aria-label="Corners" value={radius ?? 12} oninput={(e) => onchange({ radius: +e.currentTarget.value })} />
	</div>
{/if}
<fieldset class="solid" disabled={!!solidOff}>
<div class="line"><span class="caption">Solid <span class="value">{solid === undefined ? `as set (${look.solid}%)` : `${solid}%`}</span><small>How see-through the tile is</small></span>
	<span class="with-reset">
		{#if solid !== undefined}<button class="btn ghost small" onclick={() => onchange({ solid: undefined })} title="Follow the dashboard's Solid again">As set</button>{/if}
		<input class="slider" type="range" min="0" max="100" step="5" aria-label="Solid" value={solid ?? look.solid} oninput={(e) => onchange({ solid: +e.currentTarget.value })} />
	</span>
</div>
{#if solidOff}<p class="note">{solidOff}</p>{/if}
</fieldset>
{#if inner}
	{@const pairs = pairsOf(look)}
	<!-- Detail colours (owner, 2026-11-18, was Accent pair; owner, 2026-11-18): a module's own, else Settings → Pairs; greyed out with one pair. -->
	<div class="line" class:off={pairs.length < 3}><span class="caption">Detail colours<small>{pairs.length < 3 ? 'The palette has one pair' : 'Auto follows Settings → Pairs'}</small></span>
		<div class="seg" role="group" aria-label="Detail colours">
			<button aria-pressed={pair === undefined} disabled={pairs.length < 3} onclick={() => onchange({ pair: undefined })}>Auto</button>
			{#each pairs.length < 3 ? [] : pairs as [a, b], i (i)}
				<button aria-pressed={pair === i + 1} aria-label="Pair {i + 1}" onclick={() => onchange({ pair: i + 1 })}><span class="pairdots"><i style:background={a}></i><i style:background={b}></i></span></button>
			{/each}
		</div>
	</div>
	<div class="line"><span class="caption">Inner space <span class="value">{space === undefined ? `as set (${look.space}px)` : `${space}px`}</span><small>Room between the tile's edge and what is in it</small></span>
		<span class="with-reset">
			{#if space !== undefined}<button class="btn ghost small" onclick={() => onchange({ space: undefined })} title="Follow Settings → Inner space again">As set</button>{/if}
			<input class="slider" type="range" min="0" max="40" step="1" aria-label="Inner space" value={space ?? look.space} oninput={(e) => onchange({ space: +e.currentTarget.value })} />
		</span>
	</div>
{/if}

<style>
	.line.off {
		opacity: 0.45;
	}

	.pairdots {
		display: inline-flex;
		gap: 3px;
	}

	.pairdots i {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		box-shadow: var(--bead);
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		--swatch: 22px;
	}

	.row .sw {
		position: relative;
		padding: 3px;
	}

	/* The colour's word, for screen readers and tests only: the row shows the circles. */
	.row .sw span {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.sw.small {
		--swatch: 16px;
		align-self: center;
	}

	.sw.gap {
		margin-left: 10px;
	}

	/* Each member's own: a circle split between the tile colour and the page. */
	.sw i.each {
		background: conic-gradient(var(--primary) 0 25%, var(--secondary) 0 50%, var(--primary) 0 75%, var(--secondary) 0);
	}

	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}


	fieldset.solid {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	fieldset.solid:disabled .line {
		opacity: 0.4;
	}

	.with-reset {
		flex: 1;
		max-width: 300px;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 6px;
	}

	.note {
		margin: 0;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}
</style>
