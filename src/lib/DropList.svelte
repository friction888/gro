<script lang="ts">
	// LAN drop's list, on the tile and the phone page: newest first; text with Copy, a file with Save; where it came
	// from and when it goes; × removes it. Colours from currentColor, so it suits a tile and a page.
	import { copyText } from '#lib/copy.js';
	import { left, removeDrop, type Drop } from '#lib/drops.js';
	import { bytes } from '#lib/modules/units.js';

	let { drops, now, onchange, big = false }: { drops: Drop[]; now: number; onchange: () => void; big?: boolean } = $props();
	let copied = $state('');

	async function copy(d: Drop) {
		if (await copyText(d.text ?? '')) {
			copied = d.id;
			setTimeout(() => copied === d.id && (copied = ''), 1500);
		}
	}
	async function remove(d: Drop) {
		await removeDrop(d.id);
		onchange();
	}
</script>

<ul class="drops" class:big aria-label="Drops">
	{#each drops as d (d.id)}
		<li class="drop">
			<span class="what">
				{#if d.kind === 'text'}<span class="text">{d.text}</span>{:else}<span class="file">{d.name}</span>{/if}
				<small>{d.source === 'phone' ? 'From the phone' : 'From the desktop'}{d.kind === 'file' ? ` · ${bytes(d.size)}` : ''} · {left(d.expires, now)}</small>
			</span>
			{#if d.kind === 'text'}
				<button class="act" onclick={() => copy(d)}>{copied === d.id ? 'Copied' : 'Copy'}</button>
			{:else}
				<a class="act" href="/api/drops/{d.id}" download={d.name}>Save</a>
			{/if}
			<button class="x" aria-label="Delete {d.name}" title="Delete" onclick={() => remove(d)}>×</button>
		</li>
	{/each}
</ul>

<style>
	.drops {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.35em;
	}

	.drop {
		display: flex;
		align-items: center;
		gap: 0.6em;
		padding: 0.4em 0.6em;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
	}

	.big .drop {
		padding: 0.8em 1em;
		font-size: 1.1em;
	}

	.what {
		flex: 1;
		min-width: 0;
		display: grid;
	}

	.text,
	.file {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.big .text {
		white-space: pre-wrap;
		word-break: break-word;
	}

	.file {
		font-weight: 700;
	}

	small {
		font-size: 0.8em;
		opacity: 0.7;
	}

	.act {
		flex: none;
		padding: 0.25em 0.8em;
		border: 0;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 14%, transparent);
		color: inherit;
		font: inherit;
		font-size: 0.85em;
		text-decoration: none;
		cursor: pointer;
	}

	.big .act {
		padding: 0.6em 1.2em;
	}

	.act:hover,
	.act:focus-visible {
		background: color-mix(in srgb, currentColor 22%, transparent);
	}

	.x {
		all: unset;
		flex: none;
		padding: 0 0.3em;
		font-size: 1.2em;
		opacity: 0.6;
		cursor: pointer;
	}

	.x:hover,
	.x:focus-visible {
		opacity: 1;
	}
</style>
