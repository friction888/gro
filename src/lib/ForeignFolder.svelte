<script lang="ts">
	// A folder of another dashboard, opened here without going there (owner, 2026-10-21): its own window, saved to that
	// dashboard. Its modules can be used and moved; changing them (menus, New module) is done on its own dashboard.
	import BoardView from '#lib/BoardView.svelte';
	import Icon from '#lib/Icon.svelte';
	import Modal from '#lib/Modal.svelte';
	import { boardAt, folderConfig, FOLDER_ROW, writeAt, type Board, type Bp } from '#lib/board.js';
	import { ROW_UNITS } from '#lib/layout.js';
	import type { Look } from '#lib/theme.js';
	import type { Dashboard } from '#lib/schema.js';

	let { bp, goo, look, dashName, onkeep, onswitch }: {
		bp: Bp;
		goo: number;
		look: Look;
		/** A dashboard's name, if known. */
		dashName: (id: string) => string | undefined;
		/** The other dashboard as changed here, for the page's kept copies. */
		onkeep: (dash: Dashboard) => void;
		/** Go to that dashboard (after the window has closed). */
		onswitch: (id: string) => void;
	} = $props();

	let foreign = $state<{ dash: Dashboard; path: string[] } | null>(null);
	const foreignFolder = $derived.by(() => {
		const m = foreign && boardAt(foreign.dash, foreign.path.slice(0, -1)).modules.find((o) => o.id === foreign!.path.at(-1));
		return m ? folderConfig(m) : undefined;
	});
	let modal = $state<Modal>();
	let saveTimer: ReturnType<typeof setTimeout> | undefined;
	function setForeign(b: Board) {
		if (!foreign) return;
		const dash = { ...foreign.dash, ...writeAt(foreign.dash, foreign.path, b) } as Dashboard;
		foreign = { ...foreign, dash };
		onkeep(dash);
		clearTimeout(saveTimer);
		saveTimer = setTimeout(() => fetch('/api/dashboard', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dash) }).catch(() => {}), 600);
	}

	/** Opens the folder at `path` (folder ids, outermost first) of `dash`. */
	export function open(dash: Dashboard, path: string[]) {
		foreign = { dash, path };
		modal!.open();
	}
</script>

<Modal bind:this={modal} title={foreignFolder?.title || 'Folder'} onclosed={() => (foreign = null)}>
	{#snippet head()}
		{#if foreign && foreign.path.length > 1}<button class="btn ghost" onclick={() => foreign && (foreign = { ...foreign, path: foreign.path.slice(0, -1) })}><Icon name="back" />Back</button>{/if}
	{/snippet}
	{#snippet actions()}
		{#if foreign}
			{@const there = foreign.dash.id}
			<button class="btn ghost small" title="Change what is in it there" onclick={async () => (await modal!.close(), onswitch(there))}>On {dashName(there) ?? 'its dashboard'}</button>
		{/if}
	{/snippet}
	{#if foreign}
		{#key foreign.path.join('/')}
			<div class="folder-board">
				<BoardView
					board={boardAt(foreign.dash, foreign.path)}
					{bp}
					depth={foreign.path.length}
					rowUnits={bp === 'sm' ? ROW_UNITS.sm : FOLDER_ROW}
					arrange={foreignFolder?.arrange ?? 'free'}
					{goo}
					{look}
					onchange={setForeign}
					onopen={(id) => foreign && (foreign = { ...foreign, path: [...foreign.path, id] })}
				/>
			</div>
		{/key}
	{/if}
</Modal>
