<script lang="ts" module>
	// Status answers, shared by every bookmark on the page and kept a minute (gro's server keeps them too).
	import { paintBase, readPaint } from '#lib/modules/paint.js';
	const known = new Map<string, { at: number; up: boolean | null }>();
</script>

<script lang="ts">
	// Bookmark preset, drawn directly. Its icon is the site's own, fetched and kept by gro (/api/icon):
	// a brand logo from Simple Icons in the tile's text colour, else the site's own picture, else the letter.
	import type { ModuleProps } from '#lib/modules/contract.js';
	import type { BookmarkConfig } from '#lib/modules/index.js';
	import { safeUrl, isPicture } from '#lib/modules/simple.js';
	import { iconUrl, siteOf } from '#lib/modules/icons.js';
	import { monoIcon, ownPicture } from '#lib/modules/simple.js';
	import { iconColourOn } from '#lib/theme.js';
	import { getApp } from '#lib/app.js';

	let { config, size, tile }: ModuleProps<BookmarkConfig> = $props();
	const app = getApp();
	// The address as typed, if it is a web address; otherwise the bookmark links nowhere.
	const url = $derived(safeUrl(config.url) ? config.url : '');
	const label = $derived(config.title || (url ? new URL(url).hostname.replace(/^www\./, '') : 'Bookmark'));
	const site = $derived(siteOf(url));
	// Below one full cell there is only room for the icon (DESIGN: content adapts to its size).
	const iconOnly = $derived(config.showName === false || size.w < 2 || size.h < 2);
	// The icon's colour (a brand logo, a letter): the one set in Modules, else white or almost black, whichever reads.
	// Its Solid (and None) as the icon's opacity: brand logos are fetched in a plain colour.
	const readable = $derived(iconColourOn(tile?.on ?? '#000000'));
	const picked = $derived(paintBase(config.iconColour, readable, tile?.roles));
	const colour = $derived(/^#[0-9a-f]{6}$/i.test(picked) ? picked : readable);
	const iconSolid = $derived(picked ? readPaint(config.iconColour).solid / 100 : 0);
	// A picture of the owner's own, kept in the module (from a web address or a file).
	const own = $derived(ownPicture(config) && isPicture(config.iconPicture) ? config.iconPicture! : null);
	const iconSize = $derived(Math.min(size.width, size.height) * ((config.iconSize ?? 26) / 100));
	// The icon is asked for once per site and colour; until the answer comes (or if there is none), the letter
	// is drawn. Nothing re-renders while a module is being dragged, which a picture that fails to load would.
	let picture = $state<string | null>(null);

	// Status dot (Settings → Tiles): asked for when the pointer comes onto the bookmark, only while the setting
	// is on (its CSS variable), and shown while hovered.
	let link = $state<HTMLElement>();
	let up = $state<boolean | null>(null);
	async function check() {
		if (!url || !link || getComputedStyle(link).getPropertyValue('--status-dots').trim() !== 'on') return;
		const hit = known.get(url);
		if (hit && Date.now() - hit.at < 60_000) return void (up = hit.up);
		const answer = await fetch('/api/status?url=' + encodeURIComponent(url))
			.then((r) => r.json() as Promise<{ up: boolean | null }>)
			.catch(() => ({ up: null }));
		known.set(url, { at: Date.now(), up: answer.up });
		up = answer.up;
	}
	$effect(() => {
		const wanted = config.iconSource === 'letter' || ownPicture(config) || !site ? null : { site, colour, dark: !!tile?.dark };
		picture = null;
		if (!wanted) return;
		let stale = false;
		iconUrl(wanted.site, wanted.colour, wanted.dark).then((url) => !stale && (picture = url));
		return () => (stale = true);
	});
</script>

<a
	class="bookmark"
	class:icon-only={iconOnly}
	href={url || undefined}
	target={config.openIn === 'same' ? undefined : '_blank'}
	rel="noreferrer"
	title={label}
	aria-label={iconOnly ? label : undefined}
	draggable="false"
	bind:this={link}
	onpointerenter={check}
>
	{#if up !== null}<i class="status" class:up title={up ? 'The site answers' : 'The site does not answer'}></i>{/if}
	<span class="icon" style:font-size="{iconSize}px" style:color={colour} style:opacity={iconSolid < 1 ? iconSolid : undefined}>
		{#if own && monoIcon(config)}
			<i class="mono" style:mask-image="url({own})"></i>
		{:else if own}
			<img src={own} alt="" draggable="false" />
		{:else if picture}
			<img src={picture} alt="" draggable="false" />
		{:else}
			{config.icon || label[0]?.toUpperCase()}
		{/if}
	</span>
	{#if !iconOnly}<span class="label" style:font-size="calc({config.nameSize ?? 11}px * var(--text-scale, 1))">{label}</span>{/if}
</a>

<style>
	.bookmark {
		position: relative;
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2em;
		color: inherit;
		text-decoration: none;
		overflow: hidden;
	}

	/* The icon sits straight on the tile (owner's call): no box behind it. */
	.icon {
		position: relative;
		display: grid;
		place-items: center;
		width: 1.9em;
		aspect-ratio: 1;
		font-weight: 800;
	}

	.icon img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}

	/* Status dot, upper left, while the pointer is on the tile. */
	.status {
		position: absolute;
		top: 0;
		left: 0;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--status-down);
		opacity: 0;
		transition: opacity 120ms;
	}

	.status.up {
		background: var(--status-up);
	}

	:global(.module:hover) .status {
		opacity: 1;
	}

	/* A one-colour icon from a set, painted in the icon colour through its own shape. */
	.mono {
		width: 100%;
		height: 100%;
		background: currentColor;
		mask: center / contain no-repeat;
	}

	.label {
		max-width: 100%;
		padding: 0 0.25em;
		font-weight: 500;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
