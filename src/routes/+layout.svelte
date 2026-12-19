<script lang="ts">
	// Every page: the base style (docs/DECISIONS.md, Design). The look is applied before anything is drawn,
	// from the copy kept in this browser, so the page does not flash in the default colours; each page
	// applies the dashboard's own look once it has loaded.
	import { applyLook, DEFAULT_LOOK, type Look } from '#lib/theme.js';
	// The bundled fonts (src/lib/theme.ts, FONTS). Variable fonts carry every weight in one file.
	import '@fontsource-variable/jetbrains-mono';
	import '@fontsource-variable/inter';
	import '@fontsource-variable/geist';
	import '@fontsource-variable/dm-sans';
	import '@fontsource-variable/manrope';
	import '@fontsource-variable/space-grotesk';
	import '@fontsource-variable/geist-mono';
	import '@fontsource-variable/fira-code';
	import '@fontsource/ibm-plex-mono/400.css';
	import '@fontsource/ibm-plex-mono/500.css';
	import '@fontsource/ibm-plex-mono/700.css';
	import '@fontsource/space-mono/400.css';
	import '@fontsource/space-mono/700.css';

	let { children } = $props();
	let cached: Look = DEFAULT_LOOK;
	try {
		// Each dashboard keeps its own look (owner, 2026-10-12): "/?d=<id>" has its own copy.
		const id = new URLSearchParams(location.search).get('d') ?? location.pathname.match(/^\/d\/([^/]+)/)?.[1];
		cached = { ...DEFAULT_LOOK, ...JSON.parse(localStorage.getItem(id && id !== 'home' ? `gro-look:${decodeURIComponent(id)}` : 'gro-look') ?? localStorage.getItem('gro-look') ?? '{}') };
	} catch {
		// no saved look (private window, blocked storage): the default is fine
	}
	applyLook(cached);
	import Confirm from '#lib/Confirm.svelte';
</script>

{@render children()}
<Confirm />

<style>
	:global(html),
	:global(body) {
		height: 100%;
	}

	:global(body) {
		margin: 0;
		background-color: var(--base);
		/* A picture behind the dashboard (Settings → Look), under its Dim veil; none by default. */
		background-image: var(--page-picture, none);
		background-size: cover;
		background-position: center;
		background-attachment: fixed;
		background-repeat: no-repeat;
		color: var(--text);
		font: 400 14px/1.5 var(--font);
		-webkit-font-smoothing: antialiased;
	}

	/* Scrollbars: a thin rounded thumb in faded text colour, no track and no arrows. Brave and Chrome take the
	   ::-webkit-scrollbar rules (they ignore them once scrollbar-color is set, hence the @supports);
	   Firefox takes scrollbar-width and scrollbar-color. */
	:global(::-webkit-scrollbar) {
		width: 6px;
		height: 6px;
	}
	:global(::-webkit-scrollbar-track),
	:global(::-webkit-scrollbar-corner) {
		background: transparent;
	}
	:global(::-webkit-scrollbar-thumb) {
		background: color-mix(in srgb, var(--page-muted) 45%, transparent);
		border-radius: 3px;
	}
	:global(::-webkit-scrollbar-thumb:hover) {
		background: var(--page-muted);
	}
	@supports not selector(::-webkit-scrollbar) {
		:global(*) {
			scrollbar-width: thin;
			scrollbar-color: color-mix(in srgb, var(--page-muted) 45%, transparent) transparent;
		}
	}

	/* Colour choices (Background in Modules and Edit group, Auto/Own colours): the colours themselves, the chosen one ringed and its word in bold (not colour alone). */
	:global(.swatches) {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 4px;
	}

	:global(.sw) {
		all: unset;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 7px;
		min-width: 0;
		padding: 6px 0 4px;
		border-radius: var(--radius-sm);
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
		cursor: pointer;
	}

	:global(.sw span) {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	:global(.sw i), :global(.sw input[type='color']) {
		width: var(--swatch);
		height: var(--swatch);
		border: 0;
		border-radius: 50%;
		box-shadow: var(--bead);
		outline: 2px solid transparent;
		outline-offset: 2px;
		transition: outline-color 0.15s, transform 0.15s;
	}

	/* None: an empty circle, struck through. */
	:global(.sw i.none) {
		background: linear-gradient(to top right, transparent calc(50% - 1px), var(--page-muted) calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px));
	}

	:global(.sw:hover i), :global(.sw:hover input[type='color']) {
		transform: scale(1.08);
	}

	:global(.sw[aria-pressed='true']), :global(.sw.on) {
		color: var(--text);
		font-weight: 700;
	}

	:global(.sw[aria-pressed='true'] i), :global(.sw.on input[type='color']) {
		outline-color: var(--accent);
	}

	:global(.sw:focus-visible) {
		outline: 2px solid var(--text);
	}

	/* An amount (DESIGN, Controls): every slider the same width, on the right of its row (design pass, 2026-10-24). */
	:global(.slider) {
		flex: none;
		width: 170px;
		margin-left: auto;
		accent-color: var(--accent);
	}

	/* On/off switch around a real checkbox (DESIGN, Controls): the words beside the track. */
	:global(.switch) {
		position: relative;
		display: flex;
		flex-direction: row;
		align-items: center;
		gap: 10px;
		margin: 4px 0;
		cursor: pointer;
	}

	:global(.switch input) {
		position: absolute;
		left: 0;
		z-index: 1;
		width: 36px;
		height: 22px;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}

	:global(.switch .track) {
		position: relative;
		flex: none;
		width: 36px;
		height: 22px;
		border-radius: 999px;
		background: color-mix(in srgb, var(--text) 20%, transparent);
		transition: background 0.2s;
	}

	:global(.switch .track::after) {
		content: '';
		position: absolute;
		top: 3px;
		left: 3px;
		width: 16px;
		height: 16px;
		border-radius: 50%;
		background: var(--text);
		transition: transform 0.2s, background 0.2s;
	}

	:global(.switch input:checked + .track) {
		background: var(--accent);
	}

	:global(.switch input:checked + .track::after) {
		transform: translateX(14px);
		background: var(--on-accent);
	}

	:global(.switch input:focus-visible + .track) {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}

	:global(::selection) {
		background: var(--primary);
		color: var(--on-primary);
	}

	:global(button),
	:global(input),
	:global(select),
	:global(textarea) {
		font: inherit;
		color: inherit;
	}

	/* Touch (UI review #10, 2026-11-23): a button that is only an icon (or a colour, with nothing in it) reaches 8 px further on every side, out of
	   sight, so a finger finds it (most were under 24 px, the WCAG minimum). Only for touch screens; the look is the
	   same. :where keeps it weaker than any component's own position or ::after. */
	@media (pointer: coarse) {
		:global(:where(button:has(> svg.i:only-child), button:empty)) {
			position: relative;
		}

		:global(:where(button:has(> svg.i:only-child), button:empty)::after) {
			content: '';
			position: absolute;
			inset: -8px;
		}

		/* A slider's thumb is easier to catch in a taller strip. */
		:global(:where(input[type='range'])) {
			min-height: 28px;
		}
	}

	/* A dropdown's open list is drawn by the browser on white: black words on it (owner, 2026-10-07), not the
	   page's light text colour, which it would take otherwise. */
	:global(select option) {
		color: #000;
		background: #fff;
	}

	/* Colour pickers are circles, filled with their colour. */
	/* One size for every colour circle: palette previews, pickers, the Background dots in Modules. */
	:global(:root) {
		--swatch: 22px;
		/* A colour circle's own light and shadow, like a bead: a faint light rim shows a dark colour on a dark
		   card, the shadow a light one on a light card. Shading, not an outline. */
		--bead: inset 0 0 0 1.5px rgb(255 255 255 / 0.2), 0 1px 3px rgb(0 0 0 / 0.5);
	}

	:global(input[type='color']) {
		flex: none;
		width: var(--swatch);
		height: var(--swatch);
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		box-shadow: var(--bead);
		overflow: hidden;
		cursor: pointer;
	}

	:global(input[type='color']::-webkit-color-swatch-wrapper) {
		padding: 0;
	}

	:global(input[type='color']::-webkit-color-swatch) {
		border: 0;
		border-radius: 50%;
		box-shadow: var(--bead);
	}

	:global(input[type='color']::-moz-color-swatch) {
		border: 0;
		border-radius: 50%;
		box-shadow: var(--bead);
	}

	/* ---- shared controls (use these classes everywhere) ---- */

	/* Segmented picker: a few short choices side by side (tile shape, depth, open in…). */
	:global(.seg) {
		display: inline-flex;
		padding: 2px;
		gap: 2px;
		border-radius: 999px;
		border: 0;
		background: var(--well);
	}

	:global(.seg button) {
		all: unset;
		padding: 3px 8px;
		border-radius: 999px;
		font-size: calc(13px * var(--text-scale, 1));
		color: var(--page-muted);
		cursor: pointer;
	}

	:global(.seg button[aria-pressed='true']) {
		background: var(--text);
		color: var(--base);
		font-weight: 700;
	}

	:global(.seg button:focus-visible) {
		outline: 2px solid var(--text);
		outline-offset: 1px;
	}
	:global(.btn) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		height: 34px;
		padding: 0 14px;
		border-radius: 999px;
		border: 0;
		background: color-mix(in srgb, var(--text) 10%, transparent);
		color: var(--text);
		font-weight: 700;
		font-size: calc(13px * var(--text-scale, 1));
		cursor: pointer;
		text-decoration: none;
		white-space: nowrap;
	}

	:global(.btn:hover) {
		background: color-mix(in srgb, var(--text) 16%, transparent);
	}

	:global(.btn.primary) {
		background: var(--primary);
		color: var(--on-primary);
		border-color: transparent;
	}

	:global(.btn.primary:hover) {
		background: color-mix(in srgb, var(--primary) 85%, #fff);
	}

	:global(.btn.ghost) {
		background: none;
	}

	:global(.btn.ghost:hover) {
		background: color-mix(in srgb, var(--text) 10%, transparent);
	}

	:global(.btn.danger) {
		color: var(--danger-text);
		background: color-mix(in srgb, var(--danger-text) 14%, transparent);
	}

	:global(.btn.icon) {
		width: 34px;
		padding: 0;
	}

	:global(.btn.small) {
		height: 28px;
		padding: 0 10px;
		font-size: calc(12px * var(--text-scale, 1));
	}

	:global(.btn.small.icon) {
		width: 28px;
		padding: 0;
	}

	:global(.btn:disabled) {
		opacity: 0.4;
		cursor: not-allowed;
	}

	:global(:focus-visible) {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}

	:global(.input) {
		width: 100%;
		box-sizing: border-box;
		min-height: 34px;
		padding: 6px 10px;
		border-radius: var(--radius-sm);
		border: 0;
		background: var(--well);
		color: var(--text);
		font-size: calc(13px * var(--text-scale, 1));
		outline: none;
	}

	:global(.input:focus) {
		box-shadow: 0 0 0 2px var(--focus);
	}

	/* A section inside a window: a card one shade off the window, instead of a dividing line. */
	:global(.card) {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
		padding: 14px;
		border-radius: var(--radius);
		background: var(--section);
	}

	/* In a window (not a creative tool's): a card looks like the dashboard's tiles (owner, 2026-11-05): the tiles'
	   colour, see-through, border and depth, its text, fields and chosen things worked out from that colour. */
	:global(dialog:not(.full) .card) {
		background: var(--card);
		border: var(--card-border);
		box-shadow: var(--card-shadow);
		color: var(--card-text);
		--text: var(--card-text);
		--page-muted: var(--card-muted);
		--accent: var(--card-accent);
		--on-accent: var(--card-on-accent);
		--focus: var(--card-accent);
		--well: var(--card-well);
		--section: var(--card-section);
		--base: var(--card-solid);
	}

	/* A card's title (owner's call, 2026-10-02): capitals, on the left. */
	:global(.card > h3) {
		margin: 0 0 4px;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}

	/* Text in windows, top to bottom (DESIGN, Type): a card's title; a group caption (.group: small grey
	   capitals naming a group of things); a setting's name (.caption: plain text colour, the thing you look
	   for); its value (.value) and the line saying what it does (small), grey. */
	:global(.group) {
		font-size: calc(11px * var(--text-scale, 1));
		font-weight: 500;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--page-muted);
	}

	/* A setting's name: capitals, 2 px under the window's body size (owner's call, 2026-10-02). A switch's
	   words are a setting's name too. Its value stays as written (5px, not 5PX). */
	:global(.caption),
	:global(.switch) {
		font-size: calc(1em - 2px);
		font-weight: 400;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	:global(.caption .value) {
		color: var(--page-muted);
		text-transform: none;
		letter-spacing: normal;
	}

	:global(.caption small),
	:global(.switch small) {
		display: block;
		font-size: calc(11px * var(--text-scale, 1));
		font-weight: 400;
		color: var(--page-muted);
		text-transform: none;
		letter-spacing: normal;
	}

	/* A floating panel: menus and the folder window. */
	:global(.panel) {
		color: var(--text);
		background: color-mix(in srgb, var(--panel) var(--panel-alpha), transparent);
		backdrop-filter: blur(var(--blur));
		border: 0;
		border-radius: var(--radius-lg);
		box-shadow: var(--float);
	}

	/* Line icons (Lucide style). */
	:global(svg.i) {
		width: 16px;
		height: 16px;
		flex: none;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
