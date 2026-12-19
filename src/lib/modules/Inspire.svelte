<script lang="ts">
	// Inspiration, drawn directly (owner, 2026-10-29; rules in inspire.ts): a picture a day (Graphic design, Old
	// graphic design or your own channel on Are.na, or Wikimedia Commons' Picture of the Day) filling the tile, its main colours in a row along the bottom (a click copies one), and on pointing, what it is
	// and who made it, under which licence. Small buttons in the top corner (owner, 2026-10-29): Send to… (2026-11-01: the picture, or its colours), Add to palette (its colours in one click, 2026-11-16), Reload, another
	// day's picture (kept for the rest of the day), and the link to its page on Commons; the rest of the picture
	// moves the tile like any other. Read once an hour.
	import { copyText } from '#lib/copy.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import Icon from '#lib/Icon.svelte';
	import Empty from '#lib/modules/Empty.svelte';
	import { arenaChannelUrl, arenaLength, arenaPageUrl, arenaSlug, CHANNELS, dayShown, potdUrl, readArena, readPotd, seedFor, utcDay, type Potd, type Source } from '#lib/modules/inspire.js';
	import { photoColours } from '#lib/modules/palettes.js';
	import SendTo from '#lib/modules/SendTo.svelte';

	let { config, setValue }: ModuleProps<{ colours?: number; pick?: string; source?: Source; channel?: string }> = $props();

	let potd = $state<Potd | null>(null);
	let problem = $state('');
	// The picture did not load (offline, Wikimedia down): the shared empty look, never a broken image (UI review, 2026-11-22).
	let broken = $state('');
	let colours = $state<string[]>([]);
	let copied = $state('');
	const picture = (src: string) => `/api/picture?url=${encodeURIComponent(src)}`;

	const ask = async (url: string, ttl: number) => {
		const res = await fetch(`/api/data?url=${encodeURIComponent(url)}&ttl=${ttl}`).catch(() => null);
		return res?.ok ? res.json() : null;
	};
	async function load(source: Source, channel: string, pick: unknown) {
		const now = Date.now();
		let found: Potd | null = null;
		if (source === 'photo') found = readPotd(await ask(potdUrl(dayShown(pick, now)), 3_600_000));
		else {
			const slug = source === 'own' ? arenaSlug(channel) : CHANNELS[source];
			if (!slug) return void (problem = 'Paste an Are.na channel\'s address in Edit.');
			const length = arenaLength(await ask(arenaChannelUrl(slug), 86_400_000));
			if (!length) return void (problem = 'That Are.na channel could not be read (is it public?).');
			const index = Math.floor(seedFor(pick, now) * length);
			found = readArena(await ask(arenaPageUrl(slug, index), 86_400_000), index);
		}
		if (!found) return void (problem = potd ? '' : 'The picture could not be read.');
		[potd, problem] = [found, ''];
	}
	$effect(() => {
		const [source, channel, pick] = [config.source ?? 'design', config.channel ?? '', config.pick];
		load(source, channel, pick);
		const t = setInterval(() => !document.hidden && load(source, channel, pick), 3_600_000);
		return () => clearInterval(t);
	});

	// Its main colours: the picture shrunk to 120 px on a canvas, its colours counted (as palette does with a photo).
	$effect(() => {
		// Up to Colours (five to start); fewer when the picture has fewer that differ (owner, 2026-11-16).
		const n = Math.max(2, Math.min(5, Number(config.colours) || 5));
		if (!potd) return;
		const img = new Image();
		img.onload = () => {
			const k = 120 / Math.max(img.width, img.height);
			const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) });
			const g = c.getContext('2d', { willReadFrequently: true })!;
			g.drawImage(img, 0, 0, c.width, c.height);
			colours = photoColours(g.getImageData(0, 0, c.width, c.height).data, n, 35);
		};
		img.src = picture(potd.src);
	});
	/** Another day's picture, kept for the rest of today. */
	const reload = () => setValue?.('pick', JSON.stringify({ seed: Math.random(), on: utcDay(Date.now()) }));
	async function copy(hex: string) {
		if (await copyText(hex)) (copied = hex), setTimeout(() => (copied = ''), 1200);
	}
</script>

<div class="inspire">
	{#if potd && broken === potd.src}
		<Empty icon="image" text="Today's picture could not be loaded." />
	{:else if potd}
		<div class="pic">
			<img src={picture(potd.src)} alt={potd.title || "Today's picture"} draggable="false" onerror={() => (broken = potd!.src)} />
			<span class="credit">{#if potd.title}<b>{potd.title}</b>{' · '}{/if}{[potd.artist, potd.licence].filter(Boolean).join(' · ')}</span>
		</div>
		<div class="corner">
			<SendTo from="inspire" round label="The picture" parcel={() => (potd ? { kind: 'picture', name: potd.title || 'Inspiration' } : null)} png={async () => (potd ? (await fetch(picture(potd.src))).blob() : null)} more={{ label: 'Its colours', parcel: () => (colours.length ? { kind: 'colours', name: 'Inspiration', colours: [...colours] } : null) }} />
			{#if colours.length}<SendTo from="inspire" round to="palettes" icon="palette" title="Add its colours to palette" label="Its colours" parcel={() => ({ kind: 'colours', name: potd?.title || 'Inspiration', colours: [...colours] })} />{/if}
			<button class="round" aria-label="Another picture" title="Another picture" onclick={reload}><Icon name="reload" /></button>
			<a class="round" href={potd.page} target="_blank" rel="noopener noreferrer" aria-label="Open its page" title="Open its page"><Icon name="external" /></a>
		</div>
		{#if colours.length}
			<div class="colours" role="group" aria-label="Its colours">
				{#each colours as c, i (i)}<button style:background={c} aria-label="Copy {c}" title={copied === c ? 'Copied' : c} onclick={() => copy(c)}>{#if copied === c}<span>Copied</span>{/if}</button>{/each}
			</div>
		{/if}
	{:else}
		<Empty icon="image" text={problem || 'Asking…'} />
	{/if}
</div>

<style>
	.inspire {
		position: relative;
		height: 100%;
		border-radius: inherit;
		overflow: hidden;
	}

	.pic {
		position: absolute;
		inset: 0;
		display: block;
		color: inherit;
	}

	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	/* What it is and who made it, shown while pointed at, on a shade over the picture. */
	.credit {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		padding: 10px 84px 16px 12px;
		pointer-events: none;
		font-size: calc(12px * var(--text-scale, 1));
		line-height: 1.35;
		color: #fff;
		background: linear-gradient(rgb(0 0 0 / 0.65), transparent);
		opacity: 0;
		transition: opacity 0.2s;
	}

	.inspire:hover .credit {
		opacity: 1;
	}

	/* Reload and the link, small and round in the top corner, over the credit. */
	.corner {
		position: absolute;
		top: 8px;
		right: 8px;
		display: flex;
		gap: 6px;
	}

	/* Send to's round button too (SendTo.svelte), so the corner's three look alike. */
	.corner :global(.round) {
		all: unset;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: rgb(0 0 0 / 0.45);
		color: #fff;
		cursor: pointer;
		opacity: 0.75;
	}

	.corner :global(.round:hover),
	.corner :global(.round:focus-visible) {
		opacity: 1;
	}

	.corner :global(.round:focus-visible) {
		outline: 2px solid var(--focus);
	}

	.corner :global(.round svg.i) {
		width: 15px;
		height: 15px;
	}

	.colours {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 16%;
		min-height: 22px;
		display: flex;
	}

	.colours button {
		all: unset;
		flex: 1;
		display: grid;
		place-items: center;
		cursor: copy;
	}

	.colours button:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: -2px;
	}

	.colours span {
		font-size: calc(11px * var(--text-scale, 1));
		font-weight: 700;
		color: #fff;
		mix-blend-mode: difference;
	}

</style>
