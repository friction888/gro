<script lang="ts">
	// A Text as a split-flap board (owner, 2026-11-30): a cell per character, each line a row, as big as the tile
	// allows; `cols` and `rows` the biggest page's, so the board keeps its size from page to page (pages: Header).
	// Cells start blank and flip in, a little apart.
	import Flap from '#lib/modules/Flap.svelte';

	let { lines, cols, rows, align = 'left', still = false }: { lines: string[]; cols: number; rows: number; align?: string; still?: boolean } = $props();
	let box = $state({ w: 0, h: 0 });
	const pad = (l: string) => {
		const room = Math.max(0, cols - [...l].length);
		const left = align === 'right' ? room : align === 'center' ? Math.floor(room / 2) : 0;
		return [...' '.repeat(left), ...l, ...' '.repeat(room - left)];
	};
	const grid = $derived(Array.from({ length: Math.max(rows, lines.length) }, (_, r) => pad(lines[r] ?? '')));
	// A cell 0.72 as wide as it is tall, with a gap of a tenth of its width (room for the gaps kept).
	const cw = $derived(Math.max(4, Math.min(box.w / cols, (box.h / Math.max(1, grid.length)) * 0.72) / 1.12));
</script>

<div class="board" role="img" aria-label={lines.filter(Boolean).join(' ')} bind:clientWidth={box.w} bind:clientHeight={box.h} style:--cw="{cw}px" style:font-size="{cw * 1.3}px" style:--across={align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start'}>
	{#each grid as row, r (r)}
		<div class="row">
			{#each row as ch, i (i)}
				<div class="cell"><Flap {ch} {still} delay={(((i * 7 + r * 3) % 9) * 40)} /></div>
			{/each}
		</div>
	{/each}
</div>

<style>
	.board {
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		justify-content: center;
		gap: calc(var(--cw) * 0.12);
		font-weight: 700;
		overflow: hidden;
	}

	.row {
		display: flex;
		justify-content: var(--across);
		gap: calc(var(--cw) * 0.1);
	}

	.cell {
		width: var(--cw);
		height: calc(var(--cw) / 0.72);
		flex: none;
	}
</style>
