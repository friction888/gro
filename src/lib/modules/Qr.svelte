<script lang="ts">
	// QR handoff, drawn directly (owner, 2026-10-07; rules in qr.ts): paste or type a link on the tile and it
	// shows as a QR code to point the phone's camera at. Always dark squares on a light plate with a blank edge,
	// whatever the tile, since that is what phones read best: the palette's darkest and lightest colours.
	import Icon from '#lib/Icon.svelte';
	import Empty from '#lib/modules/Empty.svelte';
	import { getApp } from '#lib/app.js';
	import { paletteOf } from '#lib/theme.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { qrInk, qrPath } from '#lib/modules/qr.js';

	let { config, setValue }: ModuleProps<{ text?: string }> = $props();
	const app = getApp();
	const text = $derived(config.text ?? '');
	const qr = $derived(qrPath(text));

	// Of the palette, the pair that differs most: dark squares, light plate.
	const ink = $derived(qrInk(app ? [...paletteOf(app.look())] : []));
</script>

<div class="room">
	<div class="field">
		<input class="link" aria-label="Link to show as a QR code" placeholder="Paste a link…" value={text} oninput={(e) => setValue?.('text', e.currentTarget.value)} onfocus={(e) => e.currentTarget.select()} />
		{#if text}<button class="clear" aria-label="Clear" title="Clear" onclick={() => setValue?.('text', '')}><Icon name="x" /></button>{/if}
	</div>
	<div class="code">
		{#if qr}
			<svg viewBox="0 0 {qr.size} {qr.size}" role="img" aria-label="QR code for {text}" shape-rendering="crispEdges">
				<rect width={qr.size} height={qr.size} rx="1" fill={ink.light} />
				<path d={qr.d} fill={ink.dark} />
			</svg>
		{:else}
			<Empty icon="qr" text={text ? 'Too long for a QR code.' : 'Paste a link and point your phone’s camera at the code.'} />
		{/if}
	</div>
</div>

<style>
	.room {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}

	.field {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 2px 4px 2px 10px;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.link {
		flex: 1;
		min-width: 0;
		padding: 4px 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		font-size: calc(12px * var(--text-scale, 1));
		text-overflow: ellipsis;
	}

	.link::placeholder {
		color: var(--muted);
	}

	.link:focus {
		outline: none;
	}

	.field:focus-within {
		box-shadow: 0 0 0 2px var(--tile-accent, currentColor);
	}

	.clear {
		all: unset;
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		color: var(--muted);
		cursor: pointer;
	}

	.clear:hover,
	.clear:focus-visible {
		color: inherit;
	}

	.clear :global(svg.i) {
		width: 12px;
		height: 12px;
	}

	/* The code as big as the space left allows, square. */
	.code {
		flex: 1;
		min-height: 0;
		display: grid;
		place-items: center;
		container-type: size;
	}

	svg {
		width: min(100cqw, 100cqh);
		height: min(100cqw, 100cqh);
	}

</style>
