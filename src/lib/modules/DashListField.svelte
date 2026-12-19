<script lang="ts">
	// The Dashboards tile's dashboards in Modules (owner, 2026-10-19; before: a number here and a ✎ on each button
	// opening a floating panel): how many there are, then a fold-away card for each, its name, icon and colour (a
	// module colour, PaintField) and Delete (never Home). Local until Save, like all of Modules: the page then makes the
	// new ones, changes, and deletes (asked first). `dashes` is the list as it should be, in order: an existing
	// dashboard by its id, a new one without; `gone` marks one to delete.
	import { getApp } from '#lib/app.js';
	import Icon, { type IconName } from '#lib/Icon.svelte';
	import PaintField from '#lib/modules/PaintField.svelte';
	import type { Roles } from '#lib/modules/paint.js';

	type Dash = { id: string; name: string; icon: string; colour: string; show: '' | 'icon' | 'text'; gone?: boolean };
	/** What a dashboard's buttons show (owner, 2026-10-19). */
	const SHOWS: [Dash['show'], string][] = [['', 'Icon and name'], ['icon', 'Icon'], ['text', 'Name']];
	/** The icons a dashboard can have: gro's own. */
	const ICONS: IconName[] = ['house', 'folder', 'bookmark', 'note', 'sticky', 'palette', 'pen', 'image', 'camera', 'clock', 'calendar', 'timer', 'cloud', 'globe', 'rss', 'box', 'cpu', 'drive', 'activity', 'heartbeat', 'shield', 'plug', 'send', 'settings', 'code', 'check', 'layers', 'search'];

	let { roles, auto, onset }: { roles: Roles; auto: string; onset: (key: 'dashes', value: string) => void } = $props();
	const app = getApp();
	// Read once: Modules is made fresh each time it opens.
	let dashes = $state<Dash[]>((app?.dashboards() ?? []).map((d) => ({ id: d.id, name: d.name, icon: d.icon ?? '', colour: d.colour ?? '', show: d.show ?? '' })));
	const live = $derived(dashes.filter((d) => !d.gone).length);
	const write = () => onset('dashes', JSON.stringify(dashes));

	function more() {
		if (live >= 12) return;
		dashes.push({ id: '', name: `Dashboard ${dashes.length + 1}`, icon: '', colour: '', show: '' });
		write();
	}
	/** One fewer: the last new one goes, else the last one there is is marked to delete. */
	function fewer() {
		const k = dashes.findLastIndex((d) => !d.gone && d.id !== 'home');
		if (k < 0) return;
		if (!dashes[k]!.id) dashes.splice(k, 1);
		else dashes[k]!.gone = true;
		write();
	}
	const set = (d: Dash, what: Partial<Dash>) => (Object.assign(d, what), write());
</script>

<div class="line">
	<span class="caption">Dashboards<small>{dashes.some((d) => !d.id) || dashes.some((d) => d.gone) ? 'Made and deleted when you Save (you are asked before any is deleted)' : 'Home and the others; Alt+1 … Alt+9 go to them'}</small></span>
	<span class="stepper" role="group" aria-label="Number of dashboards">
		<button class="btn small" aria-label="Fewer" disabled={live <= 1} onclick={fewer}>−</button>
		<output aria-label="Dashboards">{live}</output>
		<button class="btn small" aria-label="More" disabled={live >= 12} onclick={more}>+</button>
	</span>
</div>
<div class="dashes">
	{#each dashes as d, i (i)}
		<details class="dash" class:gone={d.gone} aria-label={d.name || 'Dashboard'}>
			<summary>
				{#if d.icon}<Icon name={d.icon as IconName} />{/if}<span class="name">{d.name || 'Dashboard'}</span>
				{#if d.gone}<small>Deleted on Save</small>{:else if !d.id}<small>New</small>{/if}
				<Icon name="down" />
			</summary>
			{#if d.gone}
				<button class="btn small" onclick={() => set(d, { gone: false })}>Keep it</button>
			{:else}
				<label><span class="caption">Name</span><input class="input" aria-label="Name of {d.name}" value={d.name} maxlength="60" oninput={(e) => set(d, { name: e.currentTarget.value })} /></label>
				<div class="line"><span class="caption">Show{#if d.show === 'icon' && !d.icon}<small>No icon picked yet: its name shows until one is</small>{/if}</span>
					<div class="seg" role="group" aria-label="Show for {d.name}">
						{#each SHOWS as [v, l] (v)}<button aria-pressed={d.show === v} onclick={() => set(d, { show: v })}>{l}</button>{/each}
					</div>
				</div>
				<div class="group">Icon</div>
				<div class="icons" role="group" aria-label="Icon of {d.name}">
					<button class="ic" aria-pressed={!d.icon} aria-label="No icon" title="No icon" onclick={() => set(d, { icon: '' })}>–</button>
					{#each ICONS as ic (ic)}<button class="ic" aria-pressed={d.icon === ic} aria-label={ic} title={ic} onclick={() => set(d, { icon: ic })}><Icon name={ic} /></button>{/each}
				</div>
				<PaintField label="Colour" value={d.colour} {auto} {roles} onchange={(v) => set(d, { colour: v })} />
				{#if d.id !== 'home'}<button class="btn small ghost danger" onclick={() => (d.id ? set(d, { gone: true }) : (dashes.splice(i, 1), write()))}>Delete</button>{/if}
			{/if}
		</details>
	{/each}
</div>

<style>
	.stepper {
		display: inline-flex;
		align-items: center;
		gap: 10px;
	}

	output {
		min-width: 1.5em;
		text-align: center;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.dashes {
		display: grid;
		gap: 6px;
	}

	/* A dashboard's card: shaded a step down (--well), folded to its icon, name and an arrow. */
	.dash {
		display: grid;
		gap: 10px;
		padding: 10px 12px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}

	.dash[open] {
		padding-bottom: 14px;
	}

	/* Closed: only its title row, no room left for what is folded away. */
	.dash:not([open]) {
		gap: 0;
	}

	/* Fields inside a card: the shade a step up from the card, so they show. */
	.dash .input {
		background: var(--section);
	}

	.dash.gone summary .name {
		text-decoration: line-through;
		color: var(--page-muted);
	}

	summary {
		display: flex;
		align-items: center;
		gap: 8px;
		list-style: none;
		cursor: pointer;
		font-weight: 700;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary :global(svg) {
		flex: none;
		width: 16px;
		height: 16px;
	}

	summary .name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	summary small {
		color: var(--page-muted);
		font-weight: 400;
	}

	/* The arrow at the end, turned when open. */
	summary > :global(svg:last-child) {
		margin-left: auto;
		color: var(--page-muted);
		transition: transform 150ms ease-out;
	}

	.dash[open] summary > :global(svg:last-child) {
		transform: rotate(180deg);
	}

	summary:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 4px;
		border-radius: 2px;
	}

	label {
		display: grid;
		gap: 6px;
	}

	.icons {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(32px, 1fr));
		gap: 4px;
	}

	.ic {
		all: unset;
		display: grid;
		place-items: center;
		height: 32px;
		border-radius: var(--radius-sm);
		color: var(--page-muted);
		cursor: pointer;
	}

	.ic :global(svg) {
		width: 17px;
		height: 17px;
	}

	.ic:hover {
		color: var(--text);
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.ic[aria-pressed='true'] {
		color: var(--on-accent);
		background: var(--accent);
	}

	.ic:focus-visible {
		outline: 2px solid var(--focus);
	}

	.danger {
		justify-self: start;
		color: var(--danger-text);
	}
</style>
