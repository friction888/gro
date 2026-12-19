<script lang="ts">
	// Settings, an app module: a button that opens the Settings window. On a wide enough tile it says so too.
	// Quick settings (owner, 2026-10-16), all of them from 3 × 3 cells: Snapshot now, the Palette, Grid dots and
	// Status dots, the saved Themes (one click, asked first, as in Settings), the Background picture with its Dim,
	// and Corners, Gap and Solid. Each changes the dashboard at once, as Settings does; the rest stays in the window
	// (Settings at the top). A tile too small to show them all scrolls.
	import Icon from '#lib/Icon.svelte';
	import { getApp } from '#lib/app.js';
	import { send } from '#lib/send.js';
	import { ask } from '#lib/ask.svelte.js';
	import * as bg from '#lib/background.js';
	import { iconColourOn, PALETTES, coloursOf, paletteOf, type Look } from '#lib/theme.js';
	import { isWorn, wearing, type ThemeInfo } from '#lib/themes.js';
	import { takeSnapshot } from '#lib/snapshots.js';
	import type { ModuleProps } from '#lib/modules/contract.js';

	let { size, tile }: ModuleProps<Record<string, never>> = $props();
	const app = getApp();
	const open = (e: MouseEvent) => app?.openSettings((e.currentTarget as HTMLElement).getBoundingClientRect());

	/** Half-cells: every quick setting from 3 × 3 cells (owner, 2026-10-16: one size, the large one; no middle step). */
	const quick = $derived(size.w >= 6 && size.h >= 6);
	const look = $derived(app?.look());
	const dashId = $derived(app?.dashboard() ?? 'home');
	const set = (change: Partial<Look>) => app?.setLook(change);

	let themes = $state<ThemeInfo[]>([]);
	$effect(() => {
		if (!quick) return;
		fetch('/api/themes')
			.then((r) => (r.ok ? r.json() : []))
			.then((list: ThemeInfo[]) => (themes = list))
			.catch(() => {});
		fetch('/api/palettes') // built-in palettes deleted in Settings stay out here too
			.then((r) => (r.ok ? r.json() : []))
			.then((list: string[]) => (hidden = list))
			.catch(() => {});
	});
	let hidden = $state<string[]>([]);
	let note = $state('');
	async function useTheme(t: ThemeInfo) {
		if (!(await ask(`Use the theme “${t.name}”?`, 'This dashboard’s look is replaced: colours, font, tiles and background picture. Save the look you have now as a theme first to keep it.', 'Use'))) return;
		const res = await send(`/api/themes/${t.id}?d=${encodeURIComponent(dashId)}`, 'POST').catch(() => null);
		if (!res?.ok) return void (note = 'The theme could not be used.');
		const used: { look: ThemeInfo['look']; picture?: string } = await res.json();
		set(wearing(used.look, used.picture));
		note = '';
	}
	async function snapshot() {
		note = (await takeSnapshot(`Snapshot ${new Date().toLocaleString()}`, app?.current())) ? 'Snapshot saved.' : 'The snapshot could not be saved.';
		setTimeout(() => (note = ''), 3000);
	}
	let pictureFile = $state<HTMLInputElement>();
	async function picture(file: File) {
		note = 'Putting the picture in…';
		const r = await bg.pictureFromFile(dashId, file);
		if ('problem' in r) return void (note = r.problem);
		set({ picture: r.set });
		note = '';
	}
	async function noPicture() {
		await bg.removePicture(dashId);
		set({ picture: undefined });
	}
</script>

{#if !quick || !look}
	<!-- The icon is 80% as tall as a Search field beside it would be (30 of 38 px, less on a lower tile), so a thin
		 tile does not shrink it (owner's calls, 2026-09-30). -->
	<button class="settings" aria-label="Settings" title="Settings" onclick={open} style:font-size="{Math.min(size.width / 5, size.height / 2.2, 22)}px" style:--icon={size.width >= 120 ? '1.3em' : `${Math.round(Math.min(size.height, size.width, 38) * 0.8)}px`}>
		<Icon name="settings" />{#if size.width >= 120}<span>Settings</span>{/if}
	</button>
{:else}
	<div class="wrap">
	<div class="quick" role="region" aria-label="Quick settings" style:--on-tile-accent={tile ? iconColourOn(tile.accent) : undefined}>
		<div class="top">
			<button class="all" onclick={open} title="All settings"><Icon name="settings" />Settings</button>
			<button class="icon-btn" onclick={snapshot} aria-label="Snapshot now" title="Snapshot now: save the dashboard as it is"><Icon name="camera" /></button>
		</div>
		{#if note}<p class="note" role="status">{note}</p>{/if}

		<!-- Two stacks side by side on a wide tile; one column (in this order) otherwise. -->
		<div class="col">
		<section class="block" style:order="1" aria-label="Palette">
			<h4>Palette</h4>
			<div class="swatches" role="group" aria-label="Palette">
				{#each Object.entries(PALETTES).filter(([name]) => !hidden.includes(name)) as [name, colours] (name)}
					<button class="swatch" aria-pressed={!look.custom && look.palette === name} aria-label={name} title={name} onclick={() => set({ palette: name, custom: undefined })} style:background="conic-gradient({colours.map((c, k) => `${c} ${(k * 100) / colours.length}% ${((k + 1) * 100) / colours.length}%`).join(', ')})"></button>
				{/each}
			</div>
		</section>
		<section class="block" style:order="3" aria-label="Themes">
			<h4>Themes</h4>
			{#if themes.length}
				<div class="chips" role="group" aria-label="Themes">
					{#each themes as t (t.id)}
						{@const colours = coloursOf({ ...look, ...wearing(t.look) } as Look)}
						<button class="chip" aria-pressed={isWorn(look, t)} aria-label="Use the theme {t.name}" title={t.name} onclick={() => useTheme(t)}>
							<span class="strip">{#each colours as c, k (k)}<i style:background={c}></i>{/each}</span>
							<span class="name">{t.name}</span>
						</button>
					{/each}
				</div>
			{:else}
				<p class="hint">None yet: save the look as a theme in Settings.</p>
			{/if}
		</section>

			<section class="block" style:order="5" aria-label="Tiles">
				<h4>Tiles</h4>
				<label class="slide"><span>Corners</span><b>{look.corners}px</b>
					<input type="range" min="0" max="40" step="1" aria-label="Corners" value={look.corners} oninput={(e) => set({ corners: +e.currentTarget.value })} />
				</label>
				<label class="slide"><span>Gap</span><b>{look.gap}px</b>
					<input type="range" min="0" max="20" step="1" aria-label="Gap" value={look.gap} oninput={(e) => set({ gap: +e.currentTarget.value })} />
				</label>
				<label class="slide"><span>Solid</span><b>{look.solid}%</b>
					<input type="range" min="0" max="100" step="5" aria-label="Solid" value={look.solid} oninput={(e) => set({ solid: +e.currentTarget.value })} />
				</label>
			</section>
		</div>
		<div class="col">
		<div class="toggles" style:order="2">
			<button class="toggle" aria-pressed={look.dots} onclick={() => set({ dots: !look.dots })}><Icon name="circles" /><span>Grid dots</span></button>
			<button class="toggle" aria-pressed={look.statusDots} onclick={() => set({ statusDots: !look.statusDots })}><Icon name="activity" /><span>Status dots</span></button>
		</div>
			<section class="block" style:order="4" aria-label="Background picture">
				<h4>Background picture</h4>
				<div class="picture">
					<span class="thumb" class:none={!look.picture}>{#if !look.picture}<Icon name="image" />{/if}</span>
					<div class="picture-acts">
						<button class="act" onclick={() => pictureFile?.click()}>{look.picture ? 'Change' : 'Choose'}</button>
						{#if look.picture}<button class="act" onclick={noPicture} aria-label="Delete background picture"><Icon name="trash" />Delete</button>{/if}
					</div>
				</div>
				<input type="file" accept="image/*" hidden aria-label="Background picture file" bind:this={pictureFile} onchange={(e) => { const f = e.currentTarget.files?.[0]; if (f) picture(f); e.currentTarget.value = ''; }} />
				<label class="slide" class:off={!look.picture}><span>Dim</span><b>{look.pictureDim}%</b>
					<input type="range" min="0" max="90" step="5" aria-label="Dim" disabled={!look.picture} value={look.pictureDim} oninput={(e) => set({ pictureDim: +e.currentTarget.value })} />
				</label>
			</section>
		</div>




	</div>
	</div>
{/if}

<style>
	.settings {
		all: unset;
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4em;
		font-weight: 700;
		cursor: pointer;
	}

	.settings :global(svg.i) {
		flex: none;
		width: var(--icon);
		height: var(--icon);
	}

	/* Quick settings (owner, 2026-10-16; DESIGN): a control centre in the tile. Blocks in a shade of the tile (no lines),
	   toggles as square tiles filled in the accent when on, palettes as round swatches, sliders with their value at
	   the end. One scrolling column; two columns when the tile is wide enough. */
	.wrap {
		height: 100%;
		container-type: inline-size;
	}

	.quick {
		height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		align-items: start;
		gap: 8px;
		font-size: calc(13px * var(--text-scale, 1));
	}

	.top {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.all,
	.act,
	.icon-btn,
	.toggle,
	.chip,
	.swatch {
		all: unset;
		box-sizing: border-box;
		cursor: pointer;
		transition: background 120ms ease-out, box-shadow 120ms ease-out, transform 120ms ease-out;
	}

	.all {
		flex: 1;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 32px;
		padding: 0 12px;
		border-radius: 999px;
		background: var(--tile-accent, currentColor);
		color: var(--on-tile-accent, inherit);
		font-weight: 700;
	}

	.icon-btn {
		flex: none;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.all :global(svg.i),
	.icon-btn :global(svg.i),
	.act :global(svg.i) {
		width: 16px;
		height: 16px;
	}

	.all:hover {
		filter: brightness(1.08);
	}

	.icon-btn:hover,
	.act:hover {
		background: color-mix(in srgb, currentColor 18%, transparent);
	}

	.block {
		display: grid;
		gap: 8px;
		padding: 10px;
		border-radius: calc(var(--radius-sm, 6px) + 2px);
		background: color-mix(in srgb, currentColor 6%, transparent);
	}

	h4 {
		margin: 0;
		font-size: 0.75em;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--muted);
	}

	.note,
	.hint {
		margin: 0;
		font-size: 0.9em;
		color: var(--muted);
	}

	/* Palettes: round swatches, each its five colours as slices; the one in use ringed. */
	.swatches {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(26px, 1fr));
		gap: 8px;
	}

	.swatch {
		aspect-ratio: 1;
		max-width: 34px;
		border-radius: 50%;
		box-shadow: var(--bead, none);
	}

	.swatch:hover {
		transform: scale(1.08);
	}

	.swatch[aria-pressed='true'] {
		box-shadow: 0 0 0 2px var(--tile-accent, currentColor);
	}

	/* On/off: square tiles, the accent when on. */
	.toggles {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}

	.toggle {
		display: grid;
		gap: 6px;
		align-content: space-between;
		min-height: 56px;
		padding: 10px;
		border-radius: calc(var(--radius-sm, 6px) + 2px);
		background: color-mix(in srgb, currentColor 6%, transparent);
		font-weight: 600;
	}

	.toggle :global(svg.i) {
		width: 18px;
		height: 18px;
	}

	.toggle:hover {
		background: color-mix(in srgb, currentColor 12%, transparent);
	}

	.toggle[aria-pressed='true'] {
		background: var(--tile-accent, currentColor);
		color: var(--on-tile-accent, inherit);
	}

	.chips {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(6.5em, 1fr));
		gap: 6px;
	}

	.chip {
		min-width: 0;
		display: grid;
		gap: 6px;
		padding: 8px;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
	}

	.chip:hover {
		background: color-mix(in srgb, currentColor 13%, transparent);
	}

	.chip[aria-pressed='true'] {
		box-shadow: inset 0 0 0 2px var(--tile-accent, currentColor);
		font-weight: 700;
	}

	.strip {
		display: flex;
		height: 10px;
		border-radius: 999px;
		overflow: hidden;
	}

	.strip i {
		flex: 1;
	}

	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.9em;
	}

	/* The picture as it is now, its Dim shown too. */
	.picture {
		display: grid;
		grid-template-columns: minmax(0, 40%) minmax(0, 1fr);
		gap: 8px;
		align-items: stretch;
	}

	.thumb {
		aspect-ratio: 16 / 10;
		border-radius: var(--radius-sm, 6px);
		background: var(--page-picture, none) center / cover;
	}

	.thumb.none {
		display: grid;
		place-items: center;
		background: color-mix(in srgb, currentColor 8%, transparent);
		color: var(--muted);
	}

	.picture-acts {
		display: grid;
		align-content: center;
		gap: 6px;
	}

	.act {
		min-width: 0;
		overflow: hidden;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 30px;
		padding: 0 10px;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 10%, transparent);
		font-weight: 600;
	}

	.slide {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 2px 8px;
	}

	.slide b {
		font-weight: 400;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	.slide input {
		grid-column: 1 / -1;
		width: 100%;
		min-width: 0;
		margin: 0;
		accent-color: var(--tile-accent, currentColor);
	}

	.slide.off {
		opacity: 0.45;
	}

	.all:focus-visible,
	.act:focus-visible,
	.icon-btn:focus-visible,
	.toggle:focus-visible,
	.chip:focus-visible,
	.swatch:focus-visible {
		outline: 2px solid var(--tile-accent, currentColor);
		outline-offset: 2px;
	}

	.col {
		display: contents;
	}

	/* Nothing wider than the tile: rows and their sliders shrink to fit. */
	.quick > *,
	.col > *,
	.block > *,
	.toggles > * {
		min-width: 0;
	}

	/* A wide tile: two stacks of blocks side by side, each as tall as its own blocks. */
	@container (min-width: 520px) {
		.quick {
			grid-template-columns: 1fr 1fr;
		}

		.quick .top,
		.quick .note {
			grid-column: 1 / -1;
		}

		.quick .col {
			display: grid;
			align-content: start;
			gap: 8px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.all,
		.act,
		.icon-btn,
		.toggle,
		.chip,
		.swatch {
			transition: none;
		}
	}
</style>
