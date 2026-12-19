<script lang="ts">
	// Movies, drawn directly (owner's calls, 2026-10-14; rules in movies.ts): a search on top (movies and series);
	// under it 30 random new movies and series to watch in the country set in Edit, new on every load (or
	// with the shuffle button), as small cards (poster, title, year, length or seasons, IMDb and Rotten Tomatoes) in
	// card columns (cards.ts), like News's. Nothing is kept. A card or a search hit opens it in a gro window grown
	// out of it (owner, 2026-10-15; in the tile before, with Back): scores linking to IMDb and Rotten Tomatoes, Metacritic, genres, director or creator, plot, the cast
	// as small pictures, and where to watch it (TMDB's lists, from JustWatch).
	// Lists (owner, 2026-10-24): chips under the search, Mix (what shows on every load: the lists picked in Edit, else
	// all), Favorites (starred on a card or in the window, kept with the tile), and filters that combine to narrow:
	// Movies / Series, New, Popular, Acclaimed, Classics, Indie, Kids, and the genres; any of those picked within a
	// row, all rows at once (`queries` in movies.ts).
	import { cardColumns } from '#lib/modules/cards.js';
	import Icon from '#lib/Icon.svelte';
	import ToBoard from '#lib/modules/ToBoard.svelte';
	import Empty from '#lib/modules/Empty.svelte';
	import Modal from '#lib/Modal.svelte';
	import { toBody } from '#lib/portal.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { CARDS, COUNTRIES, dollars, facts, GENRES, imdbUrl, length, LISTS, mixLists, pageOf, picture, readFavorites, rtUrl, toggleFavorite, TYPES, type Card, type Hit, type Kind, type Movie } from '#lib/modules/movies.js';

	let { config, size, tile, setValue }: ModuleProps<{ country?: string; textSize?: number; mixFrom?: string; favorites?: string }> = $props();
	// Mix (nothing picked), Favorites, or the filters picked; Movies / Series narrow all three.
	let view = $state<'mix' | 'favorites' | 'filter'>('mix');
	let types = $state<Kind[]>([]);
	let picked = $state<string[]>([]);
	const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
	function pick(id: string) {
		picked = toggle(picked, id);
		view = picked.length ? 'filter' : 'mix';
	}
	const faves = $derived(readFavorites(config.favorites));
	const isFave = (c: Card) => faves.some((f) => f.id === c.id && f.type === c.type);
	function star(c: Card, e?: MouseEvent) {
		e?.stopPropagation();
		setValue?.('favorites', JSON.stringify(toggleFavorite(faves, c)));
	}
	const country = $derived(config.country || 'SE');
	const countryName = $derived(COUNTRIES.find(([c]) => c === country)?.[1] ?? country);

	let typed = $state('');
	let hits = $state<Hit[] | null>(null);
	let busy = $state(false);
	let problem = $state('');
	let open = $state<Movie | null>(null);
	let loading = $state<Card | Hit | null>(null);
	let modal = $state<Modal>();
	let from: HTMLElement | undefined;
	let cards = $state<Card[] | null>(null);
	let picking = $state(false);
	/** No more new ones left to show. */
	let all = $state(false);

	/** A new random handful of list `which` (Mix: several lists); with `more`, added below the ones shown (Load more),
	 *  none of them again. Favorites need no asking: they are the tile's own. */
	async function shuffle(where: string, more = false) {
		if (view === 'favorites') return;
		picking = true;
		problem = '';
		const shown = more ? (cards ?? []) : [];
		const ofLists = (ids: string[]) => picked.filter((p) => ids.includes(p)).join(',');
		const what = view === 'mix' ? `mix=${mixLists(config.mixFrom).join(',')}` : `filter&lists=${ofLists(LISTS.map(([id]) => id))}&genres=${ofLists(GENRES.map(([id]) => id))}`;
		try {
			const not = shown.map((c) => `${c.type}:${c.id}`).join(',');
			const res = await fetch(`/api/movies?${what}&types=${types.join(',')}&country=${where}&n=${CARDS}${not ? `&not=${not}` : ''}`);
			if (!res.ok) throw new Error(await reason(res));
			const got: Card[] = await res.json();
			[cards, all] = [[...shown, ...got], got.length < CARDS];
		} catch (e) {
			[cards, problem] = [shown, (e as Error).message];
		}
		picking = false;
	}
	$effect(() => void shuffle(country));
	const shownCards = $derived(view === 'favorites' ? faves.filter((f) => !types.length || types.includes(f.type)) : cards);

	const reason = async (res: Response) => (await res.json().catch(() => null))?.message ?? 'The movie could not be read.';
	async function search() {
		const q = typed.trim();
		if (!q || busy) return;
		[busy, problem] = [true, ''];
		try {
			const res = await fetch(`/api/movies?q=${encodeURIComponent(q)}`);
			if (!res.ok) throw new Error(await reason(res));
			hits = await res.json();
			if (!hits!.length) problem = `No movie called “${q}”.`;
		} catch (e) {
			[hits, problem] = [null, (e as Error).message];
		}
		busy = false;
	}
	/** A card or a match, in a gro window grown out of it (owner, 2026-10-15; in the tile before), as News and YouTube. */
	async function show(m: Card | Hit, e: MouseEvent) {
		from = e.currentTarget as HTMLElement;
		[hits, typed, problem, loading, open] = [null, '', '', m, null];
		modal?.open();
		try {
			const res = await fetch(`/api/movies?id=${m.id}&type=${m.type}&country=${country}`);
			if (!res.ok) throw new Error(await reason(res));
			const movie: Movie = await res.json();
			if (loading?.id !== m.id) return; // another one was picked meanwhile
			open = movie;
		} catch (e) {
			problem = (e as Error).message;
			modal?.close();
		}
		loading = null;
	}
	/** The Details card's lines, only those known. */
	function about(m: Movie): [string, string][] {
		const date = m.released ? new Date(m.released).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
		const many = (word: string, list: string[]): [string, string] => [list.length > 1 ? `${word}s` : word, list.join(', ')];
		const rows: [string, string][] = [
			[m.type === 'tv' ? 'First aired' : 'Released', date],
			['Status', m.status],
			many('Network', m.networks ?? []),
			['Episodes', m.episodes ? String(m.episodes) : ''],
			['Written by', m.writer],
			many('Language', m.languages ?? []),
			[(m.countries ?? []).length > 1 ? 'Countries' : 'Country', (m.countries ?? []).join(', ')],
			['Budget', dollars(m.budget)],
			['Box office', m.boxOffice || dollars(m.revenue)],
			['Metacritic', m.metascore],
			['Awards', m.awards]
		];
		return rows.filter(([, v]) => v);
	}
	/** A picture that does not come: the shade behind it shows instead of a broken picture. */
	const gone = (e: Event) => (e.currentTarget as HTMLElement).remove();
</script>

{#snippet scores(m: Card, big = false)}
	<span class="scores" class:big>
		{#if m.imdbRating}<a class="score" href={imdbUrl(m.imdb)} target="_blank" rel="noreferrer" title="IMDb" aria-label="IMDb {m.imdbRating} out of 10"><b class="mark">IMDb</b>{m.imdbRating}{#if big}<small>/10</small>{/if}</a>{/if}
		{#if m.rt}<a class="score" href={rtUrl(m.title)} target="_blank" rel="noreferrer" title="Rotten Tomatoes (critics)" aria-label="Rotten Tomatoes {m.rt}"><b class="mark">RT</b>{m.rt}</a>{/if}
	</span>
{/snippet}

<div class="room" style:--size="{config.textSize ?? 13}px" style:--cols={cardColumns(size.w)}>
	<div class="find">
		<label class="box">
			<Icon name="search" />
			<input aria-label="Search movies" placeholder="Search movies and series…" bind:value={typed} onkeydown={(e) => (e.key === 'Enter' ? search() : e.key === 'Escape' && (hits = null))} />
			{#if busy}<span class="busy">Searching…</span>{/if}
		</label>
		<button class="shuffle" aria-label="New picks" title="New picks" disabled={picking || view === 'favorites'} onclick={() => shuffle(country)}><Icon name="shuffle" /></button>
		{#if hits?.length}
			<ul class="hits panel" aria-label="Found">
				{#each hits as h (h.id)}
					<li>
						<button onclick={(e) => show(h, e)}>
							<span class="thumb">{#if h.poster}<img onerror={gone} src={picture(h.poster, 'w92')} alt="" loading="lazy" />{/if}</span>
							<span class="what"><b>{h.title}</b><small>{[h.year, h.type === 'tv' ? 'Series' : ''].filter(Boolean).join(' · ')}</small></span>
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
	<div class="lists" role="group" aria-label="Lists" style:--chip-fill={tile?.text} style:--chip-on={tile?.on}>
		<div class="row">
			<button class="chip" aria-pressed={view === 'mix'} onclick={() => ((picked = []), (view = 'mix'))}>Mix</button>
			<button class="chip" aria-pressed={view === 'favorites'} onclick={() => (view = 'favorites')}>Favorites</button>
			{#each TYPES as [id, label] (id)}<button class="chip" aria-pressed={types.includes(id)} onclick={() => (types = toggle(types, id))}>{label}</button>{/each}
		</div>
		<div class="row">{#each LISTS as [id, label] (id)}<button class="chip" aria-pressed={picked.includes(id)} onclick={() => pick(id)}>{label}</button>{/each}</div>
		<div class="row">{#each GENRES as [id, label] (id)}<button class="chip" aria-pressed={picked.includes(id)} onclick={() => pick(id)}>{label}</button>{/each}</div>
	</div>
	{#if problem && shownCards?.length}<p class="problem" role="alert">{problem}</p>{/if}

	<div class="scroll">
		{#if shownCards?.length}
			<ol class="cards" aria-label="Movies and series">
				{#each shownCards as c (c.type + c.id)}
					<li class="card" class:loading={loading?.id === c.id}>
						<button class="open" aria-label="Open {c.title}" onclick={(e) => show(c, e)}>
							<span class="poster">{#if c.poster}<img onerror={gone} src={picture(c.poster, 'w154')} alt="" loading="lazy" />{/if}</span>
							<span class="what">
								<span class="title">{c.title}</span>
								<small>{facts(c)}</small>
							</span>
						</button>
						{@render scores(c)}
						<span class="tools"><button class="star" class:on={isFave(c)} aria-pressed={isFave(c)} aria-label="{isFave(c) ? 'Take out of favorites' : 'Add to favorites'}: {c.title}" title={isFave(c) ? 'A favorite: click to take it out' : 'Add to favorites'} onclick={(e) => star(c, e)}><Icon name="star" /></button><ToBoard round url={pageOf(c)} title={c.title} picture={picture(c.poster, 'w342')} about={[c.type === 'tv' ? 'Series' : 'Movie', c.year].filter(Boolean).join(' · ')} /></span>
					</li>
				{/each}
			</ol>
			{#if !all && view !== 'favorites'}<button class="more" disabled={picking} onclick={() => shuffle(country, true)}>{picking ? 'Loading…' : 'Load more'}</button>{/if}
		{:else if loading}
			<p class="note">Looking up {loading.title}…</p>
		{:else if view === 'favorites'}
			<Empty icon="star" text="Star a movie or series to keep it here." />
		{:else if problem}
			<Empty icon="film" text={problem} />
		{:else if !cards || picking}
			<Empty icon="film" text="Finding movies and series…" />
		{:else}
			<Empty icon="film" text="Nothing here to watch in {countryName} right now. Search one above." />
		{/if}
	</div>
</div>


<div use:toBody>
	<Modal bind:this={modal} title="Movies" tile={() => from?.getBoundingClientRect()} onclosed={() => ([open, loading] = [null, null])}>
		{#snippet actions()}
			{#if open}<button class="btn small ghost fave" class:on={isFave(open)} aria-pressed={isFave(open)} onclick={() => open && star(open)}><Icon name="star" />{isFave(open) ? 'A favorite' : 'Add to favorites'}</button>{/if}
			{#if open}<ToBoard url={pageOf(open)} title={open.title} picture={picture(open.poster, 'w342')} about={[open.type === 'tv' ? 'Series' : 'Movie', open.year].filter(Boolean).join(' · ')} />{/if}
		{/snippet}
		<!-- The window itself does not scroll (Modal): the movie does. -->
		<div class="reading">
		{#if open}
			{@const m = open}
			{@const details = about(m)}
			<article class="movie card" aria-label={m.title}>
				<div class="top">
					<section class="sheet main" aria-label="About">
						<span class="poster">{#if m.poster}<img onerror={gone} src={picture(m.poster, 'w342')} alt="Poster for {m.title}" />{/if}</span>
						<div class="facts">
							<h2>{m.title}</h2>
							{#if m.tagline}<p class="tagline">{m.tagline}</p>{/if}
							<p class="line">{[facts(m), m.type === 'tv' && m.runtime ? `${length(m.runtime)} episodes` : '', m.rated].filter(Boolean).join(' · ')}</p>
							{#if m.genres.length}<p class="line">{m.genres.join(', ')}</p>{/if}
							{#if m.director}<p class="line muted">{m.type === 'tv' ? 'Created by' : 'Directed by'} {m.director}</p>{/if}
							{@render scores(m, true)}
							<p class="links">
								{#if m.trailer}<a href={m.trailer} target="_blank" rel="noreferrer"><Icon name="play" />Trailer</a>{/if}
								{#if m.imdb}<a href={imdbUrl(m.imdb)} target="_blank" rel="noreferrer"><Icon name="external" />IMDb</a>{/if}
								<a href={rtUrl(m.title)} target="_blank" rel="noreferrer"><Icon name="external" />Rotten Tomatoes</a>
							</p>
						</div>
					</section>
					<section class="sheet where" aria-labelledby="where-{m.id}">
						<h3 class="cap" id="where-{m.id}">Where to watch in {countryName}</h3>
						{#if m.watch.offers.length}
							<ul class="offers" aria-label="Where to watch">
								{#each m.watch.offers as o (o.name)}
									<li>
										<span class="logo">{#if o.logo}<img onerror={gone} src={picture(o.logo, 'w92')} alt="" loading="lazy" />{/if}</span>
										<span class="what"><b>{o.name}</b><small>{o.kinds.join(' · ')}</small></span>
										<a class="watch" href={m.watch.link} target="_blank" rel="noreferrer" aria-label="Watch on {o.name}"><Icon name="play" />Watch</a>
									</li>
								{/each}
							</ul>
							<p class="credit">From JustWatch, through TMDB.</p>
						{:else}
							<p class="none">Not to stream, rent or buy in {countryName} right now.</p>
						{/if}
					</section>
				</div>
				{#if m.plot}<p class="plot">{m.plot}</p>{/if}
				{#if details.length}
					<section class="sheet" aria-labelledby="details-{m.id}">
						<h3 class="cap" id="details-{m.id}">Details</h3>
						<dl class="details">
							{#each details as [k, v] (k)}<div><dt>{k}</dt><dd>{v}</dd></div>{/each}
						</dl>
					</section>
				{/if}
				{#if m.cast.length}
					<section aria-labelledby="cast-{m.id}">
						<h3 class="cap" id="cast-{m.id}">Cast</h3>
						<ul class="cast" aria-label="Cast">
							{#each m.cast as p (p.name + p.role)}
								<li><span class="face">{#if p.photo}<img onerror={gone} src={picture(p.photo)} alt="" loading="lazy" />{/if}{p.name.slice(0, 1)}</span><b>{p.name}</b>{#if p.role}<small>{p.role}</small>{/if}</li>
							{/each}
						</ul>
					</section>
				{/if}
			</article>
		{:else if loading}
			<p class="note">Looking up {loading.title}…</p>
		{/if}
		</div>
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

	.find .box {
		flex: 1;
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

	/* Load more: under the cards, as wide as a card row. */
	.more {
		all: unset;
		box-sizing: border-box;
		display: block;
		width: 100%;
		margin-top: 0.8em;
		padding: 0.6em;
		border-radius: 999px;
		text-align: center;
		font-weight: 600;
		background: color-mix(in srgb, currentColor 9%, transparent);
		cursor: pointer;
	}

	.more:hover,
	.more:focus-visible {
		background: color-mix(in srgb, currentColor 16%, transparent);
	}

	.more:disabled {
		opacity: 0.6;
		cursor: default;
	}

	.shuffle:disabled {
		opacity: 0.5;
		cursor: default;
	}

	/* The search, on top: a pill a step off the tile, its icon in the accent. */
	.box {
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
	.busy {
		color: var(--muted);
	}

	.busy {
		font-size: 0.85em;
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
		width: 2.2em;
		aspect-ratio: 2 / 3;
		border-radius: 3px;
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

	.what small,
	.line,
	.none,
	.credit {
		color: var(--muted);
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
		color: var(--muted);
	}

	.scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: thin;
	}

	/* The cards: one column per 3 cells of the tile, at least 10em each, like News's (cards.ts). */
	.cards {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(max(min(10em, 100%), calc((100% - (var(--cols) - 1) * 0.6em) / var(--cols) - 0.5px)), 1fr));
		gap: 0.6em;
	}

	/* Save to board, top right of a card, while pointed at. */
	.tools {
		position: absolute;
		top: 0.4em;
		right: 0.4em;
		display: flex;
		gap: 0.3em;
		opacity: 0;
		transition: opacity 120ms ease-out;
	}

	/* A favorite's star stays, filled in the tile's Accent, even when the card is not pointed at. */
	.star {
		all: unset;
		display: grid;
		place-items: center;
		width: 1.9em;
		height: 1.9em;
		border-radius: 50%;
		color: var(--text);
		background: color-mix(in srgb, var(--base) 75%, transparent);
		cursor: pointer;
	}

	.star :global(.i) {
		width: 1.05em;
		height: 1.05em;
	}

	.star:hover,
	.star:focus-visible {
		background: var(--base);
		outline: 2px solid var(--tile-accent, currentColor);
	}

	.star.on {
		color: var(--tile-accent, currentColor);
	}

	.star.on :global(.i),
	.fave.on :global(.i) {
		fill: currentColor;
	}

	.tools:has(.star.on) {
		opacity: 1;
	}

	/* The lists: chips under the search, wrapping onto as many rows as the tile needs (owner, 2026-10-24). */
	.lists {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin: 0.5em 0 0.6em;
	}

	.lists .row {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	.chip {
		all: unset;
		padding: 0.15em 0.65em;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 10%, transparent);
		color: var(--muted);
		font-size: 0.9em;
		cursor: pointer;
	}

	.chip:hover {
		background: color-mix(in srgb, currentColor 18%, transparent);
	}

	/* The chosen one filled with the tile's text colour (DESIGN, quick buttons), its word in the tile's colour. */
	.chip[aria-pressed='true'] {
		background: var(--chip-fill, var(--text));
		color: var(--chip-on, var(--base));
		font-weight: 700;
	}

	.chip:focus-visible {
		outline: 2px solid var(--tile-accent, currentColor);
	}

	.card:hover .tools,
	.card:focus-within .tools {
		opacity: 1;
	}

	@media (hover: none) {
		.tools {
			opacity: 1;
		}
	}

	.card {
		position: relative;
		display: grid;
		grid-template-columns: auto 1fr;
		grid-template-rows: 1fr auto;
		column-gap: 0.75em;
		row-gap: 0.4em;
		padding: 0.6em;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
		transition: background 120ms ease-out;
	}

	.card:hover {
		background: color-mix(in srgb, currentColor 12%, transparent);
	}

	.card.loading {
		opacity: 0.6;
	}

	.card .open {
		all: unset;
		grid-row: 1 / -1;
		grid-column: 1 / -1;
		display: grid;
		/* The card's own rows too, so a two-line title pushes the scores down instead of running under them. */
		grid-template-columns: subgrid;
		grid-template-rows: subgrid;
		align-items: start;
		cursor: pointer;
	}

	.card .open .poster {
		grid-row: 1 / -1;
	}

	.card .open:focus-visible {
		outline: 2px solid var(--tile-accent, currentColor);
		outline-offset: 2px;
		border-radius: var(--radius-sm, 6px);
	}

	.card .poster {
		width: 3.6em;
		aspect-ratio: 2 / 3;
		border-radius: 4px;
		overflow: hidden;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.card .what {
		grid-row: 1;
		gap: 0.2em;
	}

	.card .title {
		font-weight: 600;
		line-height: 1.3;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.card .scores {
		grid-row: 2;
		grid-column: 2;
		position: relative;
	}

	.scores {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5em;
	}

	.score {
		display: inline-flex;
		align-items: baseline;
		gap: 0.35em;
		color: inherit;
		text-decoration: none;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	.score:hover .mark {
		text-decoration: underline;
	}

	.mark {
		padding: 0.05em 0.35em;
		border-radius: 3px;
		font-size: 0.75em;
		letter-spacing: 0.04em;
		color: var(--tile-accent, currentColor);
		background: color-mix(in srgb, var(--tile-accent, currentColor) 16%, transparent);
	}

	.scores.big {
		gap: 1em;
		font-size: 1.25em;
	}

	.scores small {
		font-weight: 400;
		color: var(--muted);
	}

	/* The window's inside (owner, 2026-10-15): the tile's text size, scrolling on its own (the window does not). */
	.reading {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0 1rem 1rem;
		font-size: calc(var(--size) * var(--text-scale, 1));
		container-type: inline-size;
	}

	/* The window (owner, 2026-10-15): News's reading size, centred; the facts and where to watch as two shaded cards
	   side by side (one above the other in a narrow window), then the plot, Details and the cast. */
	.reading {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0 1rem;
		font-size: calc(15px * var(--text-scale, 1));
		container-type: inline-size;
	}

	/* A card, as the dashboard's tiles look (the window shows the dashboard's own background). */
	.movie {
		max-width: 64em;
		margin: 0 auto 1rem;
		padding: 1.5em 1.5em 2.5em;
		display: flex;
		flex-direction: column;
		gap: 1.5em;
	}

	.top {
		display: grid;
		grid-template-columns: minmax(0, 1.7fr) minmax(17em, 1fr);
		gap: 1em;
		align-items: start;
	}

	.sheet {
		padding: 1.1em;
		border-radius: var(--radius);
		background: var(--well);
	}

	.main {
		display: flex;
		gap: 1.25em;
	}

	.main .poster {
		flex: none;
		width: clamp(7em, 24cqw, 12em);
		aspect-ratio: 2 / 3;
		border-radius: var(--radius-sm, 6px);
		overflow: hidden;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.facts {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.5em;
	}

	h2 {
		margin: 0;
		font-size: 1.9em;
		line-height: 1.15;
		letter-spacing: -0.01em;
		text-wrap: balance;
	}

	.tagline {
		margin: 0 0 0.2em;
		font-style: italic;
		color: var(--muted);
	}

	.line,
	.plot,
	.none,
	.credit {
		margin: 0;
	}

	.muted {
		color: var(--muted);
	}

	.links {
		margin: 0.3em 0 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.4em 1.1em;
		font-size: 0.9em;
	}

	.links a {
		display: inline-flex;
		align-items: center;
		gap: 0.35em;
		min-height: 24px;
		color: var(--tile-accent, currentColor);
		text-decoration: none;
	}

	.links a:hover,
	.links a:focus-visible {
		text-decoration: underline;
		text-underline-offset: 0.15em;
	}

	.links :global(.i) {
		width: 1em;
		height: 1em;
	}

	.where {
		display: flex;
		flex-direction: column;
		gap: 0.75em;
	}

	.where .cap,
	.sheet > .cap,
	section > .cap {
		margin: 0 0 0.75em;
	}

	.where .cap {
		margin: 0;
	}

	.where .offers {
		grid-template-columns: minmax(0, 1fr);
	}

	/* A service's whole name, on two lines if it must. */
	.where .what b {
		white-space: normal;
	}

	.plot {
		max-width: 42em;
		font-size: 1.05em;
		line-height: 1.65;
	}

	/* Details: label over value, as many columns as fit. */
	.details {
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(13em, 100%), 1fr));
		gap: 0.9em 1.5em;
	}

	.details div {
		min-width: 0;
	}

	.details dt {
		font-size: 0.8em;
		color: var(--muted);
	}

	.details dd {
		margin: 0.1em 0 0;
		line-height: 1.4;
	}

	/* A narrow window: where to watch under the facts, the poster over them. */
	@container (max-width: 44em) {
		.top {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	@container (max-width: 26em) {
		.main {
			flex-direction: column;
		}
	}

	.cap {
		margin: 0.4em 0 0;
		font-size: 0.72em;
		font-weight: 500;
		text-transform: uppercase;
		letter-spacing: 0.09em;
		color: var(--tile-accent, currentColor);
	}

	/* The cast: small round pictures, as many to a row as fit, more rows on a narrow tile (owner: no sideways
	   scrolling). */
	.cast {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(5.2em, 1fr));
		gap: 0.8em 0.5em;
	}

	.cast li {
		min-width: 0;
		display: grid;
		align-content: start;
		justify-items: center;
		text-align: center;
		gap: 0.15em;
	}

	.cast b,
	.cast small {
		width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.85em;
	}

	/* A name may take two lines, a role one. */
	.cast b {
		white-space: normal;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		line-height: 1.25;
	}

	.cast small {
		color: var(--muted);
	}

	.face {
		position: relative;
		width: 3.6em;
		height: 3.6em;
		display: grid;
		place-items: center;
		border-radius: 50%;
		overflow: hidden;
		background: color-mix(in srgb, currentColor 12%, transparent);
		font-weight: 700;
	}

	.face img {
		position: absolute;
		inset: 0;
	}

	/* Where to watch: a row per service, like Google's; two or more columns when they fit (owner). */
	.offers {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(15em, 100%), 1fr));
		gap: 0.4em;
	}

	.offers li {
		display: flex;
		align-items: center;
		gap: 0.75em;
		padding: 0.45em 0.6em;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
	}

	.logo {
		flex: none;
		width: 2.2em;
		height: 2.2em;
		border-radius: 0.5em;
		overflow: hidden;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.offers .what {
		flex: 1;
	}

	.watch {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 0.35em;
		padding: 0.3em 0.9em;
		border-radius: 999px;
		color: var(--tile-accent, currentColor);
		box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--tile-accent, currentColor) 70%, transparent);
		text-decoration: none;
		font-weight: 600;
	}

	.watch :global(.i) {
		width: 0.9em;
		height: 0.9em;
		fill: currentColor;
	}

	.watch:hover,
	.watch:focus-visible {
		background: color-mix(in srgb, var(--tile-accent, currentColor) 14%, transparent);
	}

	.credit {
		font-size: 0.8em;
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
