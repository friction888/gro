<script lang="ts">
	// Icon / Logo / Pic (owner, 2026-10-21: Picture and Logo made one; Picture 2026-10-03, Logo 2026-10-14), drawn
	// directly. What it shows (Picture in Edit): a photo or picture of your own from a File or a URL, an Icon from the
	// sets, or gro's logo (letters or icon). A photo can Fill the tile to its edges (with a Frame) or Fit inside it; a
	// one-colour picture (an icon from a set, gro's logo, an own plain SVG) is drawn in its Colour through its shape, so
	// it takes any palette. Picture solid and an Outline round its shape; Place when it is smaller than the tile. On a
	// click: nothing, a site, a window (Settings, New module, any folder on any dashboard) or a module on this
	// dashboard used as if clicked itself.
	import { getApp } from '#lib/app.js';
	import Icon from '#lib/Icon.svelte';
	import { iconColourOn, type TileLook } from '#lib/theme.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { paint, readPaint } from '#lib/modules/paint.js';
	import { isPicture, monoIcon, safeUrl } from '#lib/modules/simple.js';

	type PictureConfig = {
		face?: string;
		iconSource?: string;
		logo?: string;
		iconName?: string;
		iconPicture?: string;
		iconMono?: boolean;
		logoSvg?: boolean;
		fit?: string;
		frame?: number;
		frameColour?: string;
		iconSize?: number;
		iconColour?: string;
		logoOpacity?: number;
		outline?: number;
		outlineColour?: string;
		place?: string;
		click?: string;
		href?: string;
		openIn?: string;
		win?: string;
		target?: string;
	};
	let { config, tile }: ModuleProps<PictureConfig> = $props();
	const app = getApp();
	const id = $props.id();

	// Show: a Picture (File or URL), an Icon, or a Logo (gro's letters or icon, or Your own).
	const face = $derived(config.face ?? 'pic');
	const gro = $derived(face === 'logo' && config.logo !== 'own');
	const ownLogo = $derived(face === 'logo' && config.logo === 'own');
	const icon = $derived(face === 'icon');
	const own = $derived(isPicture(config.iconPicture) ? config.iconPicture! : '');
	const src = $derived(gro ? `/gro_logo_${config.logo === 'icon' ? 'icon' : 'letters'}_01.svg` : own);
	/** Drawn in its Colour through its shape: gro's logo, a one-colour icon, an own plain SVG; Colour None shows the
	 * file as it is. */
	// A plain SVG under Picture is painted only when a colour is picked (Auto: its own colours; owner, 2026-10-21).
	const pick = $derived(readPaint(config.iconColour).pick);
	const masked = $derived(!!src && (gro || (icon && monoIcon(config)) || (ownLogo && !!config.logoSvg) || (face === 'pic' && !!config.logoSvg && pick !== '')) && pick !== 'none');
	const fill = $derived(face === 'pic' && config.fit !== 'fit');
	const POSITIONS: Record<string, string> = { center: 'center', top: 'center top', bottom: 'center bottom', left: 'left center', right: 'right center' };
	const place = $derived(POSITIONS[config.place ?? 'center'] ?? 'center');
	// A logo fills the tile (its place deciding where it sits when the tile is another shape); an icon or a fitted
	// picture its Size.
	const size = $derived(face === 'logo' ? 100 : (config.iconSize ?? 70));
	const colour = $derived(paint(config.iconColour, face === 'logo' ? 'currentColor' : tile ? iconColourOn(tile.on) : 'currentColor', tile?.roles));
	// Frame (owner's call, 2026-10-04): a border round a filling photo, the Accent unless its own colour is set.
	const frame = $derived(fill ? Math.max(0, config.frame ?? 0) : 0);
	const frameColour = $derived(paint(config.frameColour, 'var(--tile-accent, currentColor)', tile?.roles));
	const corners = (t?: TileLook) => (t ? t.radii.map((r) => `min(${r}px, 50%)`).join(' ') : undefined);
	// Outline (owner, 2026-10-15): a line of its own colour round the shape, `outline` px wide, by an SVG filter on a
	// wrapper (on the masked element itself the filter would run before the mask). Not for a photo filling the tile.
	const outline = $derived(fill ? 0 : Math.max(0, Number(config.outline) || 0));

	/** A site's address as typed, https:// added when left out; only web addresses. */
	const link = $derived.by(() => {
		const a = (config.href ?? '').trim();
		const full = a && !/^[a-z]+:/i.test(a) ? `https://${a}` : a;
		return full && safeUrl(full) ? full : '';
	});
	const targetEl = (target: string) => [...document.querySelectorAll<HTMLElement>(`[data-module="${CSS.escape(target)}"]`)].find((el) => !el.closest('dialog'));
	let missing = $state('');
	function act(e: MouseEvent) {
		const at = (e.currentTarget as HTMLElement).getBoundingClientRect();
		// Open: Settings, New module, a folder, or a module of this dashboard (`module:<id>`).
		const win = config.win || 'settings';
		if (!win.startsWith('module:')) return app?.openWindow(win, at);
		const target = win.slice(7);
		const kind = (app?.board().modules.find((m) => m.id === target)?.config as { simple?: { template: string } } | undefined)?.simple?.template;
		// Settings: its window (a big Settings tile is full of quick settings, not one button).
		if (kind === 'settings') return app?.openSettings(at);
		const el = targetEl(target)?.querySelector<HTMLElement>('button, a[href]');
		missing = el ? '' : 'That module is not on this dashboard any more: pick another in Edit.';
		el?.click();
	}
	const acts = $derived((config.click === 'site' && !!link) || config.click === 'open');
</script>

{#snippet art()}
	<div class="picture" class:fill style:--size="{size}%" style:opacity={(Number(config.logoOpacity) || 100) / 100} style:filter={outline ? `url(#${id}-outline)` : undefined} style:border={frame ? `${frame}px solid ${frameColour}` : undefined} style:border-radius={fill ? corners(tile) : undefined}>
		{#if !src}
			<span class="none"><Icon name="image" /></span>
		{:else if masked}
			<b class="mono" role="img" aria-label={gro ? 'gro logo' : 'picture'} style:mask-image="url('{src}')" style:mask-position={place} style:background={colour}></b>
		{:else}
			<img {src} alt="" draggable="false" style:object-position={place} />
		{/if}
	</div>
	{#if outline}
		<svg class="defs" aria-hidden="true">
			<filter id="{id}-outline" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
				<feMorphology in="SourceAlpha" operator="dilate" radius={outline} result="grown" />
				<feFlood style:flood-color={paint(config.outlineColour, 'currentColor', tile?.roles)} />
				<feComposite in2="grown" operator="in" result="line" />
				<feMerge><feMergeNode in="line" /><feMergeNode in="SourceGraphic" /></feMerge>
			</filter>
		</svg>
	{/if}
{/snippet}

{#if config.click === 'site' && link}
	<a class="room act" href={link} target={config.openIn === 'same' ? '_self' : '_blank'} rel="noreferrer" title={link}>{@render art()}</a>
{:else if acts}
	<button class="room act" title={missing || undefined} aria-label={config.win === 'new' ? 'Open New module' : config.win?.startsWith('folder:') ? 'Open the folder' : config.win?.startsWith('module:') ? 'Use the module picked in Edit' : 'Open Settings'} onclick={act}>{@render art()}</button>
{:else}
	<div class="room">{@render art()}</div>
{/if}

<style>
	.room {
		height: 100%;
		container-type: size;
	}

	/* One that does something: the whole tile is the button or link. */
	.act {
		all: unset;
		box-sizing: border-box;
		display: block;
		width: 100%;
		height: 100%;
		container-type: size;
		cursor: pointer;
	}

	.act:focus-visible {
		outline: 2px solid var(--tile-accent, var(--accent));
		outline-offset: -4px;
		border-radius: var(--radius-sm);
	}

	.picture {
		height: 100%;
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	/* Past the Inner space to the tile's own edge (the body's padding is that edge plus the Inner space); a Frame is
	   a border inside that. */
	.fill {
		box-sizing: border-box;
		margin: calc(-1 * min(var(--space), 8%));
		height: calc(100% + 2 * min(var(--space), 8%));
	}

	img,
	.mono {
		width: var(--size);
		height: var(--size);
		object-fit: contain;
		user-select: none;
	}

	.fill img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.mono {
		display: block;
		mask-repeat: no-repeat;
		mask-size: contain;
	}

	.defs {
		position: absolute;
		width: 0;
		height: 0;
	}

	.none {
		color: var(--muted);
		display: contents;
	}

	.none :global(svg) {
		width: 30%;
		height: 30%;
		max-width: 48px;
		max-height: 48px;
	}
</style>
