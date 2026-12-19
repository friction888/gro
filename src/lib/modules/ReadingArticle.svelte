<script lang="ts">
	// One article to read in a gro window (owner, 2026-10-15): News's reader, also Wikipedia's whole article. The
	// window itself does not scroll (Modal): this does. A readable measure (about 65 letters a line), the title,
	// a muted line under it, the lead picture, then the text (`children`: made-safe HTML or plain paragraphs).
	import type { Snippet } from 'svelte';

	let { label, title, by = '', image = '', children }: { label: string; title: string; by?: string; image?: string; children: Snippet } = $props();
</script>

<div class="reading">
	<article class="reader card" aria-label={label}>
		<header>
			<h2>{title}</h2>
			{#if by}<p class="by">{by}</p>{/if}
		</header>
		{#if image}<img class="lead" src={image} alt="" />{/if}
		<div class="text">{@render children()}</div>
	</article>
</div>

<style>
	.reading {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0 1rem;
	}

	/* A card, as the dashboard's tiles look (the window shows the dashboard's own background). */
	.reader {
		display: block;
		max-width: 40em;
		margin: 0 auto 1rem;
		padding: 1.5em 2em 2.5em;
		font-size: calc(16px * var(--text-scale, 1));
		line-height: 1.65;
	}

	header {
		margin-bottom: 1.5em;
	}

	h2 {
		margin: 0 0 0.4em;
		font-size: 1.75em;
		line-height: 1.2;
		letter-spacing: -0.01em;
		text-wrap: balance;
	}

	.by {
		margin: 0;
		font-size: 0.85em;
		color: var(--page-muted, var(--muted));
	}

	.lead,
	.text :global(img) {
		display: block;
		max-width: 100%;
		height: auto;
		margin: 1.5em 0;
		border-radius: var(--radius-sm);
	}

	/* The whole picture, never cropped (a portrait keeps its face): at most the measure's width and 24em high. */
	.lead {
		width: auto;
		max-height: 24em;
		margin-top: 0;
	}

	.text :global(p) {
		margin: 0 0 1em;
	}

	.text :global(a) {
		color: var(--accent);
		text-underline-offset: 0.15em;
	}

	.text :global(h2),
	.text :global(h3),
	.text :global(h4) {
		margin: 1.8em 0 0.5em;
		line-height: 1.3;
		text-wrap: balance;
	}

	.text :global(h3) {
		font-size: 1.25em;
	}

	.text :global(h4) {
		font-size: 1.05em;
	}

	.text :global(figcaption),
	.text :global(.short) {
		font-size: 0.85em;
		color: var(--page-muted, var(--muted));
	}

	.text :global(blockquote) {
		margin: 1.2em 0;
		padding: 0.6em 1em;
		border-radius: var(--radius-sm);
		background: var(--well);
	}

	/* The way out to the source, at the end. */
	.text :global(.out) {
		margin-top: 2em;
	}
</style>
