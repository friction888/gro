<script lang="ts" module>
	// The shortcut key goes to one Search: the first one put on the page with Shortcut on.
	let holder: object | null = null;
</script>

<script lang="ts">
	// Search, an app module (owner's call): bookmarks first, then other modules, then the web. The list drops down
	// in the top layer, so the tile's edges never cut it off. On a small tile it is a magnifier that opens the
	// same box. Enter takes the first match; the arrow keys move through the list.
	import Icon, { type IconName } from '#lib/Icon.svelte';
	import { getApp } from '#lib/app.js';
	import { ENGINES, search, webSearch, type Found } from '#lib/search.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import GrowOut from '#lib/modules/GrowOut.svelte';

	type SearchConfig = {
		engine?: string;
		ownUrl?: string;
		openIn?: string;
		shortcut?: boolean;
		findBookmarks?: boolean;
		findModules?: boolean;
		findWeb?: boolean;
		count?: number;
		placeholder?: string;
		shape?: string;
		textSize?: number;
	};
	let { config, size, tile }: ModuleProps<SearchConfig> = $props();
	const app = getApp();
	const compact = $derived(size.width < 140);
	const engine = $derived(config.engine === 'own' || (config.engine && ENGINES[config.engine]) ? config.engine! : 'brave');
	const engineName = $derived(engine === 'own' ? (config.ownUrl ?? '').replace(/^https?:\/\/(www\.)?/, '').split(/[/?]/)[0] || 'the web' : ENGINES[engine]!.name);
	const count = $derived(config.count ?? 6);
	const placeholder = $derived(config.placeholder?.trim() || 'Search');

	type Item = { kind: 'bookmark' | 'module' | 'web'; found?: Found; label: string; detail: string };
	let q = $state('');
	let active = $state(0);
	let tileBox = $state<HTMLElement>();
	let pop = $state<HTMLElement>();
	// Compact (a magnifier): the field grows out of it and the list drops down under that.
	let grown = $state(false);
	let grow = $state<GrowOut>();
	let growField = $state<HTMLInputElement>();
	let at = $state({ left: 0, top: 0, width: 300 });

	const items = $derived.by<Item[]>(() => {
		if (!q.trim()) return [];
		const f = app ? search(app.board(), q) : { bookmarks: [], modules: [] };
		const where = (x: Found) => (x.folder ? `${x.detail} · in ${x.folder}` : x.detail);
		return [
			...(config.findBookmarks !== false ? f.bookmarks.slice(0, count).map((x) => ({ kind: 'bookmark' as const, found: x, label: x.name, detail: where(x) })) : []),
			...(config.findModules !== false ? f.modules.slice(0, count).map((x) => ({ kind: 'module' as const, found: x, label: x.name, detail: where(x) })) : []),
			...(config.findWeb !== false ? [{ kind: 'web' as const, label: `Search ${engineName} for “${q.trim()}”`, detail: '' }] : [])
		];
	});
	const open = () => !!pop?.matches(':popover-open');
	const KIND_ICONS: Record<string, IconName> = { header: 'type', note: 'note', clock: 'clock', weather: 'cloud', folder: 'folder' };
	const iconOf = (item: Item): IconName => (item.kind === 'web' ? 'globe' : item.kind === 'bookmark' ? 'bookmark' : (KIND_ICONS[item.found!.kind] ?? 'square'));

	function place() {
		const r = (grow?.element() ?? tileBox!).getBoundingClientRect();
		const width = Math.max(r.width, 300);
		// On the page (absolute in the top layer), so it scrolls with it.
		at = { left: scrollX + Math.max(8, Math.min(r.left, innerWidth - width - 8)), top: scrollY + r.bottom + 6, width };
	}
	function show() {
		place();
		if (!open()) pop!.showPopover();
	}
	function hide() {
		if (open()) pop!.hidePopover();
	}
	function typed() {
		active = 0;
		if (q.trim()) show();
		else hide();
	}
	function go(item: Item | undefined) {
		if (!item) return;
		if (item.kind === 'bookmark') window.open(item.found!.url, item.found!.openIn === 'same' ? '_self' : '_blank', 'noopener');
		else if (item.kind === 'module' && item.found!.isFolder) app?.reveal([...item.found!.path, item.found!.id], item.found!.id); // a folder opens
		else if (item.kind === 'module') app?.reveal(item.found!.path, item.found!.id);
		else window.open(webSearch(engine, q, config.ownUrl), config.openIn === 'same' ? '_self' : '_blank', 'noopener');
		q = '';
		hide();
		grow?.close();
	}
	function key(e: KeyboardEvent) {
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			active = (active + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % Math.max(items.length, 1);
		} else if (e.key === 'Enter') go(items[active]);
		else if (e.key === 'Escape') {
			q = '';
			hide();
			grow?.close();
		}
	}
	// Shortcut (owner's call, 2026-10-01): / or Ctrl+K jumps into this field from anywhere on the dashboard,
	// unless you are typing somewhere else or a window is open.
	const me = {};
	let fieldEl = $state<HTMLInputElement>();
	$effect(() => {
		if (config.shortcut === false || holder) return;
		holder = me;
		return () => {
			if (holder === me) holder = null;
		};
	});
	function shortcut(e: KeyboardEvent) {
		if (holder !== me || grown) return;
		const typing = (e.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]');
		const key = (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey));
		if (!key || document.querySelector('dialog[open]')) return;
		e.preventDefault();
		if (compact) openCompact();
		else fieldEl?.focus();
	}

	// The magnifier on a small tile: the field grows out of it, a row 4 cells wide and as tall as the tile, drawn by
	// the grid as a tile of its group like every grown part (owner, 2026-10-17: one system; a thin arm before).
	const FIELD = 8; // half-cells
	function openCompact() {
		grown = true;
		requestAnimationFrame(() => growField?.focus());
	}
</script>

<svelte:window onkeydown={shortcut} />

<div class="search" bind:this={tileBox} style:--field-radius={config.shape === 'square' ? 'var(--radius-sm)' : '999px'} style:--field-text="calc({config.textSize ?? 13}px * var(--text-scale, 1))">
	{#if compact}
		<button class="magnifier" class:away={grown} aria-label="Search" title="Search" onclick={openCompact}><Icon name="search" /></button>
	{:else}
		<label class="field">
			<Icon name="search" />
			<input type="search" aria-label="Search" {placeholder} bind:this={fieldEl} bind:value={q} oninput={typed} onkeydown={key} onblur={() => setTimeout(() => document.activeElement !== fieldEl && hide(), 150)} />
		</label>
	{/if}
</div>

{#if grown}
	<GrowOut bind:this={grow} anchor={tileBox!} w={Math.max(size.w, FIELD)} h={size.h} text={tile?.text ?? 'var(--text)'} onclose={() => ((grown = false), (q = ''), hide())}>
		<label class="field grown" style:--field-radius={config.shape === 'square' ? 'var(--radius-sm)' : '999px'} style:--field-text="calc({config.textSize ?? 13}px * var(--text-scale, 1))"><Icon name="search" /><input type="search" aria-label="Search" {placeholder} bind:this={growField} bind:value={q} oninput={typed} onkeydown={key} /></label>
	</GrowOut>
{/if}

<!-- The list, in the top layer over everything. Pressing an item keeps the focus in the field, so it does not close first. -->
<div class="results panel" popover="manual" bind:this={pop} style:left="{at.left}px" style:top="{at.top}px" style:width="{at.width}px" role="listbox" aria-label="Search results">
	{#each items as item, i (item.kind + (item.found?.id ?? ''))}
		{#if i === 0 || items[i - 1]!.kind !== item.kind}
			<div class="group">{{ bookmark: 'Bookmarks', module: 'Modules', web: 'Web' }[item.kind]}</div>
		{/if}
		<button role="option" aria-selected={i === active} onpointerdown={(e) => e.preventDefault()} onpointerenter={() => (active = i)} onclick={() => go(item)}>
			<Icon name={iconOf(item)} />
			<span class="label">{item.label}</span>
			{#if item.detail}<small>{item.detail}</small>{/if}
		</button>
	{/each}
</div>

<style>
	.search {
		height: 100%;
		container-type: size;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	/* The field fills the tile (owner, 2026-10-27): the same room to the tile's edge on every side, its words and
	   magnifier growing with it, never smaller than the Text size set in Edit. */
	.field {
		flex: 1;
		display: flex;
		align-items: center;
		gap: 0.6em;
		min-width: 0;
		height: 100%;
		box-sizing: border-box;
		padding: 0 max(10px, 0.9em);
		font-size: max(var(--field-text, calc(13px * var(--text-scale, 1))), min(36cqh, 7cqw));
		border-radius: var(--field-radius, 999px);
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.field > :global(svg.i) {
		flex: none;
		width: 1.15em;
		height: 1.15em;
	}

	.field input {
		flex: 1;
		min-width: 0;
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		outline: none;
	}

	/* On the grown row: the field as on a wide tile, level with the magnifier. */
	.field.grown {
		flex: 0 0 auto;
		margin-block: auto;
		height: 38px;
		font-size: var(--field-text, calc(13px * var(--text-scale, 1)));
	}

	/* Grown: the field sits on the grown part, so the magnifier steps aside under it. */
	.magnifier.away {
		visibility: hidden;
	}

	.magnifier {
		all: unset;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		cursor: pointer;
	}

	.magnifier :global(svg.i) {
		width: 45%;
		height: 45%;
	}

	.results {
		position: absolute;
		inset: auto;
		margin: 0;
		padding: 8px;
		display: none;
		flex-direction: column;
		gap: 2px;
		max-height: 60vh;
		overflow-y: auto;
	}

	.results:popover-open {
		display: flex;
	}

	.results .group {
		padding: 6px 8px 2px;
	}

	.results button {
		all: unset;
		display: grid;
		grid-template-columns: auto 1fr;
		column-gap: 10px;
		align-items: center;
		padding: 7px 8px;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}

	.results button[aria-selected='true'] {
		background: color-mix(in srgb, var(--text) 12%, transparent);
	}

	.results .label {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.results small {
		grid-column: 2;
		color: var(--page-muted);
		font-size: calc(11px * var(--text-scale, 1));
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
