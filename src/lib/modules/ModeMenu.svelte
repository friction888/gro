<script lang="ts" module>
	import type { IconName } from '#lib/Icon.svelte';
	export type ModeItem = { id: string; name: string; about: string; icon: IconName; group?: string };
</script>

<script lang="ts">
	// A creative tool's mode menu (draw's, owner 2026-11-16; shared with story 2026-11-22): a button with the mode's
	// icon and name, opening a list under it in the top layer, each mode with a line about it, in groups when given.
	// A pick or a click outside closes it.
	import Icon from '#lib/Icon.svelte';

	let { items, value, onpick }: { items: ModeItem[]; value: string; onpick: (id: string) => void } = $props();
	let button = $state<HTMLButtonElement>();
	let menu = $state<HTMLElement>();
	let open = $state(false);
	let place = $state({ left: 0, top: 0 });
	const now = $derived(items.find((m) => m.id === value) ?? items[0]!);
	const groups = $derived([...new Set(items.map((m) => m.group ?? ''))]);
	function toggle() {
		if (open) return menu?.hidePopover();
		const r = button!.getBoundingClientRect();
		place = { left: r.left, top: r.bottom + 6 };
		menu?.showPopover();
	}
	function pick(id: string) {
		menu?.hidePopover();
		onpick(id);
	}
</script>

<button bind:this={button} class="btn mode" aria-haspopup="menu" aria-expanded={open} onclick={toggle}><Icon name={now.icon} />{now.name}<Icon name="down" /></button>
<div bind:this={menu} popover="auto" class="panel modes" role="menu" aria-label="Mode" style:left="{place.left}px" style:top="{place.top}px" ontoggle={(e) => (open = (e as ToggleEvent).newState === 'open')}>
	{#each groups as group (group)}
		{#if group}<span class="group">{group}</span>{/if}
		{#each items.filter((m) => (m.group ?? '') === group) as m (m.id)}
			<button role="menuitemradio" aria-checked={value === m.id} onclick={() => pick(m.id)}><Icon name={m.icon} /><span><b>{m.name}</b><small>{m.about}</small></span></button>
		{/each}
	{/each}
</div>

<style>
	.mode {
		gap: 8px;
		background: var(--well);
	}

	.mode :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	.modes {
		position: fixed;
		inset: auto;
		margin: 0;
		width: 280px;
		padding: 6px;
	}

	.modes:popover-open {
		display: flex;
		flex-direction: column;
	}

	.group {
		margin: 8px 10px 4px;
		font-size: calc(11px * var(--text-scale, 1));
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--page-muted);
	}

	.modes button {
		all: unset;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 8px 10px;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}

	.modes button :global(svg.i) {
		flex: none;
		width: 17px;
		height: 17px;
		color: var(--page-muted);
	}

	.modes button span {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.modes small {
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	.modes button:hover,
	.modes button:focus-visible,
	.modes button[aria-checked='true'] {
		background: var(--well);
	}
</style>
