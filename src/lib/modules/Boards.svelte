<script lang="ts">
	// A Board module's boards (owner, 2026-10-07): named tabs over the board, + for a new one, a double-click on a
	// name renames it, × on the open one deletes it (asked first when it holds anything). Each board is drawn by
	// BoardTool.svelte as if it were the only one; its undo is its own. Rules in pinboard.ts (readBoards). Landing (owner,
	// 2026-10-23) is always first, where dragged Notes and saved pages land; it is never deleted or renamed.
	import Icon from '#lib/Icon.svelte';
	import { ask } from '#lib/ask.svelte.js';
	import BoardTool from '#lib/modules/BoardTool.svelte';
	import { nextName, placeAfter, readBoards, withLanding, type Piece, type Sheet } from '#lib/modules/pinboard.js';

	// One board (owner, 2026-10-23): the boards come from gro's server (`/api/boards`), the same in every board tile; read
	// once, as the window is made fresh each time it opens, and written back as they change.
	let { values, set }: { values: { boards: string; at: string }; set: (change: { boards?: string; at?: string }) => void } = $props();
	const stored = (key: 'boards' | 'at') => values[key];
	const read = readBoards({ boards: stored('boards') });
	const first = withLanding(read);
	// The board that was open stays open when Landing is new in front of it.
	let at = $state(Math.min((Number(stored('at')) || 0) + first.length - read.length, first.length - 1));
	let boards = $state<Sheet[]>(first);
	let renaming = $state<number | null>(null);

	const keep = () => set({ boards: JSON.stringify(boards), at: String(at) });
	/** What a board's BoardTool keeps, written into that board (fixed for its life: a late write never lands on another,
	 * and none on a board deleted meanwhile). */
	function put(b: Sheet, key: string, value: string) {
		if (!boards.includes(b) || !['pieces', 'marks', 'view'].includes(key)) return;
		(b as Record<string, unknown>)[key] = JSON.parse(value);
		keep();
	}
	const valuesOf = (b: Sheet) => ({ pieces: JSON.stringify(b.pieces), marks: JSON.stringify(b.marks), view: b.view ? JSON.stringify(b.view) : '' });

	/** A piece dragged onto board `i`'s tab: put there beside its last piece. */
	function send(p: Piece, i: number) {
		const b = boards[i];
		if (!b) return;
		b.pieces = [...b.pieces, placeAfter(b.pieces, p)];
		keep();
	}

	function open(i: number) {
		at = i;
		keep();
	}
	function add() {
		boards = [...boards, { name: nextName(boards), pieces: [], marks: [] }];
		open(boards.length - 1);
	}
	function rename(i: number, name: string) {
		renaming = null;
		if (name.trim() && name.trim() !== boards[i]!.name) (boards[i]!.name = name.trim().slice(0, 40)), keep();
	}
	async function remove() {
		const b = boards[at]!;
		if (b.landing) return;
		if ((b.pieces.length || b.marks.length) && !(await ask(`Delete “${b.name}”?`, boards.length > 1 ? 'The other boards stay.' : 'An empty board takes its place.', 'Delete'))) return;
		boards = boards.length > 1 ? boards.filter((_, k) => k !== at) : [{ name: 'Board 1', pieces: [], marks: [] }];
		open(Math.min(at, boards.length - 1));
	}
	const focus = (el: HTMLInputElement) => (el.focus(), el.select());
</script>

{#snippet tablist()}
	<div class="tabs" role="tablist" aria-label="Boards">
		{#each boards as b, i (i)}
			{#if renaming === i}
				<input
					class="input name"
					aria-label="Board name"
					value={b.name}
					use:focus
					onblur={(e) => rename(i, e.currentTarget.value)}
					onkeydown={(e) => {
						if (e.key === 'Enter') rename(i, e.currentTarget.value);
						if (e.key === 'Escape') (e.preventDefault(), e.stopPropagation(), (renaming = null));
					}}
				/>
			{:else}
				<button role="tab" data-board-tab={i} class="tab" aria-selected={i === at} title={b.landing ? 'Where Notes dragged onto board and pages saved from the browser land' : 'Double-click to rename'} onclick={() => open(i)} ondblclick={() => !b.landing && (renaming = i)}>{b.name}</button>
			{/if}
			{#if i === at && renaming !== i && !b.landing}<button class="close" aria-label="Delete board {b.name}" title="Delete this board" onclick={remove}><Icon name="x" /></button>{/if}
		{/each}
		<button class="tab add" aria-label="New board" title="New board" onclick={add}><Icon name="plus" /></button>
	</div>
{/snippet}

<div class="boards">
	{#each [boards[at]!] as b (b)}
		<BoardTool values={valuesOf(b)} set={(k, v) => put(b, k, v)} onsend={send} tabs={tablist} />
	{/each}
</div>

<style>
	.boards {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.tabs {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px;
	}

	.tab {
		all: unset;
		padding: 5px 12px;
		border-radius: var(--radius-sm);
		background: var(--well);
		color: var(--page-muted);
		font-size: calc(13px * var(--text-scale, 1));
		cursor: pointer;
	}

	.tab[aria-selected='true'] {
		background: var(--section);
		color: var(--text);
		font-weight: 700;
	}

	/* A piece dragged over another board's tab: let go and it goes there. */
	.tab:global([data-drop]) {
		background: var(--accent);
		color: var(--on-accent);
	}

	.tab:focus-visible,
	.close:focus-visible {
		outline: 2px solid var(--focus);
	}

	.add {
		display: grid;
		place-items: center;
		padding: 5px 8px;
	}

	.close {
		all: unset;
		display: grid;
		place-items: center;
		margin-left: -4px;
		padding: 5px;
		border-radius: var(--radius-sm);
		color: var(--page-muted);
		cursor: pointer;
	}

	.close:hover {
		color: var(--text);
	}

	.tabs :global(svg.i) {
		width: 14px;
		height: 14px;
	}

	.name {
		width: 12em;
		padding: 4px 8px;
	}
</style>
