<script lang="ts">
	// A headline's publisher as its own icon (BBC, Pitchfork), from gro's icon store (/api/icon, the same as
	// bookmarks: a brand logo in the tile's text colour, else the site's icon), or its first letter.
	import type { TileLook } from '#lib/theme.js';
	import { iconUrl } from '#lib/modules/icons.js';

	let { site, name, tile }: { site: string; name: string; tile?: TileLook } = $props();
	let src = $state<string | null>(null);

	$effect(() => {
		src = null;
		if (!site) return;
		let stale = false;
		iconUrl(site, tile?.text ?? '#ffffff', !!tile?.dark).then((u) => !stale && (src = u));
		return () => (stale = true);
	});
</script>

<span class="src" aria-hidden="true">
	{#if src}<img {src} alt="" draggable="false" onerror={() => (src = null)} />{:else}{name.trim().charAt(0).toUpperCase() || '·'}{/if}
</span>

<style>
	.src {
		flex: none;
		width: 1.5em;
		height: 1.5em;
		display: grid;
		place-items: center;
		overflow: hidden;
		border-radius: 0.4em;
		background: color-mix(in srgb, currentColor 10%, transparent);
		font-size: 0.85em;
		font-weight: 700;
		line-height: 1;
	}

	img {
		width: 78%;
		height: 78%;
		object-fit: contain;
	}
</style>
