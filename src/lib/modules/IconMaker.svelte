<script lang="ts">
	// Icon on (owner, 2026-11-16; rules in ownicons.ts): in any drawing mode, a square is framed round what is drawn
	// (shown on the canvas by IconFrame.svelte), the icon is previewed small, medium and large on a tile, as a bookmark
	// would show it, and Save as icon keeps it for gro's icon picker under Own. Saved ones are listed under it.
	import { untrack } from 'svelte';
	import Icon from '#lib/Icon.svelte';
	import { ask } from '#lib/ask.svelte.js';
	import { frameAround, iconSvg, inner, newIconId, readOwnIcons, type IconKind, type OwnIcon } from '#lib/modules/ownicons.js';

	let { kind, data, values, set, box = $bindable(null) }: { kind: IconKind; data: OwnIcon['data']; values: Record<string, unknown>; set: (key: string, value: string) => void; box?: [number, number, number] | null } = $props();

	// What is drawn, measured by the browser in the drawing's own units.
	let probe = $state<SVGSVGElement>();
	$effect(() => {
		if (!probe) return;
		probe.innerHTML = inner(kind, data);
		const b = probe.getBBox();
		box = b.width || b.height ? frameAround([b.x, b.y, b.width, b.height]) : null;
	});
	const src = $derived(box ? `data:image/svg+xml,${encodeURIComponent(iconSvg({ kind, data, box }, 128))}` : '');

	let saved = $state(readOwnIcons(untrack(() => values.ownIcons))); // read once: the window is made fresh each time it opens
	let name = $state('');
	let note = $state('');
	const keep = () => set('ownIcons', JSON.stringify(saved));
	function save() {
		if (!box) return;
		saved = [...saved, { id: newIconId(), name: name.trim(), kind, data: $state.snapshot(data) as OwnIcon['data'], box: [...box] }];
		keep();
		[name, note] = ['', 'Saved: pick it under Own when you choose a bookmark icon.'];
		setTimeout(() => (note = ''), 4000);
	}
	async function remove(i: OwnIcon) {
		if (!(await ask(`Delete the icon “${i.name || 'Own icon'}”?`, 'Bookmarks using it show their letter instead. The drawing stays.', 'Delete'))) return;
		saved = saved.filter((x) => x.id !== i.id);
		keep();
	}
	const thumb = (i: OwnIcon) => `data:image/svg+xml,${encodeURIComponent(iconSvg(i, 64))}`;
</script>

<svg class="probe" bind:this={probe} aria-hidden="true"></svg>
<section class="card icon">
	<h3>As an icon</h3>
	{#if box}
		<div class="sizes" aria-label="The icon on a tile, small, medium and large">
			{#each [['Small', 28], ['Medium', 48], ['Large', 76]] as const as [label, px] (label)}
				<div><span class="tile" style:width="{px}px" style:height="{px}px"><img {src} alt="" width={px * 0.72} height={px * 0.72} /></span><small>{label}</small></div>
			{/each}
		</div>
		<label class="name"><span class="caption">Name</span><input class="input" bind:value={name} placeholder="Icon" onkeydown={(e) => e.key === 'Enter' && save()} /></label>
		<button class="btn primary save" onclick={save}><Icon name="star" />Save as icon</button>
		{#if note}<p class="note" aria-live="polite">{note}</p>{/if}
	{:else}
		<p class="note">Draw something: the frame goes round it.</p>
	{/if}
	{#if saved.length}
		<div class="saved" role="list" aria-label="Your icons">
			{#each saved as i (i.id)}
				<span class="one" role="listitem" title={i.name || 'Own icon'}><img src={thumb(i)} alt={i.name || 'Own icon'} /><button class="drop" aria-label="Delete {i.name || 'Own icon'}" onclick={() => remove(i)}><Icon name="x" /></button></span>
			{/each}
		</div>
	{/if}
</section>

<style>
	.probe {
		position: absolute;
		width: 0;
		height: 0;
		visibility: hidden;
		overflow: hidden;
	}

	.icon {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.sizes {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		padding: 14px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}

	.sizes div {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
	}

	.sizes small {
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	/* A tile as the dashboard draws one: its colour, rounded. */
	.tile {
		display: grid;
		place-items: center;
		border-radius: 22%;
		background: var(--surface);
	}

	.name {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.save {
		justify-content: center;
	}

	.note {
		margin: 0;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	.saved {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.one {
		position: relative;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 22%;
		background: var(--surface);
	}

	.one img {
		width: 30px;
		height: 30px;
	}

	.drop {
		all: unset;
		position: absolute;
		top: -6px;
		right: -6px;
		display: none;
		place-items: center;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: var(--panel);
		box-shadow: var(--float);
		cursor: pointer;
	}

	.drop :global(svg.i) {
		width: 12px;
		height: 12px;
	}

	.one:hover .drop,
	.drop:focus-visible {
		display: grid;
	}
</style>
