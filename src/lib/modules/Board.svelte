<script lang="ts">
	// Board, drawn directly (owner's calls, 2026-10-06): the tile is only a way in (an icon), opening the board in a
	// gro window (BoardTool.svelte), moved to the page's top level like Palettes', so pressing in it never drags the tile.
	import Modal from '#lib/Modal.svelte';
	import Wordmark from '#lib/modules/Wordmark.svelte';
	import { toBody } from '#lib/portal.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	// The window's code is loaded when it first opens, not with every new tab (speed review, 2026-11-22).

	import { getApp } from '#lib/app.js';

	let {}: ModuleProps<Record<string, unknown>> = $props();
	// Each dashboard opens board on the board it was on last (owner, 2026-10-23).
	const app = getApp();
	const dash = () => app?.dashboard() ?? 'home';
	let button = $state<HTMLButtonElement>();
	let modal = $state<Modal>();
	// One board (owner, 2026-10-23): every board tile opens the same boards, kept by gro's server (src/lib/server/boards.ts).
	let boards = $state<{ boards: string; at: string } | null>(null);
	async function open() {
		modal?.open();
		boards = await fetch(`/api/boards?d=${encodeURIComponent(dash())}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
	}
	// Written back a moment after the last change, and right away when the window closes.
	let pending: { boards?: string; at?: string } = {};
	let timer: ReturnType<typeof setTimeout> | undefined;
	const flush = () => {
		clearTimeout(timer);
		if (!Object.keys(pending).length) return;
		const body = JSON.stringify({ ...pending, dash: dash() });
		pending = {};
		fetch('/api/boards', { method: 'PUT', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => {});
	};
	const save = (change: { boards?: string; at?: string }) => ((pending = { ...pending, ...change }), clearTimeout(timer), (timer = setTimeout(flush, 300)));
</script>

<svelte:window onpagehide={flush} />

<button bind:this={button} class="open" aria-label="board" title="board (pin links, notes and pictures)" onclick={open}>
	<Wordmark name="board" />
</button>

<div use:toBody>
	<Modal bind:this={modal} title="board" full tile={() => button?.getBoundingClientRect()} onclosed={() => (flush(), (boards = null))}>
		{#if boards}{#await import('#lib/modules/Boards.svelte') then { default: Boards }}<Boards values={boards} set={save} />{/await}{/if}
	</Modal>
</div>

<style>
	.open {
		all: unset;
		box-sizing: border-box;
		container-type: size;
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45em;
		font-weight: 700;
		cursor: pointer;
	}

</style>
