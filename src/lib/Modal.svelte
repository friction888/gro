<script lang="ts" module>
	// Where the last press was: a window told no tile of its own grows out of it (DESIGN, Windows: every
	// window grows out of where it was opened from).
	let lastPress: { x: number; y: number } | undefined;
	if (typeof window !== 'undefined') window.addEventListener('pointerdown', (e) => (lastPress = { x: e.clientX, y: e.clientY }), true);
	export const atPress = () => (lastPress ? new DOMRect(lastPress.x - 20, lastPress.y - 20, 40, 40) : undefined);
</script>

<script lang="ts">
	// One window for every full-screen thing gro opens: a folder's board, Modules, Settings. It owns the
	// size and look (80% x 80% of the screen, nearly full on phones; the creative tools the whole screen), the
	// grow-out-of-its-tile animation, and the ways out (the close button, Esc, a click outside). What goes inside is the caller's.
	import { setContext, type Snippet } from 'svelte';
	import Icon from '#lib/Icon.svelte';
	import { zoom } from '#lib/zoom.js';

	let {
		title,
		tile,
		faded = false,
		narrow = false,
		wide = false,
		small = false,
		full = false,
		fit,
		besideTitle = false,
		noTitle = false,
		onclosed,
		head,
		actions,
		middle,
		children
	}: {
		title: string;
		/** Where this window belongs on the screen: it grows out of that rectangle and shrinks back into
		 *  it. Read when opening and closing, since the tile may have moved. Left out (or nothing there): it
		 *  grows out of where the last press was (the menu item, the button), and shrinks back there. */
		tile?: () => DOMRect | undefined;
		/** Dimmed right down, so what is behind shows through (dragging a module out of a folder). */
		faded?: boolean;
		/** One column of settings (Modules): half as wide, and only as tall as it needs. */
		narrow?: boolean;
		/** As wide and as tall as what is in it (New module's Type list: categories beside three columns of kinds). */
		wide?: boolean;
		/** A little window for a few things (a calendar day): about 440 px wide, as tall as it needs. */
		small?: boolean;
		/** The whole screen (the creative tools, owner 2026-10-30: a part of gro of its own). */
		full?: boolean;
		/** A size in px for what is in it (a folder set to fit), at most 80 % of the screen. */
		fit?: { w: number; h: number };
		/** `middle` right after the title, not over the work (draw's mode menu, owner 2026-11-16). */
		besideTitle?: boolean;
		/** The title left out of sight (it still names the window), its room kept (a folder's Name in its window, off). */
		noTitle?: boolean;
		/** After it has closed, whatever closed it. */
		onclosed?: () => void;
		/** Room at the start of the title row, before the title (the folder's Back button). */
		head?: Snippet;
		/** At the end of the title row, before the ✕. */
		actions?: Snippet;
		/** In the middle of the title row (draw's modes). */
		middle?: Snippet;
		children: Snippet;
	} = $props();

	let dialog: HTMLDialogElement;
	/** Room in the title row, before the ✕, that what is inside can fill (a creative tool's saving: Studio.svelte). */
	let slot = $state<HTMLElement>();
	setContext('modal-actions', () => slot);
	/** Beside the title (`besideTitle`), what is inside can put its mode menu there too (story's, owner 2026-11-22). */
	let middleSlot = $state<HTMLElement>();
	setContext('modal-middle', () => middleSlot);
	let closing = false;
	/** Where it grew from, for shrinking back when its tile is gone or it had none. */
	let origin: DOMRect | undefined;

	/** The window itself, for the few things that need to measure it or look inside. */
	export const element = () => dialog;
	export const isOpen = () => !!dialog?.open;
	/** Closing: it is still on screen, shrinking away. Nothing new should open into it. */
	export const isBusy = () => closing;

	export function open() {
		if (closing || dialog.open) return;
		dialog.showModal();
		origin = tile?.() ?? atPress();
		zoom(dialog, origin, false, true);
	}

	export async function close() {
		if (!dialog.open || closing) return;
		closing = true;
		const anims = zoom(dialog, tile?.() ?? origin, true, true);
		await Promise.all(anims.map((a) => a.finished));
		dialog.close();
		anims.forEach((a) => a.cancel());
		closing = false;
	}

	// Clicking outside (on the dimmed backdrop) closes it. Both press and release must be outside, so
	// dragging a module out of a folder and letting go does not close it by accident.
	let pressedBackdrop = false;
	function backdropClick(e: MouseEvent) {
		if (pressedBackdrop && e.target === dialog) close();
		pressedBackdrop = false;
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events (Esc closes it too) -->
<dialog
	class="panel"
	class:beside={besideTitle}
	class:faded
	class:narrow={narrow && !wide}
	class:wide
	class:small
	class:full
	style:width={fit ? `min(${fit.w}px, 80vw)` : undefined}
	style:height={fit ? `min(${fit.h}px, 80vh)` : undefined}
	style:margin-top={fit ? '10vh' : undefined}
	style:margin-bottom={fit ? 'auto' : undefined}
	bind:this={dialog}
	onclose={onclosed}
	oncancel={(e) => {
		e.preventDefault(); // Esc: close with the zoom, not at once
		close();
	}}
	onpointerdown={(e) => (pressedBackdrop = e.target === dialog)}
	onclick={backdropClick}
	aria-label={title}
>
	<header>
		{@render head?.()}
		<h2 style:visibility={noTitle ? 'hidden' : null}>{title}</h2>
		{#if middle || besideTitle}<div class="middle" bind:this={middleSlot}>{@render middle?.()}</div>{/if}
		{@render actions?.()}
		<div class="slot" bind:this={slot}></div>
		<button class="btn icon close" onclick={close} aria-label="Close" title="Close"><Icon name="x" /></button>
	</header>
	{@render children()}
</dialog>

<style>
	/* 80% x 80% of the screen (owner's call), nearly full screen on phones. */
	dialog {
		width: calc(100vw - 2rem);
		height: calc(100dvh - 2rem);
		max-width: none;
		max-height: none;
		padding: 0;
		flex-direction: column;
		overflow: hidden;
	}

	dialog[open] {
		display: flex;
	}

	/* The dashboard's own background (owner, 2026-11-05): its colour and its picture under the Dim veil, lined up
	   with the page's; see-through as menus are when Blur is on. A creative tool keeps its solid work colour. */
	dialog:not(.full) {
		background-color: color-mix(in srgb, var(--base) var(--panel-alpha), transparent);
		background-image: var(--page-picture, none);
		background-size: cover;
		background-position: center;
		background-attachment: fixed;
		background-repeat: no-repeat;
	}

	@media (min-width: 640px) {
		dialog {
			width: 80vw;
			height: 80vh;
		}
	}

	@media (min-width: 640px) {
		dialog.narrow {
			width: max(40vw, 480px);
			height: auto;
			max-height: 80vh;
		}

		dialog.wide {
			width: fit-content;
			height: fit-content;
			max-height: 80vh;
		}

		/* fit-content: a modal dialog stretches between its top and bottom insets on auto. */
		dialog.small {
			width: 440px;
			height: fit-content;
			max-height: 80vh;
		}
	}

	/* Solid: a part of gro of its own, the dashboard not showing through. */
	dialog.full {
		width: 100vw;
		height: 100dvh;
		border-radius: 0;
		background: var(--panel);
	}

	dialog::backdrop {
		background: color-mix(in srgb, #000 55%, transparent);
		backdrop-filter: blur(var(--blur));
	}

	/* A module is being dragged out: fade the window so the dashboard underneath shows. */
	dialog.faded {
		opacity: 0.25;
	}

	dialog.faded::backdrop {
		background: transparent;
		backdrop-filter: none;
	}

	header {
		position: relative;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 12px;
	}

	header .middle {
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
	}

	/* A creative tool's modes line up with its work, right of Studio's column (14 + 320 + 14 px, Studio.svelte). */
	@media (min-width: 641px) {
		.full header .middle {
			left: 348px;
			transform: none;
		}
	}

	header h2 {
		flex: 1;
		margin: 0;
		font-size: calc(20px * var(--text-scale, 1));
		font-weight: 800;
		letter-spacing: -0.02em;
	}

	.beside header h2 {
		flex: none;
	}

	.beside header .middle {
		position: static;
		transform: none;
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.beside header .slot {
		margin-left: auto;
	}

	.beside header .close {
		margin-left: 0;
	}

	.beside header .slot:empty ~ .close {
		margin-left: auto; /* nothing in the title row's right: Close still at its end */
	}

	header .slot {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	header .slot:empty {
		display: none;
	}

	header .close {
		margin-left: auto;
	}

	/* A phone (owner, 2026-11-23): the title and ✕ on the first line, so ✕ is always on the screen; the mode menu
	   and the tool's buttons (Undo, Send to, Export…) wrap onto lines of their own under them. */
	@media (max-width: 640px) {
		header {
			flex-wrap: wrap;
			row-gap: 8px;
		}

		header .close,
		.beside header .close,
		.beside header .slot:empty ~ .close {
			order: 1;
			margin-left: auto;
		}

		.beside header .middle,
		header .slot,
		.beside header .slot {
			order: 2;
			flex: 1 0 100%; /* a line of its own, never beside ✕ */
			flex-wrap: wrap;
			margin-left: 0;
		}
	}
</style>
