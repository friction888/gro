<script lang="ts">
	// Growing out (owner's calls, 2026-09-29, 2026-10-17 "one system for one thing"): a small Search, Note or 1 × 1
	// face opens bigger. The grid draws the grown part as a tile of the module's group while it is open (Grid,
	// `grownCells` in grow.ts), so the group simply becomes a new shape: outline, corners, curves, shade, shadow. This
	// carries the content on it: it fades in once the part has grown, and out as it pulls back. One open at a time:
	// opening one pulls any other back. Esc or a press outside pulls it back.
	import { getContext, type Snippet } from 'svelte';
	import { GROW_IN_GRID, type GrowInGrid } from '#lib/modules/grow.js';

	let {
		anchor,
		w,
		h,
		text,
		onclose,
		children
	}: {
		/** The spot it grows from, inside its module: it finds its module from it, and follows it. */
		anchor: HTMLElement;
		/** How big it grows, in half-cells (at least the module's own size). */
		w: number;
		h: number;
		/** The text colour on that tile. */
		text: string;
		/** After it has pulled back. */
		onclose: () => void;
		/** The content, with the room it has (px). */
		children: Snippet<[{ width: number; height: number }]>;
	} = $props();

	const DURATION = 250;
	const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const grid = getContext<GrowInGrid | undefined>(GROW_IN_GRID);
	// svelte-ignore state_referenced_locally (opened once, where it is)
	const id = anchor.closest<HTMLElement>('[data-module]')?.dataset.module ?? '';
	// svelte-ignore state_referenced_locally
	const placed = (id && grid?.open(id, w, h, () => close())) || null;
	// Its content sits inside the grown part's tile, as a tile's does (half the gap in from its cells).
	const inset = (placed?.gap ?? 0) / 2;
	const room = { width: (placed?.width ?? 0) - 2 * inset, height: (placed?.height ?? 0) - 2 * inset };

	// It scrolls with the page as the page does (placed on the page, not the window: re-placing it each frame after
	// a scroll trailed behind, owner 2026-10-17), and follows its tile, frame by frame, when the tile moves on the
	// page (the group dragged or put down) or inside something that scrolls on its own.
	const page = [scrollX, scrollY];
	let shift = $state([0, 0]);
	$effect(() => {
		const at = () => {
			const r = anchor.getBoundingClientRect();
			return [r.left + scrollX, r.top + scrollY];
		};
		const r0 = at();
		let frame = requestAnimationFrame(function follow() {
			const r = at();
			if (r[0]! - r0[0]! !== shift[0] || r[1]! - r0[1]! !== shift[1]) shift = [r[0]! - r0[0]!, r[1]! - r0[1]!];
			frame = requestAnimationFrame(follow);
		});
		return () => cancelAnimationFrame(frame);
	});

	let box = $state<HTMLElement>();
	let content = $state<HTMLElement>();
	let closing = false;

	// An animation is only the way there: if the browser holds it back (a tab in the background), it is
	// finished by the clock, so the content is always usable and closing never waits forever.
	const atMost = (anims: Animation[]) => new Promise<void>((done) => {
		const t = setTimeout(() => (anims.forEach((a) => a.finish()), done()), DURATION + 100);
		Promise.all(anims.map((a) => a.finished)).then(() => (clearTimeout(t), done()), () => (clearTimeout(t), done()));
	});

	$effect(() => {
		if (!placed) return void queueMicrotask(onclose); // not on a grid: nothing to grow on
		box!.showPopover();
		if (!still) atMost([content!.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration: DURATION, easing: 'ease-out' })]);
		// Taken away while open (deleted, another dashboard): the grid's part goes too.
		return () => void (!closing && grid?.close(id));
	});

	/** Pull back into the spot, then tell the owner. */
	export async function close() {
		if (closing || !placed) return;
		closing = true;
		await Promise.all([still ? null : atMost([content!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURATION * 0.4, fill: 'forwards' })]), grid!.close(id)]);
		onclose();
	}

	/** The grown box on screen (Search puts its list under it). */
	export const element = () => box;
</script>

<svelte:window
	onkeydown={(e) => e.key === 'Escape' && close()}
	onpointerdown={(e) => !box?.contains(e.target as Node) && !(e.target as Element).closest?.('[popover]') && close()}
/>

{#if placed}
	<div class="grow" popover="manual" bind:this={box} style:left="{placed.left + inset + page[0]! + shift[0]!}px" style:top="{placed.top + inset + page[1]! + shift[1]!}px" style:width="{room.width}px" style:height="{room.height}px">
		<div class="content" bind:this={content} style:color={text}>{@render children(room)}</div>
	</div>
{/if}

<style>
	.grow {
		position: absolute; /* in the top layer, absolute is on the page: it scrolls with it */
		inset: auto;
		margin: 0;
		padding: 0;
		border: 0;
		overflow: visible;
		background: none; /* the grid draws its tile */
	}

	.content {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		padding: 8px;
		box-sizing: border-box;
	}
</style>
