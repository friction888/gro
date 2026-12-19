<script lang="ts">
	// News's kinds (owner, 2026-10-14: tick one and be done; How much and Fine-tune for those who want a few big
	// ones), topics and countries in Modules (owner's call, 2026-10-05: "easy to add new topics"). One box
	// adds a topic (or a feed address) with Enter; each topic opens for where it is searched (all news or one
	// kind of site, a dropdown) and words to leave out, as chips. Each shows how many headlines it found this week, live, so a topic that is too narrow or too
	// wide shows at once. Countries are chips too, added from a list. Stored as the module's values: `topics`
	// (JSON), `countries` ("SE,GB,US"), `kinds` (JSON: each ticked kind and its number) and `amount`; nothing is
	// saved until the window's Save.
	import Icon from '#lib/Icon.svelte';
	import { AMOUNTS, CATEGORIES, EDITIONS, edition, isFeed, loadTopics, NEWS_KINDS, PER_KIND, placeName, readCountries, readKinds, readTopics, SPANS, topicColour, viaGro, WORLD, writeKinds, type Kind, type KindId, type Topic } from '#lib/modules/feeds.js';

	let { topics, countries, span, kinds, amount, onset }: { topics: unknown; countries: unknown; span: unknown; kinds: unknown; amount: unknown; onset: (key: 'topics' | 'countries' | 'kinds' | 'amount', value: string) => void } = $props();
	// Each ticked kind has its own How much, number and countries (owner, 2026-10-14). `amount`: How much for all
	// kinds, as stored before; read once into each kind.
	const ticked = $derived(readKinds(kinds, amount));
	const setKinds = (next: Kind[]) => onset('kinds', writeKinds(next));
	const order = (id: KindId) => NEWS_KINDS.findIndex((k) => k.id === id);
	const nameOf = (id: KindId) => NEWS_KINDS[order(id)]!.name;
	let openKind = $state<KindId | ''>('');
	function tick(id: KindId) {
		const on = ticked.some((k) => k.id === id);
		setKinds(on ? ticked.filter((k) => k.id !== id) : [...ticked, { id, n: PER_KIND, how: 'all' as const, from: [] }].sort((a, b) => order(a.id) - order(b.id)));
		openKind = on ? '' : id;
	}
	const change = (id: KindId, part: Partial<Kind>) => setKinds(ticked.map((k) => (k.id === id ? { ...k, ...part } : k)));
	const kindSummary = (k: Kind) =>
		[
			AMOUNTS.find(([v]) => v === k.how)![1] + (k.how === 'all' ? '' : ` · ${k.n}`),
			k.id === 'local'
				? k.city ? `${k.city} (${placeName((k.from.length ? k.from : picked).find((p) => p !== WORLD) ?? 'US')})` : 'No city yet'
				: (k.from.length ? k.from : picked).map(placeName).join(', ') + (k.from.length ? '' : ' (News from)')
		].join(' · ');
	const days = $derived(SPANS[String(span)] ?? 30);
	const spanWord = $derived(({ 7: 'this week', 30: 'this month', 365: 'this year' } as Record<number, string>)[days] ?? '');

	const list = $derived(readTopics(topics));
	const picked = $derived(readCountries(countries));
	let draft = $state('');
	let open = $state(-1);

	const write = (next: Topic[]) => onset('topics', JSON.stringify(next));
	const update = (i: number, change: Partial<Topic>) => write(list.map((t, k) => (k === i ? { ...t, ...change } : t)));

	function add(e: SubmitEvent) {
		e.preventDefault();
		const q = draft.trim();
		if (!q) return;
		const known = list.findIndex((t) => t.q.toLowerCase() === q.toLowerCase());
		open = known < 0 ? list.length : known; // opened, so its other names are right there (before `list` grows)
		if (known < 0) write([...list, { q }]);
		draft = '';
	}
	function remove(i: number) {
		write(list.filter((_, k) => k !== i));
		open = open === i ? -1 : open > i ? open - 1 : open;
	}
	const setCountries = (ids: string[]) => onset('countries', ids.join(','));

	// Live: how many headlines each topic finds in the span. Asked again a moment after a change.
	let found = $state<{ counts: number[]; problem: string } | null>(null);
	$effect(() => {
		const [t, c, d] = [list, picked, days];
		found = null;
		if (!t.length) return;
		let stale = false;
		const wait = setTimeout(async () => {
			const got = await loadTopics(t, c, viaGro, d);
			if (!stale) found = { counts: got.counts, problem: got.problem };
		}, 600);
		return () => ((stale = true), clearTimeout(wait));
	});
	const counted = (i: number) => (!found ? '…' : found.counts[i] ? `${found.counts[i]} ${spanWord}` : isFeed(list[i]!.q) && found.problem ? 'Not read' : `None ${spanWord}`);
	const summary = (t: Topic) =>
		[CATEGORIES[t.in ?? '']?.name, t.not?.length && `not ${t.not.join(', ')}`].filter(Boolean).join(' · ');
</script>

<!-- Words as chips: typed and Enter (or a comma) adds one, ✕ or Backspace in the empty box removes. -->
{#snippet chips(label: string, hint: string, words: string[], set: (w: string[]) => void)}
	<div class="chipfield">
		<span class="caption">{label}<small>{hint}</small></span>
		<div class="chips" role="group" aria-label={label}>
			{#each words as w, k (w)}
				<span class="chip">{w}<button type="button" aria-label="Remove {w}" onclick={() => set(words.filter((_, j) => j !== k))}><Icon name="x" /></button></span>
			{/each}
			<input
				class="chip-input"
				aria-label="Add to {label.toLowerCase()}"
				placeholder={words.length ? 'Add…' : 'Type, then Enter'}
				onkeydown={(e) => {
					const box = e.currentTarget;
					const w = box.value.trim().replace(/,$/, '');
					if ((e.key === 'Enter' || e.key === ',') && w) {
						e.preventDefault();
						if (!words.some((x) => x.toLowerCase() === w.toLowerCase())) set([...words, w]);
						box.value = '';
					} else if (e.key === 'Enter') e.preventDefault();
					else if (e.key === 'Backspace' && !box.value && words.length) set(words.slice(0, -1));
				}}
				onblur={(e) => {
					const w = e.currentTarget.value.trim();
					if (w && !words.some((x) => x.toLowerCase() === w.toLowerCase())) set([...words, w]);
					e.currentTarget.value = '';
				}}
			/>
		</div>
	</div>
{/snippet}

<div class="kinds">
	<span class="caption">News<small>Tick what you want: everything new of it, from the countries under News from. Open one to choose only the biggest, or other countries.</small></span>
	<div class="ticks" role="group" aria-label="Kinds of news">
		{#each NEWS_KINDS as k (k.id)}
			{@const on = ticked.some((t) => t.id === k.id)}
			<button type="button" class="tick" aria-pressed={on} onclick={() => tick(k.id)}>{#if on}<Icon name="check" />{/if}{k.name}</button>
		{/each}
	</div>
	{#if ticked.length}
		<ul aria-label="Your news">
			{#each ticked as k (k.id)}
				{@const good = k.id === 'good'}
				<li class:open={openKind === k.id}>
					<div class="row">
						<button type="button" class="head" aria-expanded={openKind === k.id} onclick={() => (openKind = openKind === k.id ? '' : k.id)}>
							<i class="dot" style:background={topicColour(list.length + ticked.indexOf(k))}></i>
							<span class="name"><b>{nameOf(k.id)}</b><small>{good ? `${AMOUNTS.find(([v]) => v === k.how)![1]}${k.how === 'all' ? '' : ` · ${k.n}`} · World, in English` : kindSummary(k)}</small></span>
							<Icon name="down" />
						</button>
					</div>
					{#if openKind === k.id}
						<div class="more">
							<div class="line"><span class="caption">How much</span>
								<div class="seg" role="group" aria-label="How much {nameOf(k.id)}">
									{#each AMOUNTS as [v, l] (v)}<button type="button" aria-pressed={k.how === v} onclick={() => change(k.id, { how: v })}>{l}</button>{/each}
								</div>
							</div>
							<label class="line" class:off={k.how === 'all'}><span class="caption">How many<small>Of the {k.how === 'day' ? 'day' : 'week'}’s biggest</small></span>
								<input class="input count-box" type="number" min="1" max="20" aria-label="How many {nameOf(k.id)}" value={k.n} disabled={k.how === 'all'} onchange={(e) => change(k.id, { n: Math.min(20, Math.max(1, Math.round(+e.currentTarget.value) || PER_KIND)) })} />
							</label>
							{#if k.id === 'local'}
								<label class="line"><span class="caption">City<small>Your city or town; its news comes in the language of the first country under From (or News from).</small></span>
									<input class="input pick" aria-label="City" placeholder="Göteborg" value={k.city ?? ''} onchange={(e) => change(k.id, { city: e.currentTarget.value.trim() })} />
								</label>
							{/if}
							{#if good}
								<p class="hint">Good news comes from the whole world, in English.</p>
							{:else}
								<div class="chipfield">
									<span class="caption">From<small>{k.from.length ? 'This kind’s own countries.' : `None picked: the countries under News from (${picked.map(placeName).join(', ') || 'none'}).`} World is international news in English.</small></span>
									<div class="chips" role="group" aria-label="{nameOf(k.id)} from">
										{#each k.from as p (p)}
											<span class="chip">{placeName(p)}<button type="button" aria-label="Remove {placeName(p)} from {nameOf(k.id)}" onclick={() => change(k.id, { from: k.from.filter((x) => x !== p) })}><Icon name="x" /></button></span>
										{/each}
										<select class="chip-input" aria-label="Add a country to {nameOf(k.id)}" value="" onchange={(e) => { const p = e.currentTarget.value; if (p) change(k.id, { from: [...k.from, p] }); e.currentTarget.value = ''; }}>
											<option value="">{k.from.length ? 'Add…' : 'Pick…'}</option>
											{#if !k.from.includes(WORLD) && k.id !== 'local'}<option value={WORLD}>World (in English)</option>{/if}
											{#each EDITIONS.filter((e) => !k.from.includes(e.id)) as e (e.id)}<option value={e.id}>{e.name}</option>{/each}
										</select>
									</div>
								</div>
							{/if}
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<div class="topics">
	<span class="caption">Topics<small>A headline must hold the whole phrase, so “Manchester United” never brings news about only Manchester. A feed address (https://…) gives all of a site’s headlines.</small></span>
	<form class="add" onsubmit={add}>
		<input class="input" aria-label="New topic" placeholder="Add a topic or feed address" bind:value={draft} />
		<button class="btn" type="submit" disabled={!draft.trim()}><Icon name="plus" />Add</button>
	</form>

	{#if list.length}
		<ul aria-label="Topics">
			{#each list as t, i (i)}
				{@const feed = isFeed(t.q)}
				<li class:open={open === i}>
					<div class="row">
						<button type="button" class="head" aria-expanded={open === i} onclick={() => (open = open === i ? -1 : i)}>
							<i class="dot" style:background={topicColour(i)}></i>
							<span class="name">
								<b>{t.q}</b>
								{#if feed || summary(t)}<small>{feed ? 'Feed' : ''}{feed && summary(t) ? ' · ' : ''}{summary(t)}</small>{/if}
							</span>
							<span class="count" class:none={found && !found.counts[i]}>{counted(i)}</span>
							<Icon name="down" />
						</button>
						<button type="button" class="btn small icon ghost" aria-label="Delete {t.q}" title="Delete" onclick={() => remove(i)}><Icon name="trash" /></button>
					</div>
					{#if open === i}
						<div class="more">
							<label><span class="caption">{feed ? 'Address' : 'Phrase'}</span>
								<input class="input" value={t.q} onchange={(e) => { const q = e.currentTarget.value.trim(); if (q) update(i, { q }); }} />
							</label>
							{#if !feed}
								<label class="line"><span class="caption">Search in<small>One kind of site only, for a name that is also everyday words (the band The National).</small></span>
									<select class="input pick" aria-label="Search in" value={t.in && CATEGORIES[t.in] ? t.in : ''} onchange={(e) => update(i, { in: e.currentTarget.value || undefined })}>
										<option value="">All news</option>
										{#each Object.entries(CATEGORIES) as [id, c] (id)}<option value={id}>{c.name}</option>{/each}
									</select>
								</label>
							{/if}
							{@render chips('Leave out', 'A headline with any of these is skipped.', t.not ?? [], (not) => update(i, { not }))}
							{#if found && !found.counts[i]}
								<p class="hint">{feed ? found.problem || 'The feed has no headlines.' : `Nothing ${spanWord}: try All news, more countries or a longer time.`}</p>
							{/if}
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{:else}
		<p class="empty"><Icon name="rss" />No topics yet. Add a team, an artist, a place: anything you want headlines about.</p>
	{/if}
</div>

<div class="countries">
	<span class="caption">News from<small>Each country’s news in its own language. Feed addresses are not affected.</small></span>
	<div class="chips" role="group" aria-label="News from">
		{#each picked as id (id)}
			<span class="chip">{edition(id)!.name}<button type="button" aria-label="Remove {edition(id)!.name}" onclick={() => setCountries(picked.filter((x) => x !== id))}><Icon name="x" /></button></span>
		{/each}
		<select class="chip-input" aria-label="Add a country" value="" onchange={(e) => { const id = e.currentTarget.value; if (id) setCountries([...picked, id]); e.currentTarget.value = ''; }}>
			<option value="">{picked.length ? 'Add a country…' : 'Pick a country…'}</option>
			{#each EDITIONS.filter((e) => !picked.includes(e.id)) as e (e.id)}<option value={e.id}>{e.name}</option>{/each}
		</select>
	</div>
</div>

<style>
	.kinds,
	.topics,
	.countries,
	.more,
	.chipfield {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}

	.topics {
		gap: 10px;
	}

	.kinds {
		gap: 10px;
	}

	/* The kinds: chips that are on or off, the on ones in the accent. */
	.ticks {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.tick {
		all: unset;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 6px 12px;
		border-radius: 999px;
		background: var(--well);
		font-size: calc(13px * var(--text-scale, 1));
		cursor: pointer;
	}

	.tick[aria-pressed='true'] {
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 600;
	}

	.tick:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}

	.tick :global(.i) {
		width: 14px;
		height: 14px;
	}

	.off {
		opacity: 0.5;
	}

	.count-box {
		width: 5em;
		text-align: center;
	}



	/* A setting's name on the left, its picker on the right (as in the rest of Modules). */
	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	.line .caption {
		flex: 1 1 200px;
	}

	.add {
		display: flex;
		gap: 8px;
	}

	.add .input {
		flex: 1;
		min-height: 38px;
		font-size: calc(14px * var(--text-scale, 1));
	}

	.add .btn {
		height: 38px;
	}

	.add :global(.i),
	.head :global(.i),
	.empty :global(.i) {
		width: 16px;
		height: 16px;
		flex: none;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	/* Each topic a well; opened, it holds its other names and words to leave out. */
	li {
		border-radius: var(--radius-sm);
		background: var(--well);
	}

	.row {
		display: flex;
		align-items: center;
		gap: 4px;
		padding-right: 6px;
	}

	.head {
		all: unset;
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 9px 4px 9px 12px;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}

	.head:focus-visible {
		outline: 2px solid var(--focus);
	}

	.head :global(.i) {
		color: var(--page-muted);
		transition: transform 150ms ease-out;
	}

	.open .head :global(.i) {
		transform: rotate(180deg);
	}

	.dot {
		flex: none;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		box-shadow: var(--bead);
	}

	.name {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 1px;
	}

	.name b,
	.name small {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.name b {
		font-weight: 700;
		font-size: calc(14px * var(--text-scale, 1));
	}

	.name small,
	.count {
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	.count {
		flex: none;
		font-variant-numeric: tabular-nums;
	}

	.count.none {
		color: var(--danger-text);
	}

	.more {
		gap: 12px;
		padding: 2px 12px 12px;
	}

	.more .input {
		background: var(--section);
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		min-height: 34px;
		padding: 4px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}

	.more .chips {
		background: var(--section);
	}

	.chip {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		height: 26px;
		padding: 0 4px 0 10px;
		border-radius: 999px;
		background: color-mix(in srgb, var(--text) 12%, transparent);
		font-size: calc(13px * var(--text-scale, 1));
	}

	.chip button {
		all: unset;
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		color: var(--page-muted);
		cursor: pointer;
	}

	.chip button:hover {
		color: var(--text);
		background: color-mix(in srgb, var(--text) 12%, transparent);
	}

	.chip button:focus-visible {
		outline: 2px solid var(--focus);
	}

	.chip :global(.i) {
		width: 13px;
		height: 13px;
	}

	.chip-input {
		flex: 1;
		min-width: 120px;
		height: 26px;
		padding: 0 6px;
		border: 0;
		background: none;
		color: var(--text);
		font: inherit;
		font-size: calc(13px * var(--text-scale, 1));
		outline: none;
	}

	select.chip-input {
		flex: 0 1 auto;
		color: var(--page-muted);
		cursor: pointer;
	}

	.pick {
		width: auto;
		min-width: 160px;
		background: var(--section);
	}

	.hint {
		margin: 0;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	.empty {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 0;
		padding: 14px 12px;
		border-radius: var(--radius-sm);
		background: var(--well);
		font-size: calc(13px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	@media (prefers-reduced-motion: reduce) {
		.head :global(.i) {
			transition: none;
		}
	}
</style>
