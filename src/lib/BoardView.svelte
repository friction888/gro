<script lang="ts">
	// One board on screen: the grid plus its modules, with move, resize, merge, folder and detach wired
	// to the board rules. Used for the dashboard and for the inside of an open folder.
	import Grid from '#lib/Grid.svelte';
	import { allNotes, canNest, detach, notePieces, intoFolder, isBoard, removeModule, merge, phonePlacements, place, placementsAt, renameGroup, updateModule, type Board, type Bp } from '#lib/board.js';
	import { flow, ROW_UNITS } from '#lib/layout.js';
	import { moduleName, resolve } from '#lib/modules/index.js';
	import Frame from '#lib/modules/Frame.svelte';
	import { DEFAULT_MODULE_LOOK, type ModuleLook } from '#lib/schema.js';
	import { pairsOf, tileLook, type Look } from '#lib/theme.js';
	import { pairFor } from '#lib/modules/simple.js';
	import { getApp } from '#lib/app.js';
	import type { ComponentProps } from 'svelte';

	let {
		board,
		bp,
		depth = 0,
		rowUnits = ROW_UNITS[bp],
		arrange = 'free',
		onchange,
		onopen,
		outside,
		onleave,
		preview,
		goo,
		look,
		onpaint,
		onmenu,
		onmodulemenu
	}: Pick<ComponentProps<typeof Grid>, 'outside' | 'onleave' | 'preview' | 'goo' | 'onpaint' | 'onmenu' | 'onmodulemenu'> & {
		board: Board;
		/** Which layout to show and edit (desktop, tablet, phone). */
		bp: Bp;
		/** How many folders deep this board is: 0 for the dashboard. Limits nesting (MAX_DEPTH). */
		depth?: number;
		/** Row width in half-cells; defaults to the dashboard's for `bp`. A folder's desktop layout is 24. */
		rowUnits?: number;
		/** Flow: tiles arrange themselves in rows, a Text starting a new one (a folder's Arrange setting). */
		arrange?: 'free' | 'flow';
		/** The board after an edit. The owner stores it. */
		onchange: (b: Board) => void;
		/** A folder module was clicked. */
		onopen: (folderId: string) => void;
		/** How the dashboard looks; each module's own settings sit on top of it. */
		look: Look;
	} = $props();

	let grid: Grid;
	/** A screen point in this board's half-cell units. */
	export const toUnits = (x: number, y: number) => grid.toUnits(x, y);

	// The dashboard on a phone is one column in Settings → Phone's order, set there (so not moved here: `phone`).
	// In a folder, modules set to "hide on phone" are left out of the phone layout.
	const phone = $derived(bp === 'sm' && depth === 0);
	const stored = $derived(phone ? phonePlacements(board) : placementsAt(board, bp).filter((p) => !(bp === 'sm' && (lookOf(p.moduleId).hidePhone || groupLookOf(p.moduleId)?.hidePhone))));
	// Flow: a Text (a section heading) starts a new row; everything else fills rows in reading order.
	const isBreak = (id: string) => {
		// Only a Plain one: an LED sign or a flap board is a thing on the board, not a heading.
		const c = board.modules.find((m) => m.id === id)?.config as { edited?: boolean; simple?: { template: string; values?: { appearance?: string } } } | undefined;
		return !!c && !c.edited && c.simple?.template === 'header' && (c.simple.values?.appearance ?? 'plain') === 'plain';
	};
	const placements = $derived(arrange === 'flow' ? flow(stored, rowUnits, isBreak) : stored);
	// A Flow board is kept packed: after anything changes it (a module added, removed, resized), store it packed.
	// Compared tile by tile, not as lists: the stored order need not be the reading order (comparing lists
	// never matched after a drag, so it stored again and again and froze the page).
	$effect(() => {
		if (arrange !== 'flow' || bp !== 'lg') return;
		const was = new Map(stored.map((p) => [p.moduleId, p]));
		const moved = placements.some((p) => {
			const o = was.get(p.moduleId);
			return !o || o.x !== p.x || o.y !== p.y || o.w !== p.w || o.h !== p.h;
		});
		if (moved) onchange(place(board, bp, placements));
	});
	// Kept per module: a change to one module (a note's text, a colour in Palettes) must not hand every other
	// module fresh settings, or each of them fetches again (dragging a colour picker froze the page, 2026-10-13).
	const seen = new WeakMap<object, ReturnType<typeof resolve>>();
	const resolvedOf = (m: (typeof board.modules)[number]) => seen.get(m) ?? (seen.set(m, resolve(m)), seen.get(m)!);
	const resolved = $derived(new Map(board.modules.map((m) => [m.id, resolvedOf(m)])));
	const lookOf = (id: string): ModuleLook => board.modules.find((m) => m.id === id)?.look ?? DEFAULT_MODULE_LOOK;
	/** What Edit group set for the group this module is in. */
	const groupLookOf = (id: string) => board.groups.find((g) => g.memberIds.includes(id))?.look;
	/** Each module's tile: its own settings on top of the dashboard's look, and its group's over those. */
	const tiles = $derived(
		new Map(
			board.modules.map((m, i) => {
				const g = groupLookOf(m.id);
				const joined = board.groups.some((o) => o.memberIds.includes(m.id)) && !g?.apart;
				// Solid: the group's when set; members drawn joined always share one (else seams would show).
				const solid = g?.solid ?? (joined ? undefined : m.look.solid);
				const t = tileLook(look, { ...m.look, solid, ...(g?.background !== undefined && { background: g.background, texture: undefined }), ...(g?.radius !== undefined && { radius: g.radius }) }, pairFor(m, i, look.pairs, pairsOf(look).length));
				// A border goes round the group, never between members (owner, 2026-10-15): Edit group's, or for a joined
				// group the dashboard's (Settings → Tiles), drawn as the halo under the tiles so only its outside shows.
				const border = g?.border ?? (joined ? look.border : 0);
				return [m.id, border > 0 ? { ...t, stroke: 'transparent', strokeWidth: border, halo: { colour: g?.borderColour ?? t.edge, width: border } } : t];
			})
		)
	);
	const tileOf = (id: string) => tiles.get(id) ?? tileLook(look, DEFAULT_MODULE_LOOK);
	/** What the module's header strip says. */
	const nameOf = (id: string) => {
		const m = board.modules.find((o) => o.id === id);
		return m ? moduleName(m) : '';
	};
	const newId = () => crypto.randomUUID();
	const app = getApp();

	/** Notes dropped on board (owner, 2026-10-23): onto its Landing board (kept by gro's server), then off this board;
	 *  if gro cannot take them, they stay where they were. */
	async function intoBoard(ids: string[]) {
		const r = await fetch('/api/boards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pieces: notePieces(board, ids), dash: app?.dashboard() }) }).catch(() => null);
		if (r?.ok) onchange(ids.reduce((b, id) => removeModule(b, id), board));
	}

	// A module saving one of its own values (e.g. a note's text), kept with its preset values.
	function setValue(id: string, key: string, value: string | number | boolean) {
		onchange(
			updateModule(board, id, (m) => {
				const c = m.config as { simple?: { template: string; values: Record<string, unknown> } };
				return c.simple ? { ...m, config: { ...c, simple: { ...c.simple, values: { ...c.simple.values, [key]: value } } } } : m;
			})
		);
	}

	function minSize(id: string) {
		const r = resolved.get(id);
		return r && 'def' in r ? r.def.sizes.min : { w: 1, h: 1 };
	}
</script>

<!-- On a phone, room round the whole dashboard (owner, 2026-11-24: it ran too close to the screen's edges). -->
<div class="edge" class:phone>
<Grid
	bind:this={grid}
	{outside}
	{onleave}
	{preview}
	{goo}
	{tileOf}
	hover={look.hover}
	clickable={(id) => {
		const m = board.modules.find((o) => o.id === id);
		const c = m?.config as { edited?: boolean; simple?: { template: string } } | undefined;
		// A Logo that does something on a click is pointed out like a bookmark (owner, 2026-10-19).
		const click = (c?.simple as { values?: { click?: string } } | undefined)?.values?.click;
		return m?.type === 'folder' || (!!c && !c.edited && (c.simple?.template === 'bookmark' || (c.simple?.template === 'picture' && !!click && click !== 'none')));
	}}
	gap={look.gap}
	locked={(id) => phone || lookOf(id).locked || !!groupLookOf(id)?.locked}
	{onpaint}
	{onmenu}
	{onmodulemenu}
	{placements}
	groups={board.groups}
	{rowUnits}
	{minSize}
	labelOf={nameOf}
	onplace={(ps) => onchange(place(board, bp, ps))}
	flow={arrange === 'flow' ? (moved) => flow(placements, rowUnits, isBreak, moved) : undefined}
	onflow={(ps) => onchange(place(board, bp, ps))}
	onmerge={look.groupSnap && arrange !== 'flow' ? (moved, target) => onchange(merge(board, bp, moved, target, newId())) : undefined}
	onfolder={arrange !== 'flow' ? (ids, target) => (isBoard(board, target) && allNotes(board, ids) ? intoBoard(ids) : onchange(intoFolder(board, ids, target, newId()))) : undefined}
	canfolder={(ids, target) => (isBoard(board, target) && allNotes(board, ids)) || canNest(board, depth, ids, target)}
	ondetach={(id) => onchange(detach(board, id))}
	onrename={(id, title) => onchange(renameGroup(board, id, title))}
>
	{#snippet item(p, unit)}
		{@const r = resolved.get(p.moduleId)}
		<Frame look={r && 'def' in r && r.def.type === 'folder' ? { ...lookOf(p.moduleId), header: false } : lookOf(p.moduleId)} name={nameOf(p.moduleId)} tile={tileOf(p.moduleId)}>
			{#snippet children(room)}
			{#if r && 'def' in r}
				{@const size = { w: p.w, h: p.h, width: room.width || p.w * unit, height: room.height || p.h * unit }}
				{#if r.def.type === 'folder'}
					<button class="open" onclick={() => onopen(p.moduleId)} aria-label="Open folder">
						<r.def.component config={r.config} {size} tile={tileOf(p.moduleId)} setValue={(k: string, v: string | number | boolean) => setValue(p.moduleId, k, v)} />
					</button>
				{:else}
					<r.def.component config={r.config} {size} tile={tileOf(p.moduleId)} setValue={(k: string, v: string | number | boolean) => setValue(p.moduleId, k, v)} name={nameOf(p.moduleId)} />
				{/if}
			{:else}
				<span class="broken">{r?.error ?? 'Missing module'}</span>
			{/if}
			{/snippet}
		</Frame>
	{/snippet}
</Grid>
</div>

<style>
	/* Not there at all but on a phone's dashboard: the grid stays the page's (or folder's) own child. */
	.edge {
		display: contents;
	}

	.edge.phone {
		box-sizing: border-box;
		min-height: 100%;
		display: flex;
		flex-direction: column;
		padding: 20px 18px 28px;
	}

	.edge.phone > :global(.grid) {
		flex: 1;
	}

	/* A folder opens on click. The button adds no look of its own (no background: shape layer). */
	.open {
		all: unset;
		display: block;
		width: 100%;
		height: 100%;
		cursor: pointer;
	}

	.open:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: -2px;
	}

	.broken {
		display: block;
		padding: 0.25rem;
		font-size: calc(0.75rem * var(--text-scale, 1));
		color: var(--danger-text);
	}
</style>
