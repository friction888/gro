<script lang="ts">
	// News (was RSS Feed, renamed 2026-10-14), drawn directly (owner's calls, 2026-10-05; rules in feeds.ts): the
	// kinds of news ticked in Edit (News, Good news, Sports…; each everything new, or today's or the week's biggest
	// from gro's server, from its own countries or the world) mixed by time with headlines on the owner's topics and feeds,
	// newest first, each a **card** (owner): its publisher's icon, source and short time ("2h") on top, the
	// headline, and its topic at the bottom. Cards sit at least two in a row, more as the tile widens. Show as
	// **Timeline** (grouped Today / Yesterday / This week / Earlier), **Sections** (a section per topic with its
	// newest four) or **Front page** (the newest as a wide card with a big headline). Scrolls inside the tile.
	import Empty from '#lib/modules/Empty.svelte';
	import { cardColumns } from '#lib/modules/cards.js';
	import Icon from '#lib/Icon.svelte';
	import Modal from '#lib/Modal.svelte';
	import ToBoard from '#lib/modules/ToBoard.svelte';
	import ReadingArticle from '#lib/modules/ReadingArticle.svelte';
	import { toBody } from '#lib/portal.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import SourceIcon from '#lib/modules/SourceIcon.svelte';
	import { dayGroup, kindName, loadKinds, loadTopics, mix, placesOf, readCountries, readKinds, readTopics, REFRESH, short, SPANS, topicColour, topicName, viaGro, type Item } from '#lib/modules/feeds.js';

	type FeedConfig = { topics?: string; countries?: string; kinds?: string; amount?: string; style?: string; span?: string; labels?: boolean; details?: boolean; textSize?: number; openIn?: string; locale?: string };
	let { config, tile, size }: ModuleProps<FeedConfig> = $props();

	const sv = $derived(config.locale === 'sv-SE');
	const topics = $derived(readTopics(config.topics));
	const kinds = $derived(readKinds(config.kinds, config.amount));
	/** Every label on the tile: the topics, then the kinds (items are numbered in this order). */
	const names = $derived([...topics.map(topicName), ...kinds.map((k) => kindName(k.id, config.locale === 'sv-SE'))]);
	const countries = $derived(readCountries(config.countries));
	const days = $derived(SPANS[config.span ?? 'month'] ?? 30);
	// Looks before the remake: List became Timeline, One at a time became Front page.
	const look = $derived(({ list: 'timeline', one: 'front' } as Record<string, string>)[config.style ?? ''] ?? config.style ?? 'timeline');
	const labels = $derived(config.labels !== false && names.length > 1);
	const details = $derived(config.details !== false);
	// Open in (Edit): a gro window with the article read (the default since 2026-10-14), a new tab, or this tab.
	const reading = $derived(!config.openIn || config.openIn === 'reader');
	const target = $derived(config.openIn === 'same' ? '_self' : '_blank');

	// The reader: the article's text and pictures from gro's server (src/lib/server/reader.ts), in a gro window that
	// grows out of the card.
	type Article = { url: string; title: string; site: string; byline: string; published: string; image: string; html: string; words: number };
	let modal = $state<Modal>();
	let reader = $state<{ item: Item; article: Article | null; problem: string } | null>(null);
	let from: HTMLElement | undefined;
	async function read(it: Item, e: MouseEvent) {
		if (!reading || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return; // a new tab when asked for
		e.preventDefault();
		from = e.currentTarget as HTMLElement;
		reader = { item: it, article: null, problem: '' };
		modal?.open();
		const res = await fetch(`/api/reader?url=${encodeURIComponent(it.link)}`).catch(() => null);
		if (reader?.item !== it) return; // another was opened meanwhile
		if (res?.ok) reader = { ...reader, article: await res.json() };
		else reader = { ...reader, problem: (await res?.json().catch(() => null))?.message ?? 'The article could not be read.' };
	}
	const when = (iso: string) => {
		const t = Date.parse(iso);
		return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString(config.locale ?? 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
	};
	let items = $state<Item[] | null>(null);
	let problem = $state('');
	let now = $state(Date.now());

	/** The ticked kinds, each numbered after the topics: everything new read here (like the topics), the biggest from
	 * gro's server (it keeps the list). */
	async function kindItems(first: number, c: string[]): Promise<Item[]> {
		const all = kinds.map((k, j) => ({ ...k, places: placesOf(k, c), first: first + j }));
		const now = all.filter((k) => k.how === 'all');
		const big = all.filter((k) => k.how !== 'all');
		const [fresh, top] = await Promise.all([
			now.length ? loadKinds(now, viaGro, now.map((k) => k.first)).then((l) => l.flat()) : [],
			big.length
				? fetch(`/api/news?kinds=${encodeURIComponent(JSON.stringify(big.map((k) => ({ id: k.id, n: k.n, span: k.how, places: k.places, first: k.first }))))}`)
						.then((r) => (r.ok ? r.json() : []))
						.catch(() => [])
				: []
		]);
		return [...fresh, ...top];
	}
	$effect(() => {
		const [t, c, d] = [topics, countries, days];
		void kinds;
		[items, problem] = [null, ''];
		if (!t.length && !kinds.length) return;
		const load = async () => {
			const [got, more] = await Promise.all([t.length ? loadTopics(t, c, viaGro, d) : { items: [], problem: '' }, kindItems(t.length, c)]);
			[items, problem, now] = [mix([got.items, more]), more.length ? '' : got.problem, Date.now()];
		};
		load();
		const timer = setInterval(load, REFRESH);
		const clock = setInterval(() => (now = Date.now()), 60_000);
		return () => (clearInterval(timer), clearInterval(clock));
	});

	// Pictures (owner, 2026-10-19): the feed's own, else the article's, found slowly by gro's server (cardpics.ts) for
	// the newest 60 cards; asked again each minute while some are still being looked for.
	let pics = $state<Record<string, string>>({});
	$effect(() => {
		const links = (items ?? []).filter((it) => !it.image).slice(0, 60).map((it) => it.link);
		if (!links.length) return;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const ask = async () => {
			const res = await fetch('/api/reader', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ links }) }).catch(() => null);
			const answer = res?.ok ? await res.json().catch(() => null) : null;
			if (!answer?.pictures) return;
			pics = { ...pics, ...answer.pictures };
			if (answer.waiting) timer = setTimeout(ask, 60_000);
		};
		ask();
		return () => clearTimeout(timer);
	});
	const pictureOf = (it: Item) => {
		const src = it.image || pics[it.link];
		return src ? `/api/reader?img=${encodeURIComponent(src)}` : '';
	};

	const GROUPS = { today: ['Today', 'Idag'], yesterday: ['Yesterday', 'Igår'], week: ['This week', 'Denna vecka'], earlier: ['Earlier', 'Tidigare'] };
	const groups = $derived.by(() => {
		const out: { key: keyof typeof GROUPS; items: Item[] }[] = [];
		for (const it of items ?? []) {
			const key = dayGroup(it.time, now);
			if (out.at(-1)?.key === key) out.at(-1)!.items.push(it);
			else out.push({ key, items: [it] });
		}
		return out;
	});
</script>

<!-- One headline as a card: icon, source and time on top; the headline; its topic at the bottom. -->
{#snippet card(it: Item, topicToo: boolean, wide = false)}
	{@const pic = pictureOf(it)}
	<li class:wide class="item">
		<a class="card" href={it.link} {target} rel="noreferrer" title={it.title} onclick={(e) => read(it, e)}>
			<span class="top">
				<SourceIcon site={it.site} name={it.source} {tile} />
				{#if details && it.source}<span class="source">{it.source}</span>{/if}
				{#if details && it.time}<time datetime={new Date(it.time).toISOString()}>{short(it.time, now, config.locale)}</time>{/if}
			</span>
			<span class="body">
				{#if pic}<img class="pic" src={pic} alt="" loading="lazy" onerror={(e) => ((e.currentTarget as HTMLElement).hidden = true)} />{/if}
				<span class="text">
					<span class="title">{it.title}</span>
					{#if topicToo && labels}<span class="topic"><i style:background={topicColour(it.topic)}></i>{names[it.topic]}</span>{/if}
				</span>
			</span>
		</a>
		<span class="tools">
			<ToBoard round url={it.link} title={it.title} picture={pictureOf(it)} about={it.source} />
			{#if target !== '_blank' || reading}<a class="out" href={it.link} target="_blank" rel="noreferrer" aria-label="Open {it.title} on the site" title="Open on the site"><Icon name="external" /></a>{/if}
		</span>
	</li>
{/snippet}

<div class="room" style:--size="{config.textSize ?? 13}px" style:--cols={cardColumns(size.w)}>
	{#if !topics.length && !kinds.length}
		<Empty icon="rss" text={sv ? 'Välj nyheter eller lägg till ett ämne i Edit.' : 'Pick some news or add a topic in Edit.'} />
	{:else if items && !items.length}
		<p class="note">{problem || (sv ? 'Inga rubriker än.' : 'No headlines yet.')}</p>
	{:else if items}
		<div class="scroll">
			{#if look === 'sections'}
				{#each names as name, i (i)}
					{@const mine = items.filter((it) => it.topic === i)}
					<section>
						<h4 class="cap"><i style:background={topicColour(i)}></i><span class="name">{name}</span><span class="n">{mine.length}</span></h4>
						{#if mine.length}
							<ol class="cards">{#each mine.slice(0, 4) as it (it.link)}{@render card(it, false)}{/each}</ol>
						{:else}
							<p class="none">{sv ? 'Inget nytt.' : 'Nothing new.'}</p>
						{/if}
					</section>
				{/each}
			{:else if look === 'front'}
				<ol class="cards front">{#each items as it, k (it.link)}{@render card(it, true, k === 0)}{/each}</ol>
			{:else}
				{#each groups as g (g.key)}
					<section>
						<h4 class="cap day">{GROUPS[g.key][sv ? 1 : 0]}</h4>
						<ol class="cards">{#each g.items as it (it.link)}{@render card(it, true)}{/each}</ol>
					</section>
				{/each}
			{/if}
		</div>
	{/if}
</div>

<div use:toBody>
	<Modal bind:this={modal} title={reader?.article?.site || reader?.item.source || 'News'} tile={() => from?.getBoundingClientRect()} onclosed={() => (reader = null)}>
		{#snippet actions()}
			{#if reader}<ToBoard url={reader.article?.url ?? reader.item.link} title={reader.article?.title || reader.item.title} picture={reader.article?.image ? `/api/reader?img=${encodeURIComponent(reader.article.image)}` : pictureOf(reader.item)} about={reader.article?.site || reader.item.source} />{/if}
			{#if reader}<a class="btn small ghost" href={reader.article?.url ?? reader.item.link} target="_blank" rel="noreferrer" onclick={() => modal?.close()}><Icon name="external" />Open on the site</a>{/if}
		{/snippet}
		{#if reader}
			{@const a = reader.article}
			<ReadingArticle label={a?.title ?? reader.item.title} title={a?.title || reader.item.title} by={[...new Set([a?.site || reader.item.source, a?.byline, a && when(a.published)].filter(Boolean))].join(' · ')} image={a?.image && !a.html.includes('<img') ? a.image : ''}>
				{#if a}
					<!-- Made safe on gro's server: plain article tags only, links out, pictures through gro (reader.ts). -->
					{@html a.html}
					{#if a.words < 250}<p class="short">This may be only the start: the site may keep the rest for subscribers. <a href={a.url} target="_blank" rel="noreferrer">Read it on the site</a>.</p>{/if}
				{:else if reader.problem}
					<p class="short">{reader.problem}</p>
					<a class="btn primary" href={reader.item.link} target="_blank" rel="noreferrer" onclick={() => modal?.close()}><Icon name="external" />Open it on the site</a>
				{:else}
					<p class="short">Getting the article…</p>
				{/if}
			</ReadingArticle>
		{/if}
	</Modal>
</div>

<style>
	.room {
		height: 100%;
		container-type: size;
		font-size: calc(var(--size) * var(--text-scale, 1));
	}

	/* Scrolls inside the tile with the scrollbar always showing (owner); it shows there is more below, so the
	   last line no longer fades (the fade cut into the scrollbar too). */
	.scroll {
		height: 100%;
		box-sizing: border-box;
		overflow-y: auto;
		scrollbar-width: thin;
	}

	section + section {
		margin-top: 1.2em;
	}

	/* One column per 3 cells of the tile, cards at least 10em (cards.ts). */
	.cards {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(max(min(10em, 100%), calc((100% - (var(--cols) - 1) * 0.6em) / var(--cols) - 0.5px)), 1fr));
		gap: 0.6em;
	}

	.wide {
		grid-column: 1 / -1;
	}

	.item {
		position: relative;
	}

	/* Open on the site: on the card's corner, shown on hover or keyboard focus (as YouTube's). */
	/* Save to board and Open on the site, top right of a card, while pointed at. */
	.tools {
		position: absolute;
		top: 0.4em;
		right: 0.4em;
		display: flex;
		gap: 0.3em;
		opacity: 0;
		transition: opacity 120ms ease-out;
	}

	.item:hover .tools,
	.item:focus-within .tools {
		opacity: 1;
	}

	@media (hover: none) {
		.tools {
			opacity: 1;
		}
	}

	.out {
		display: grid;
		place-items: center;
		width: 1.9em;
		height: 1.9em;
		border-radius: 50%;
		color: inherit;
		background: color-mix(in srgb, var(--base) 80%, transparent);
	}

	.out :global(.i) {
		width: 1.05em;
		height: 1.05em;
	}


	.out:hover,
	.out:focus-visible {
		background: var(--base);
		outline: 2px solid var(--tile-accent, currentColor);
	}

	@media (hover: none) {
		.out {
			opacity: 1;
		}
	}

	/* The reader: one readable column in the window, the page's text colour and font; it scrolls. */
	/* A card: content shading a step off the tile (like a Note's name band), never the tile's own colour. */
	.card {
		height: 100%;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 0.55em;
		padding: 0.75em 0.8em;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
		color: inherit;
		text-decoration: none;
		transition: background 120ms ease-out;
	}

	.card:hover {
		background: color-mix(in srgb, currentColor 12%, transparent);
	}

	.card:focus-visible {
		outline: 2px solid var(--tile-accent, currentColor);
		outline-offset: 2px;
	}

	.top {
		display: flex;
		align-items: center;
		gap: 0.5em;
		min-width: 0;
		font-size: 0.8em;
		color: var(--muted);
	}

	.top :global(.src) {
		font-size: 1.15em;
	}

	.source {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.top time {
		margin-left: auto;
		flex: none;
		font-variant-numeric: tabular-nums;
	}

	.title {
		font-weight: 500;
		line-height: 1.35;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}

	/* The picture on the left, the headline and its topic beside it (owner, 2026-10-19): the picture as tall as both. */
	.body {
		flex: 1;
		display: flex;
		align-items: stretch;
		gap: 0.75em;
		min-height: 0;
	}

	.text {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.55em;
	}

	.pic {
		flex: none;
		width: 5.8em;
		height: 5.8em;
		object-fit: cover;
		border-radius: var(--radius-sm, 6px);
	}

	.wide .pic {
		width: 9em;
		height: 9em;
	}

	/* A narrow card keeps its room for the headline. */
	.item {
		container-type: inline-size;
	}

	@container (max-width: 16em) {
		.pic {
			display: none;
		}
	}

	.wide .title {
		font-size: clamp(1.25em, 6cqw, 2.1em);
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.15;
	}

	.wide .card {
		padding: 1em 1em 0.9em;
	}

	/* The topic at the card's bottom edge, whatever the headline's length. */
	.topic {
		margin-top: auto;
		display: flex;
		align-items: center;
		gap: 0.4em;
		min-width: 0;
		font-size: 0.75em;
		color: var(--muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	/* Group and section names: small capitals, faded. */
	.cap {
		display: flex;
		align-items: center;
		gap: 0.5em;
		margin: 0 0 0.6em;
		font-size: max(10px, 0.72em); /* never under 10 px (UI review #8) */
		font-weight: 500;
		text-transform: uppercase;
		letter-spacing: 0.09em;
		color: var(--muted);
	}

	/* Timeline's day names in the tile's Accent (owner). */
	.cap.day {
		color: var(--tile-accent, currentColor);
	}

	.cap .name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.cap .n {
		margin-left: auto;
		font-variant-numeric: tabular-nums;
		letter-spacing: 0;
	}

	.cap i,
	.topic i {
		flex: none;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
	}

	.none {
		margin: 0;
		font-size: 0.85em;
		color: var(--muted);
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
		.card {
			transition: none;
		}
	}
</style>
