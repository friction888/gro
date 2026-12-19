<script lang="ts">
	// One look for every warning in gro (owner, 2026-11-05): black, white words, a red triangle, whatever the theme,
	// so it is always seen. Fixed colours, an exception to the palette rule (CLAUDE.md).
	import type { Snippet } from 'svelte';
	import Icon from '#lib/Icon.svelte';

	let { children, role = 'note' }: { children: Snippet; role?: 'note' | 'alert' | 'status' } = $props();
</script>

<p class="warning" {role}><Icon name="alert" /><span>{@render children()}</span></p>

<style>
	.warning {
		display: flex;
		gap: 10px;
		margin: 0;
		padding: 12px 14px;
		border-radius: var(--radius-sm, 6px);
		background: #000000;
		color: #ffffff;
		font-size: calc(12px * var(--text-scale, 1));
		line-height: 1.5;
		text-align: left;
	}

	.warning :global(svg.i) {
		flex: none;
		width: 16px;
		height: 16px;
		margin-top: 1px;
		color: #ff3b30;
	}

	.warning :global(code) {
		color: #ffffff;
		background: rgb(255 255 255 / 0.15);
	}
</style>
