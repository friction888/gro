<script lang="ts">
	// The tools' names on their tiles (palette, board, style, print, draw): in bold letters, as big as the tile allows
	// (owner, 2026-10-29: English names, the Swedish wordmark pictures retired with them).
	let { name }: { name: string } = $props();
</script>

<span class="mark" aria-hidden="true" style:--letters={name.length}>{name}</span>

<style>
	.mark {
		font-size: min(calc(150cqw / var(--letters, 6)), 45cqh);
		font-weight: 800;
		letter-spacing: -0.04em;
		line-height: 1;
	}
</style>
