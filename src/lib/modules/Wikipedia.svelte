<script lang="ts">
	// Wikipedia, drawn directly (owner's calls, 2026-10-14; rules in wiki.ts): a search on top (Enter shows the
	// matches); under it a few random articles as cards (picture, title, what it is, the start), new on every load or
	// with the shuffle button. A card or a match opens in a gro window grown out of it (owner, 2026-10-15; in the tile before), as News and
	// YouTube do, and looks like News's (ReadingArticle): picture, title, the whole article (its opening from the
	// card at once), and a link to it on Wikipedia. Pictures through gro (/api/picture).
	import { cardColumns } from '#lib/modules/cards.js';
	import ToBoard from '#lib/modules/ToBoard.svelte';
	import Icon from '#lib/Icon.svelte';
	import Modal from '#lib/Modal.svelte';
	import ReadingArticle from '#lib/modules/ReadingArticle.svelte';
	import { toBody } from '#lib/portal.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { blocks, CARDS, goodOnes, pageUrl, paragraphs, randomUrl, readPages, searchUrl, type Block, type Page } from '#lib/modules/wiki.js';

	let { config, size }: ModuleProps<{ lang?: string; textSize?: number }> = $props();
	const lang = $derived(config.lang || 'en');

	let typed = $state('');
	let hits = $state<Page[] | null>(null);
	let busy = $state(false);
	let problem = $state('');
	let cards = $state<Page[] | null>(null);
	let open = $state<Page | null>(null);
	/** The whole article, once it has come. */
	let whole = $state<Block[] | null>(null);
	let loading = $state('');
	let modal = $state<Modal>();
	let from: HTMLElement | undefined;

	/** Wikipedia's answer, through gro's server (which refuses what modules may not reach). */
	async function ask(url: string, ttl = 600_000) {
		const res = await fetch(`/api/data?url=${encodeURIComponent(url)}&ttl=${ttl}`);
		if (!res.ok) throw new Error('Wikipedia could not be reached.');
		return readPages(await res.json());
	}
	async function shuffle(language: string) {
		try {
			cards = goodOnes(await ask(randomUrl(language, Date.now()), 60_000), CARDS);
		} catch (e) {
			[cards, problem] = [[], (e as Error).message];
		}
	}
	$effect(() => void shuffle(lang));

	async function search() {
		const q = typed.trim();
		if (!q || busy) return;
		[busy, problem] = [true, ''];
		try {
			hits = await ask(searchUrl(lang, q));
			if (!hits.length) problem = `Nothing on Wikipedia called “${q}”.`;
		} catch (e) {
			[hits, problem] = [null, (e as Error).message];
		}
		busy = false;
	}
	async function show(p: Page, e: MouseEvent) {
		from = e.currentTarget as HTMLElement;
		[hits, typed, problem, loading, open, whole] = [null, '', '', p.title, p, null];
		modal?.open();
		try {
			const [full] = await ask(pageUrl(lang, p.title), 3600_000);
			if (loading !== p.title) return; // another one was picked meanwhile
			if (full) [open, whole] = [{ ...full, extract: p.extract || full.extract }, blocks(full.extract)];
		} catch {
			// The opening from the card stays, with the link to the whole article.
		}
		loading = '';
	}
	const picture = (src: string) => (src ? `/api/picture?url=${encodeURIComponent(src)}` : '');
	/** A picture that does not come: the shade behind it shows instead of a broken picture. */
	const gone = (e: Event) => (e.currentTarget as HTMLElement).remove();
</script>

<div class="room" style:--size="{config.textSize ?? 13}px" style:--cols={cardColumns(size.w)}>
	<div class="find">
		<label class="box">
			<Icon name="search" />
			<input aria-label="Search Wikipedia" placeholder="Search Wikipedia…" bind:value={typed} onkeydown={(e) => (e.key === 'Enter' ? search() : e.key === 'Escape' && (hits = null))} />
			{#if busy}<span class="busy">Searching…</span>{/if}
		</label>
		<button class="shuffle" aria-label="Other random articles" title="Other random articles" onclick={() => shuffle(lang)}><Icon name="shuffle" /></button>
		{#if hits?.length}
			<ul class="hits panel" aria-label="Found">
				{#each hits as h (h.title)}
					<li>
						<button onclick={(e) => show(h, e)}>
							<span class="thumb">{#if h.thumb}<img onerror={gone} src={picture(h.thumb)} alt="" loading="lazy" />{/if}</span>
							<span class="what"><b>{h.title}</b>{#if h.description}<small>{h.description}</small>{/if}</span>
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
	{#if problem}<p class="problem" role="alert">{problem}</p>{/if}

	<div class="scroll">
		{#if cards?.length}
			<ol class="cards" aria-label="Articles">
				{#each cards as c (c.title)}
					<li class="art" class:loading={loading === c.title}>
						<button class="open" aria-label="Open {c.title}" onclick={(e) => show(c, e)}>
							<span class="pic">{#if c.thumb}<img onerror={gone} src={picture(c.thumb)} alt="" loading="lazy" />{/if}</span>
							<span class="title">{c.title}</span>
							{#if c.description}<small class="desc">{c.description}</small>{/if}
							<span class="start">{c.extract}</span>
						</button>
						<span class="tools"><ToBoard round url={c.url} title={c.title} picture={picture(c.thumb)} about="Wikipedia" /></span>
					</li>
				{/each}
			</ol>
		{:else if loading}
			<p class="note">Looking up {loading}…</p>
		{:else if !cards}
			<p class="note"><Icon name="book" />Finding something to read…</p>
		{/if}
	</div>
</div>


<div use:toBody>
	<Modal bind:this={modal} title="Wikipedia" tile={() => from?.getBoundingClientRect()} onclosed={() => ([open, whole, loading] = [null, null, ''])}>
		{#snippet actions()}
			{#if open}<ToBoard url={open.url} title={open.title} picture={picture(open.thumb)} about="Wikipedia" />{/if}
			{#if open}<a class="btn small ghost" href={open.url} target="_blank" rel="noreferrer"><Icon name="external" />Open on Wikipedia</a>{/if}
		{/snippet}
		{#if open}
			{@const p = open}
			<!-- The opening from the card at once, the whole article as soon as it comes (wiki.ts, blocks). -->
			<ReadingArticle label={p.title} title={p.title} by={p.description} image={picture(p.thumb)}>
				{#if whole}
					{#each whole as b, i (i)}
						{#if b.kind === 'p'}<p>{b.text}</p>
						{:else if b.level === 2}<h3>{b.text}</h3>
						{:else}<h4>{b.text}</h4>{/if}
					{/each}
				{:else}
					{#each paragraphs(p.extract) as para, i (i)}<p>{para}</p>{/each}
					{#if loading}<p class="short">Getting the whole article…</p>{/if}
				{/if}
				<p class="short out">From Wikipedia, under CC BY-SA. <a href={p.url} target="_blank" rel="noreferrer">The article on Wikipedia</a>, with its references.</p>
			</ReadingArticle>
		{/if}
	</Modal>
</div>

<style>
	.room {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 0.6em;
		font-size: calc(var(--size) * var(--text-scale, 1));
		container-type: inline-size;
	}

	.find {
		position: relative;
		flex: none;
		display: flex;
		gap: 0.4em;
	}

	/* The search, on top: a pill a step off the tile, its icon in the accent (as Movies'). */
	.box {
		flex: 1;
		display: flex;
		align-items: center;
		gap: 0.6em;
		min-height: 2.6em;
		padding: 0 1em;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 9%, transparent);
		cursor: text;
	}

	.box:focus-within {
		box-shadow: 0 0 0 2px var(--tile-accent, currentColor);
	}

	.box :global(.i) {
		color: var(--tile-accent, currentColor);
	}

	.box input {
		flex: 1;
		min-width: 0;
		border: 0;
		outline: none;
		background: none;
		color: inherit;
		font: inherit;
		font-size: 1.05em;
	}

	.box input::placeholder,
	.busy,
	.desc,
	.problem,
	.what small {
		color: var(--muted);
	}

	.busy {
		font-size: 0.85em;
	}

	.shuffle {
		all: unset;
		flex: none;
		display: grid;
		place-items: center;
		width: 2.6em;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 9%, transparent);
		cursor: pointer;
	}

	.shuffle:hover,
	.shuffle:focus-visible {
		background: color-mix(in srgb, currentColor 16%, transparent);
	}

	.hits {
		position: absolute;
		z-index: 5;
		left: 0;
		right: 0;
		top: calc(100% + 0.4em);
		margin: 0;
		padding: 0.4em;
		list-style: none;
		max-height: 22em;
		overflow-y: auto;
	}

	.hits button {
		all: unset;
		box-sizing: border-box;
		width: 100%;
		display: flex;
		align-items: center;
		gap: 0.7em;
		padding: 0.35em 0.5em;
		border-radius: var(--radius-sm, 6px);
		cursor: pointer;
	}

	.hits button:hover,
	.hits button:focus-visible {
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.hits .thumb {
		flex: none;
		width: 2.4em;
		height: 2.4em;
		border-radius: 4px;
		overflow: hidden;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.what {
		min-width: 0;
		display: grid;
	}

	.what b,
	.what small {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.problem {
		margin: 0;
		font-size: 0.9em;
	}

	.scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: thin;
	}

	/* The cards: as many columns as fit at 13em each (as Movies'). */
	.cards {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(max(min(10em, 100%), calc((100% - (var(--cols) - 1) * 0.6em) / var(--cols) - 0.5px)), 1fr)); /* cards.ts */
		gap: 0.6em;
	}

	/* A card ("art": `.card` is the windows' sections). */
	.art {
		position: relative;
		border-radius: var(--radius-sm, 6px);
		overflow: hidden;
		background: color-mix(in srgb, currentColor 7%, transparent);
		transition: background 120ms ease-out;
	}

	.art:hover {
		background: color-mix(in srgb, currentColor 12%, transparent);
	}

	/* Save to board, top right of a card, while pointed at. */
	.tools {
		position: absolute;
		top: 0.4em;
		right: 0.4em;
		opacity: 0;
		transition: opacity 120ms ease-out;
	}

	.art:hover .tools,
	.art:focus-within .tools {
		opacity: 1;
	}

	@media (hover: none) {
		.tools {
			opacity: 1;
		}
	}

	.art.loading {
		opacity: 0.6;
	}

	.open {
		all: unset;
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 0.3em;
		padding-bottom: 0.7em;
		cursor: pointer;
	}

	.open:focus-visible {
		outline: 2px solid var(--tile-accent, currentColor);
		outline-offset: -2px;
	}

	/* Every card's picture the same wide shape, cropped (a portrait would stretch the card). */
	.pic {
		position: relative;
		display: block;
		width: 100%;
		aspect-ratio: 16 / 9;
		overflow: hidden;
		margin-bottom: 0.3em;
		background: color-mix(in srgb, currentColor 9%, transparent);
	}

	.pic img {
		position: absolute;
		inset: 0;
	}

	.open .title,
	.open .desc,
	.open .start {
		padding: 0 0.75em;
	}

	.open .title {
		font-weight: 700;
		line-height: 1.3;
	}

	.open .desc {
		font-size: 0.85em;
	}

	.start {
		line-height: 1.4;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.note {
		height: 100%;
		margin: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.5em;
		text-align: center;
		color: var(--muted);
	}

	.note :global(.i) {
		width: 22px;
		height: 22px;
	}

	@media (prefers-reduced-motion: reduce) {
		.art {
			transition: none;
		}
	}
</style>
