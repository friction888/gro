<script lang="ts">
	// The Palettes tool (owner's calls, 2026-10-06; rules in palettes.ts), in its window. A quick tool for
	// designers: colour bars (2 to 7), each with a lock, its hex to type or copy and a colour picker; Generate (or
	// the space bar) makes new colours for the bars not locked, steered by filters; a photo's colours; every pair's
	// WCAG contrast; saved palettes; export; and "Set in gro" as a bonus. Everything is kept in the module's values.
	import { picker } from '#lib/ColourPicker.svelte';
	import { copyText } from '#lib/copy.js';
	import Icon from '#lib/Icon.svelte';
	import { getApp } from '#lib/app.js';
	import { ask } from '#lib/ask.svelte.js';
	import { iconColourOn } from '#lib/theme.js';
	import { clash, cleanHex, exportAs, FILTERS, toggle, generate, MAX, MIN, pairs, photoColours, readColours, readSaved, ROLES, roles, move } from '#lib/modules/palettes.js';
	import Studio from '#lib/modules/Studio.svelte';
	import ModeMenu from '#lib/modules/ModeMenu.svelte';
	import { getContext } from 'svelte';
	import { into } from '#lib/portal.js';
	import SendTo from '#lib/modules/SendTo.svelte';

	let { values, set }: { values: Record<string, unknown>; set: (key: string, value: string) => void } = $props();
	const app = getApp();
	// Read once: the tool is made fresh each time the window opens, and keeps its own state from there.
	const stored = (key: string) => values[key];

	// The Coolors palette the owner started from, until the first Generate.
	let colours = $state(readColours(stored('colours')) ?? ['#BEBBBB', '#444054', '#2F243A', '#FAC9B8', '#DB8A74']);
	let locked = $state<boolean[]>(((): boolean[] => { try { return JSON.parse(String(stored('locked') || '[]')); } catch { return []; } })());
	let filters = $state<string[]>(((): string[] => { try { return JSON.parse(String(stored('filters') || '[]')); } catch { return []; } })());
	let saved = $state(readSaved(stored('saved')));
	let view = $state<'bars' | 'contrast'>('bars');
	let panel = $state<'' | 'export' | 'gro'>('');
	// In draw's layout (owner, 2026-11-22): Bars or Contrast is the mode menu beside the title; Generate, Photo and
	// Save are the tools' column; Filters and Saved the settings column.
	const middle = getContext<(() => HTMLElement | undefined) | undefined>('modal-middle');
	const VIEWS = [
		{ id: 'bars', name: 'Bars', about: 'The colours side by side, to lock, pick and move', icon: 'palette' as const },
		{ id: 'contrast', name: 'Contrast', about: 'Every pair, and how well it reads', icon: 'type' as const }
	];
	let note = $state('');

	const keep = () => (set('colours', JSON.stringify(colours)), set('locked', JSON.stringify(locked)));
	const say = (s: string) => ((note = s), setTimeout(() => note === s && (note = ''), 1800));

	function regenerate() {
		colours = generate(colours.length, colours.map((c, i) => (locked[i] ? c : null)), filters);
		keep();
	}
	function setColour(i: number, c: string | null) {
		if (!c) return;
		colours[i] = c;
		keep();
	}
	function add() {
		if (colours.length >= MAX) return;
		colours = [...colours, generate(colours.length + 1, [...colours], filters).at(-1)!];
		keep();
	}
	function drop(i: number) {
		if (colours.length <= MIN) return;
		colours = colours.filter((_, k) => k !== i);
		locked = locked.filter((_, k) => k !== i);
		keep();
	}
	// Filters that clash (Dark mode and Light mode…): choosing one turns the others off, and says so.
	let swapped = $state('');
	function toggleFilter(f: string) {
		const t = toggle(filters, f);
		filters = t.filters;
		swapped = t.dropped.length ? `${f} replaced ${t.dropped.map((d) => d.name).join(' and ')}: ${t.dropped[0]!.why}.` : '';
		set('filters', JSON.stringify(filters));
	}
	/** The filter that is on and clashes with `f`, and why, or null. */
	const against = (f: string) => {
		for (const o of filters) {
			const why = clash(f, o);
			if (why) return { name: o, why };
		}
		return null;
	};

	// Copy (src/lib/copy.ts works over plain http too), then say so.
	async function copy(text: string, what: string) {
		await copyText(text);
		say(`Copied ${what}`);
	}

	// A photo: shrunk to 120 px on a canvas, its main colours counted.
	let photoInput = $state<HTMLInputElement>();
	async function fromPhoto(file: File | undefined) {
		if (!file?.type.startsWith('image/')) return;
		const img = await createImageBitmap(file).catch(() => null);
		if (!img) return say('That picture could not be read');
		const k = 120 / Math.max(img.width, img.height);
		const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) });
		const g = c.getContext('2d')!;
		g.drawImage(img, 0, 0, c.width, c.height);
		const found = photoColours(g.getImageData(0, 0, c.width, c.height).data, colours.length);
		if (found.length >= MIN) [colours, locked] = [found, []];
		keep();
	}
	let dragging = $state(false);

	// Moving a colour (owner, 2026-10-14): press a bar and drag it left or right (up or down on a phone); the bars change places as it
	// passes them, its lock going with it. Pointer events (gro's way of dragging); a press on its buttons or hex,
	// or one that does not move 6 px, is not a drag.
	let bars = $state<HTMLDivElement>();
	let moving = $state(-1);
	function grab(e: PointerEvent, i: number) {
		if (e.button !== 0 || (e.target as Element).closest('button, input, label')) return;
		const [x0, y0] = [e.clientX, e.clientY];
		let at = i;
		const bar = e.currentTarget as HTMLElement;
		const go = (m: PointerEvent) => {
			if (moving < 0 && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
			moving = at;
			const slots = [...bars!.querySelectorAll<HTMLElement>('.colour')].map((b) => b.getBoundingClientRect());
			// Side by side, or one under another on a phone: the slot under the pointer either way.
			const to = slots.findIndex((r) => m.clientX >= r.left && m.clientX < r.right && m.clientY >= r.top && m.clientY < r.bottom);
			if (to >= 0 && to !== at) {
				colours = move(colours, at, to);
				locked = move(Array.from({ length: colours.length }, (_, k) => !!locked[k]), at, to);
				at = to;
				moving = to;
			}
		};
		const done = () => {
			bar.removeEventListener('pointermove', go);
			if (moving >= 0) keep();
			moving = -1;
		};
		bar.setPointerCapture(e.pointerId);
		bar.addEventListener('pointermove', go);
		bar.addEventListener('lostpointercapture', done, { once: true });
	}

	// Space generates, unless typing somewhere.
	function onkey(e: KeyboardEvent) {
		if (e.key !== ' ' || (e.target as Element).closest?.('input, textarea, select, button')) return;
		e.preventDefault();
		regenerate();
	}

	function save() {
		if (saved.some((p) => p.join() === colours.join())) return say('Already saved');
		saved = [[...colours], ...saved];
		set('saved', JSON.stringify(saved));
		say('Saved');
	}
	async function unsave(i: number) {
		if (!(await ask('Delete this saved palette?', 'The colours on the bars stay as they are.', 'Delete'))) return;
		saved = saved.filter((_, k) => k !== i);
		set('saved', JSON.stringify(saved));
	}

	// Set in gro: which colour is which role (guessed, then clicked through), applied with an Undo.
	let mapping = $state<number[]>([]);
	let before = $state<{ palette: string; custom?: string[] } | null>(null);
	let groName = $state('');
	const openGro = () => ((mapping = roles(colours)), (panel = panel === 'gro' ? '' : 'gro'));
	const cycle = (r: number) => (mapping[r] = (mapping[r]! + 1) % colours.length);
	const chosen = () => mapping.map((i) => colours[i]!);
	function setInGro() {
		if (!app) return;
		const l = app.look();
		before = { palette: l.palette, custom: l.custom };
		app.setLook({ custom: chosen() });
		say('Set in gro');
	}
	function undoGro() {
		if (!app || !before) return;
		app.setLook({ palette: before.palette, custom: before.custom });
		before = null;
		say('Back as it was');
	}
	// Saved as a theme (owner, 2026-11-18: Themes the one place to save a look): the dashboard's look in these colours.
	async function saveInGro() {
		if (!app) return;
		const name = groName.trim() || 'Palette';
		const res = await fetch('/api/themes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, look: { ...app.look(), custom: chosen(), picture: undefined }, dashboard: app.current()?.id ?? 'home' }) }).catch(() => null);
		if (!res?.ok) return say('Could not save it');
		groName = '';
		say(`Saved in Settings → Themes as “${name}”`);
	}

	const BADGE = { AAA: 'up', AA: 'up', Large: 'mid', Fail: 'down' } as const;
</script>

<svelte:window onkeydown={onkey} />

{#snippet opens(name: '' | 'export' | 'gro', label: string, onclick: () => void)}
	<button class="btn opens" aria-expanded={panel === name} onclick={onclick}>{label}<Icon name="down" /></button>
{/snippet}

<div class="views" use:into={middle}><ModeMenu items={VIEWS} value={view} onpick={(v) => (view = v as 'bars' | 'contrast')} /></div>

<Studio>
	{#snippet top()}
		<SendTo from="palettes" parcel={() => ({ kind: 'colours', name: 'palette', colours: [...colours] })} />
		{@render opens('export', 'Export', () => (panel = panel === 'export' ? '' : 'export'))}
		{#if app}{@render opens('gro', 'Set in gro', openGro)}{/if}
	{/snippet}
	{#snippet rail()}
		<button class="tool" onclick={regenerate} title="New colours for the bars not locked (space)"><Icon name="shuffle" />Generate</button>
		<button class="tool" onclick={() => photoInput?.click()} title="Take the colours from a photo"><Icon name="image" />Photo</button>
		<button class="tool" onclick={save} title="Keep this palette"><Icon name="bookmark" />Save</button>
	{/snippet}
	{#snippet side()}
		<input type="file" accept="image/*" hidden aria-label="Photo to take colours from" bind:this={photoInput} onchange={(e) => (fromPhoto(e.currentTarget.files?.[0]), (e.currentTarget.value = ''))} />
		{#if note}<p class="note" aria-live="polite">{note}</p>{/if}
		{#if panel === 'export'}
			<div class="pane row" aria-label="Export">
				<span class="group">Copy as</span>
				<button class="btn small" onclick={() => copy(exportAs(colours, 'css'), 'CSS variables')}><Icon name="copy" />CSS variables</button>
				<button class="btn small" onclick={() => copy(exportAs(colours, 'hex'), 'hex list')}><Icon name="copy" />Hex list</button>
				<button class="btn small" onclick={() => copy(exportAs(colours, 'json'), 'JSON')}><Icon name="copy" />JSON</button>
			</div>
		{:else if panel === 'gro'}
			<div class="pane gro" aria-label="Set in gro">
				<div class="roles">
					{#each ROLES as r, k (r)}
						<button class="role" onclick={() => cycle(k)} title="Click for another colour">
							<i style:background={colours[mapping[k]!]}></i><span>{r}</span>
						</button>
					{/each}
				</div>
				<div class="row">
					<button class="btn small primary" onclick={setInGro}><Icon name="check" />Set in gro</button>
					{#if before}<button class="btn small" onclick={undoGro}><Icon name="undo" />Undo</button>{/if}
					<span class="gap"></span>
					<input class="input" aria-label="Theme name" placeholder="Name" bind:value={groName} />
					<button class="btn small" onclick={saveInGro}><Icon name="bookmark" />Save as theme</button>
				</div>
			</div>
		{/if}

		<div class="set" aria-label="Filters">
			<span class="row spread"><span class="caption">Filters</span>{#if filters.length}<button class="btn small ghost" onclick={() => ((filters = []), (swapped = ''), set('filters', '[]'))}><Icon name="x" />Clear</button>{/if}</span>
			{#each FILTERS as [group, names] (group)}
				<div class="fgroup"><span class="group">{group}</span><div class="chips-row">
					{#each names as f (f)}
						{@const no = filters.includes(f) ? null : against(f)}
						<button class="chip" class:clashes={!!no} aria-pressed={filters.includes(f)} title={no ? `Can't go with ${no.name}: ${no.why}. Choosing it turns ${no.name} off.` : undefined} onclick={() => toggleFilter(f)}>{f}</button>
					{/each}</div>
				</div>
			{/each}
			<p class="why" aria-live="polite">{swapped || (filters.length ? 'Crossed-out filters clash with one that is on: choosing one turns the other off.' : 'Pick any to steer Generate. Some clash, like Dark mode and Light mode: then only one can be on.')}</p>
		</div>
		{#if saved.length}
			<div class="saved" aria-label="Saved palettes">
				<span class="group">Saved</span>
				{#each saved as p, i (p.join())}
					<span class="keep">
						<button class="mini" aria-label="Use {p.join(' ')}" title={p.join(' ')} onclick={() => ((colours = [...p]), (locked = []), keep())}>{#each p as c, k (k)}<i style:background={c}></i>{/each}</button>
						<button class="del" aria-label="Delete saved {p.join(' ')}" onclick={() => unsave(i)}><Icon name="x" /></button>
					</span>
				{/each}
			</div>
		{/if}
	{/snippet}

	{#if view === 'contrast'}
		<ul class="pairs" aria-label="Contrast">
			{#each pairs(colours) as p (p.fg + p.bg)}
				<li>
					<span class="sample" style:background={p.bg} style:color={p.fg}>Aa</span>
					<span class="hexes">{p.fg} on {p.bg}</span>
					<span class="ratio">{p.ratio.toFixed(2)}</span>
					<span class="level {BADGE[p.level]}">{p.level}</span>
				</li>
			{/each}
		</ul>
	{:else}
		<!-- svelte-ignore a11y_no_static_element_interactions (dropping a photo; the Photo button does the same) -->
		<div class="bars" bind:this={bars} class:dragging ondragover={(e) => (e.preventDefault(), (dragging = true))} ondragleave={() => (dragging = false)} ondrop={(e) => (e.preventDefault(), (dragging = false), fromPhoto(e.dataTransfer?.files[0]))}>
			{#each colours as c, i (i)}
				<!-- svelte-ignore a11y_no_static_element_interactions (moving by dragging; the order can also be typed in the hexes) -->
				<div class="colour" class:moving={moving === i} style:background={c} style:color={iconColourOn(c)} onpointerdown={(e) => grab(e, i)}>
					<div class="tools">
						{#if colours.length > MIN}<button aria-label="Remove {c}" title="Take this colour out" onclick={() => drop(i)}><Icon name="x" /></button>{/if}
						<button aria-label="{locked[i] ? 'Unlock' : 'Lock'} {c}" aria-pressed={!!locked[i]} title={locked[i] ? 'Locked: Generate keeps it' : 'Lock it'} onclick={() => ((locked[i] = !locked[i]), keep())}><Icon name={locked[i] ? 'lock' : 'unlock'} /></button>
						<button aria-label="Copy {c}" title="Copy" onclick={() => copy(c, c)}><Icon name="copy" /></button>
						<label class="pick" title="Pick a colour"><Icon name="pencil" /><input type="color" use:picker aria-label="Pick colour {i + 1}" value={c.toLowerCase()} oninput={(e) => (colours[i] = cleanHex(e.currentTarget.value) ?? c)} onchange={(e) => setColour(i, cleanHex(e.currentTarget.value))} /></label>
					</div>
					<input class="hex" aria-label="Colour {i + 1}" value={c.slice(1)} spellcheck="false" maxlength="7" onchange={(e) => setColour(i, cleanHex(e.currentTarget.value))} onfocus={(e) => e.currentTarget.select()} />
				</div>
			{/each}
			{#if colours.length < MAX}<button class="add" aria-label="Add a colour" title="Add a colour" onclick={add}><Icon name="plus" /></button>{/if}
			{#if dragging}<p class="drop">Drop the photo to take its colours</p>{/if}
		</div>
	{/if}
</Studio>

<style>
	.bar,
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}

	.bar :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	.gap {
		flex: 1;
		min-width: 8px;
		text-align: center;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	.views {
		display: flex;
	}

	/* The settings column's parts, as draw's: a small caption over each. */
	.set {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.row.spread {
		justify-content: space-between;
	}

	.set :global(svg.i) {
		width: 14px;
		height: 14px;
	}

	.note {
		margin: 0;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	/* A button that opens a panel: the ▾ at its end turns over while the panel is open, and the button takes the
	   panel's shade, so they read as one. */
	.opens {
		gap: 6px;
		padding-right: 10px;
	}

	.opens :global(svg.i) {
		width: 14px;
		height: 14px;
		opacity: 0.7;
		transition: transform 150ms ease-out;
	}

	.opens[aria-expanded='true'] {
		background: var(--section);
	}

	.opens[aria-expanded='true'] :global(svg.i) {
		transform: rotate(180deg);
	}

	@media (prefers-reduced-motion: reduce) {
		.opens :global(svg.i) {
			transition: none;
		}
	}

	/* Panels under the toolbar: a card a shade off the window, never a line. */
	/* An opened panel (not `.panel`, the floating menus' style): the window's section shade. */
	.pane {
		padding: 10px 12px;
		border-radius: var(--radius);
		background: var(--section);
	}

	.pane :global(svg.i) {
		width: 14px;
		height: 14px;
	}

	/* Each group's name on its own line, its filters under it, so every row starts at the same edge (owner, 2026-11-23). */
	.fgroup {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.chips-row {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
	}

	.group {
		margin-right: 4px;
	}

	.chip {
		all: unset;
		padding: 4px 10px;
		border-radius: 999px;
		background: var(--well);
		color: var(--page-muted);
		font-size: calc(12px * var(--text-scale, 1));
		cursor: pointer;
	}

	.chip[aria-pressed='true'] {
		background: var(--text);
		color: var(--base);
		font-weight: 700;
	}

	.chip:focus-visible {
		outline: 2px solid var(--focus);
	}

	/* Clashes with a filter that is on: still there to choose (it would take that one's place), but faded and
	   crossed through, its reason on pointing. */
	.chip.clashes {
		opacity: 0.45;
		text-decoration: line-through;
		text-decoration-thickness: 1px;
	}

	.chip.clashes:hover,
	.chip.clashes:focus-visible {
		opacity: 0.8;
	}

	.why {
		flex-basis: 100%;
		margin: 0;
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	.gro {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.roles {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.role {
		all: unset;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 4px 12px 4px 4px;
		border-radius: 999px;
		background: var(--well);
		font-size: calc(12px * var(--text-scale, 1));
		cursor: pointer;
	}

	.role i {
		width: 22px;
		height: 22px;
		border-radius: 50%;
		box-shadow: var(--bead);
	}

	.gro .input {
		width: 160px;
	}

	/* The colour bars: as tall as the window allows, like Coolors. */
	.bars {
		position: relative;
		flex: 1;
		min-height: 180px;
		display: flex;
		border-radius: var(--radius);
		overflow: hidden;
	}

	.colour {
		flex: 1;
		min-width: 0;
		cursor: grab;
		touch-action: none;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		align-items: center;
		gap: 14px;
		padding: 18px 4px;
	}

	/* The bar being moved: lifted a little. */
	.colour.moving {
		cursor: grabbing;
		position: relative;
		z-index: 1;
		box-shadow: 0 0 0 3px var(--accent), var(--float);
	}

	.tools {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
	}

	/* The tools show faintly until the bar is pointed at; a lock that is on always shows, filled. */
	.tools > * {
		opacity: 0.55;
		transition: opacity 120ms ease-out;
	}

	.colour:hover .tools > *,
	.colour:focus-within .tools > *,
	.tools button[aria-pressed='true'] {
		background: color-mix(in srgb, currentColor 24%, transparent);
	}

	.tools button,
	.pick {
		all: unset;
		position: relative;
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 50%;
		cursor: pointer;
		color: inherit;
	}

	.tools button:hover,
	.pick:hover {
		background: color-mix(in srgb, currentColor 16%, transparent);
	}

	.tools button:focus-visible,
	.pick:focus-within {
		outline: 2px solid currentColor;
	}

	.tools :global(svg.i) {
		width: 17px;
		height: 17px;
	}

	.tools button[aria-pressed='true'] {
		opacity: 1;
	}

	.pick input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}

	.hex {
		width: 100%;
		max-width: 8ch;
		padding: 4px;
		border: 0;
		border-radius: 6px;
		background: none;
		color: inherit;
		font: inherit;
		font-size: calc(17px * var(--text-scale, 1));
		font-weight: 700;
		letter-spacing: 0.04em;
		text-align: center;
		text-transform: uppercase;
	}

	.hex:focus {
		outline: 2px solid currentColor;
	}

	.add {
		all: unset;
		width: 44px;
		display: grid;
		place-items: center;
		background: var(--well);
		color: var(--page-muted);
		cursor: pointer;
	}

	.add:hover {
		color: var(--text);
	}

	.drop {
		position: absolute;
		inset: 0;
		margin: 0;
		display: grid;
		place-items: center;
		background: color-mix(in srgb, var(--base) 70%, transparent);
		color: var(--text);
		font-weight: 700;
	}

	/* Contrast: every pair, best first. */
	.pairs {
		flex: 1;
		min-height: 0;
		margin: 0;
		padding: 0;
		list-style: none;
		overflow-y: auto;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
		align-content: start;
		gap: 6px;
	}

	.pairs li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 10px 6px 6px;
		border-radius: var(--radius-sm);
		background: var(--section);
		font-size: calc(12px * var(--text-scale, 1));
	}

	.sample {
		flex: none;
		width: 44px;
		padding: 6px 0;
		border-radius: 6px;
		text-align: center;
		font-weight: 800;
		font-size: calc(15px * var(--text-scale, 1));
	}

	.hexes {
		flex: 1;
		color: var(--page-muted);
	}

	.ratio {
		font-variant-numeric: tabular-nums;
		font-weight: 700;
	}

	.level {
		min-width: 3.6em;
		padding: 2px 8px;
		border-radius: 999px;
		text-align: center;
		font-size: 0.9em;
		font-weight: 700;
		background: var(--well);
	}

	.level.up {
		color: var(--status-up);
	}

	.level.down {
		color: var(--status-down);
	}

	.level.mid {
		color: var(--accent);
	}

	.saved {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.keep {
		position: relative;
		display: inline-flex;
	}

	.mini {
		all: unset;
		display: flex;
		width: 84px;
		height: 22px;
		border-radius: 6px;
		overflow: hidden;
		box-shadow: var(--bead);
		cursor: pointer;
	}

	.mini i {
		flex: 1;
	}

	.mini:focus-visible {
		outline: 2px solid var(--focus);
	}

	.del {
		all: unset;
		position: absolute;
		top: -7px;
		right: -7px;
		display: none;
		place-items: center;
		width: 16px;
		height: 16px;
		border-radius: 50%;
		background: var(--well);
		color: var(--text);
		cursor: pointer;
	}

	.keep:hover .del,
	.del:focus-visible {
		display: grid;
	}

	.del :global(svg.i) {
		width: 10px;
		height: 10px;
	}

	@media (prefers-reduced-motion: reduce) {
		.tools > * {
			transition: none;
		}
	}

	/* On a phone the bars lie one under another (like Coolors' phone app), so ten still show their hex codes whole
	   (they were cut off side by side; owner, 2026-11-23): the hex on the left, the tools in a row on the right. */
	@media (max-width: 639px) {
		.bars {
			flex-direction: column;
			overflow-y: auto; /* more bars than fit: they scroll, under a finger too */
		}

		.colour {
			flex: none;
		}

		.colour {
			flex-direction: row-reverse;
			justify-content: space-between;
			min-height: 44px;
			padding: 4px 8px 4px 12px;
			touch-action: pan-y; /* a finger scrolls the bars here; the order is moved with a mouse */
		}

		.tools {
			flex-direction: row;
		}

		.hex {
			text-align: left;
		}

		.add {
			width: auto;
			min-height: 44px;
		}
	}
</style>
