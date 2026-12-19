<script lang="ts">
	// The "Are you sure?" window (owner, 2026-10-06), opened by `ask` (src/lib/ask.svelte.ts). A small gro
	// window: it grows out of the press that asked, like every window (DESIGN, Motion), with a title, a line
	// saying what happens, Cancel, and the action named ("Delete", "Restore"). Esc or a click outside cancels.
	import { asking } from '#lib/ask.svelte.js';
	import { atPress } from '#lib/Modal.svelte';
	import { zoom } from '#lib/zoom.js';

	let dialog = $state<HTMLDialogElement>();
	let cancel = $state<HTMLButtonElement>();
	let go = $state<HTMLButtonElement>();
	let from: DOMRect | undefined;
	let busy = false;

	$effect(() => {
		const q = asking.now;
		if (!q || !dialog || dialog.open) return;
		dialog.showModal();
		from = atPress();
		zoom(dialog, from, false, true);
		(q.danger ? cancel : go)?.focus();
	});

	async function answer(yes: boolean) {
		const q = asking.now;
		if (!q || busy || !dialog) return;
		busy = true;
		const anims = zoom(dialog, from, true, true);
		await Promise.all(anims.map((a) => a.finished));
		dialog.close();
		anims.forEach((a) => a.cancel());
		busy = false;
		if (asking.now === q) asking.now = null;
		q.answer(yes);
	}

	let pressedBackdrop = false;
</script>

<!-- svelte-ignore a11y_click_events_have_key_events (Esc cancels too) -->
<dialog
	class="panel"
	bind:this={dialog}
	aria-labelledby="confirm-title"
	aria-describedby="confirm-text"
	oncancel={(e) => (e.preventDefault(), answer(false))}
	onpointerdown={(e) => (pressedBackdrop = e.target === dialog)}
	onclick={(e) => (pressedBackdrop && e.target === dialog && answer(false), (pressedBackdrop = false))}
>
	{#if asking.now}
		<h2 id="confirm-title">{asking.now.title}</h2>
		<p id="confirm-text">{asking.now.text}</p>
		<div class="buttons">
			<button class="btn" bind:this={cancel} onclick={() => answer(false)}>Cancel</button>
			<button class="btn" class:danger={asking.now.danger} class:primary={!asking.now.danger} bind:this={go} onclick={() => answer(true)}>{asking.now.action}</button>
		</div>
	{/if}
</dialog>

<style>
	dialog {
		width: min(400px, calc(100vw - 2rem));
		padding: 20px 20px 16px;
		box-sizing: border-box;
	}

	dialog::backdrop {
		background: color-mix(in srgb, #000 55%, transparent);
		backdrop-filter: blur(var(--blur));
	}

	h2 {
		margin: 0 0 8px;
		font-size: calc(18px * var(--text-scale, 1));
		font-weight: 800;
		letter-spacing: -0.02em;
	}

	p {
		margin: 0 0 20px;
		font-size: calc(13px * var(--text-scale, 1));
		line-height: 1.5;
		color: var(--page-muted);
	}

	.buttons {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
</style>
