<script lang="ts">
	// A closed folder. What its tile shows is set in Edit (`cover`, owner's calls, 2026-10-02): Icons (the
	// first modules inside, 2×2, or 3×3 on a tile 120 px or more), Icons + count (the last place holds
	// how many) or Icon (one of the owner's choosing; a folder symbol until one is picked). It draws its own name (Show), above or below, never in
	// a header strip. The modules inside are not mounted, so they are paused.
	import { paint } from '#lib/modules/paint.js';
	import Icon, { type IconName } from '#lib/Icon.svelte';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { moduleName, type FolderConfig } from '#lib/modules/index.js';
	import { iconUrl, siteOf } from '#lib/modules/icons.js';
	import { FOLDER_DEFAULTS, monoIcon, ownPicture, TYPE_ICONS, type Values, isPicture } from '#lib/modules/simple.js';

	let { config, size, tile }: ModuleProps<FolderConfig> = $props();

	const cover = $derived({ ...FOLDER_DEFAULTS, ...(config.cover as Values) });
	const count = $derived(config.modules.length);
	// Too small for a grid (half a cell), or nothing inside yet: the folder symbol.
	const mode = $derived(cover.show === 'own' && cover.iconPicture ? 'own' : size.w < 2 || size.h < 2 || !count ? 'symbol' : cover.show === 'count' ? 'count' : 'icons');
	// 3×3 once the tile is big enough on screen for its icons to read, else 2×2.
	const n = $derived(Math.min(size.width, size.height) >= 120 ? 3 : 2);
	const places = $derived(mode === 'count' ? n * n - 1 : n * n);
	const shown = $derived(config.modules.slice(0, places));

	type Face = { src: string; mono: boolean } | { icon: IconName } | { letter: string };
	const valuesOf = (m: FolderConfig['modules'][number]) => (m.config as { simple?: { template?: string; values?: Record<string, unknown> } }).simple;

	// What stands for each module: a bookmark's icon (the same one the bookmark shows), else its kind's symbol.
	let faces = $state<Face[]>([]);
	$effect(() => {
		const colour = tile?.text ?? '#ffffff';
		const dark = !!tile?.dark;
		faces = shown.map((m): Face => {
			if (m.type === 'folder') return { icon: 'folder' };
			const s = valuesOf(m);
			const v = s?.values ?? {};
			if (s?.template === 'bookmark') {
				if (ownPicture(v) && isPicture(v.iconPicture)) return { src: String(v.iconPicture), mono: monoIcon(v) };
				return { letter: [...(moduleName(m) || '?')][0]!.toUpperCase() };
			}
			return { icon: TYPE_ICONS[s?.template ?? ''] ?? 'code' };
		});
		let stale = false;
		shown.forEach((m, i) => {
			const s = valuesOf(m);
			if (s?.template !== 'bookmark' || ownPicture(s.values ?? {}) || s.values?.iconSource === 'letter') return;
			const site = siteOf(String(s.values?.url ?? ''));
			if (site) iconUrl(site, colour, dark).then((url) => !stale && url && (faces[i] = { src: url, mono: false }));
		});
		return () => (stale = true);
	});
</script>

{#snippet name()}
	<div class="name" style:text-align={String(cover.nameAlign)} style:font-size="calc({cover.nameSize}px * var(--text-scale, 1))" style:color={cover.nameColour ? paint(cover.nameColour, 'currentColor', tile?.roles) : null}>{config.title}</div>
{/snippet}

<div class="folder" class:below={cover.namePlace === 'below'} title="{config.title} · {count}" style:--n={n} style:--icon-colour={cover.iconColour ? paint(cover.iconColour, 'currentColor', tile?.roles) : null} style:--own-size={Number(cover.iconSize)}>
	<span class="sr">{config.title} · {count}</span>
	{#if cover.showName !== false}{@render name()}{/if}
	<div class="art">
	{#if mode === 'symbol'}
		<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /></svg>
	{:else if mode === 'own'}
		{#if monoIcon(cover)}<b class="own mono" style:mask-image="url({cover.iconPicture})"></b>{:else}<img class="own" src={String(cover.iconPicture)} alt="" draggable="false" />{/if}
	{:else}
		<div class="peek" class:round={cover.iconShape === 'round'} aria-hidden="true">
			{#each faces as f, i (i)}
				<i>
					{#if 'src' in f && f.mono}<b class="mono" style:mask-image="url({f.src})"></b>
					{:else if 'src' in f}<img src={f.src} alt="" draggable="false" />
					{:else if 'icon' in f}<Icon name={f.icon} />
					{:else}{f.letter}{/if}
				</i>
			{/each}
			{#if mode === 'count'}<i class="count">{count}</i>{/if}
		</div>
	{/if}
	</div>
</div>

<style>
	.folder {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 6px;
		overflow: hidden;
	}

	.folder.below {
		flex-direction: column-reverse;
	}

	/* As written, as a bookmark's name beside it (owner, 2026-11-23; capitals before), in the tile's text colour
	   unless a Name colour is set. */
	.name {
		flex: none;
		line-height: 1;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.art {
		flex: 1;
		min-height: 0;
		display: grid;
		place-items: center;
		container-type: size;
	}

	/* Read out, not shown: the name and count for screen readers, whether the name shows or not. */
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	/* A square grid as big as the tile allows, its places square too. */
	.peek {
		--side: min(100cqw, 100cqh);
		width: var(--side);
		height: var(--side);
		display: grid;
		grid-template-columns: repeat(var(--n), 1fr);
		grid-auto-rows: calc((var(--side) - (var(--n) - 1) * var(--gap)) / var(--n));
		--gap: calc(var(--side) * 0.08);
		gap: var(--gap);
		align-content: start;
	}

	.peek i {
		display: grid;
		place-items: center;
		min-width: 0;
		font-style: normal;
		font-weight: 800;
		font-size: calc(var(--side) / var(--n) * 0.42);
		border-radius: var(--radius-sm);
		background: color-mix(in srgb, currentColor 12%, transparent);
		overflow: hidden;
	}

	.peek.round i {
		border-radius: 50%;
	}

	.peek img,
	.peek .mono,
	.peek :global(svg) {
		width: 62%;
		height: 62%;
	}

	.peek img {
		object-fit: contain;
	}

	.mono {
		background: var(--icon-colour, currentColor);
		mask: center / contain no-repeat;
	}

	.peek .mono {
		background: currentColor; /* the folder's Icon colour is for its own icon and symbol */
	}

	.peek .count {
		font-weight: 700;
		color: var(--muted);
	}

	.symbol {
		width: 55%;
		height: 55%;
		fill: none;
		stroke: var(--icon-colour, currentColor);
		stroke-width: 2;
		stroke-linejoin: round;
	}

	.own {
		width: calc(min(100cqw, 100cqh) * var(--own-size) / 100);
		height: calc(min(100cqw, 100cqh) * var(--own-size) / 100);
		object-fit: contain;
	}
</style>
