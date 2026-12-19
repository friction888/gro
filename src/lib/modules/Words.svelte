<script lang="ts">
	// Words, drawn directly (owner, 2026-10-27; sources and reading in words.ts): one search for a word or a sentence,
	// then the parts switched on in Edit: Translate, Dictionary, Synonyms, Rhymes, Word facts, Encyclopedia. As tabs
	// (only the open one is asked for) or all at once, as set in Edit. A synonym or rhyme looks itself up on a click.
	// The last search is kept with the module.
	import { tick, untrack } from 'svelte';
	import Icon from '#lib/Icon.svelte';
	import Empty from '#lib/modules/Empty.svelte';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { viaGro } from '#lib/modules/feeds.js';
	import {
		PARTS, datamuseUrl, definitionUrl, factsSource, langName, readDatamuse, readDefinitions, readFacts, readSection, readSummary, readTranslation, readWikitext,
		renderUrl, sectionsUrl, summaryUrl, translateUrl, wikitextSynonyms, wikitextUrl, type Facts, type Part, type Sense, type Summary
	} from '#lib/modules/words.js';

	type WordsConfig = { lang?: string; to?: string; layout?: string; word?: string } & Partial<Record<Part, boolean>>;
	let { config, setValue }: ModuleProps<WordsConfig> = $props();

	const from = $derived(config.lang || 'en');
	const to = $derived(config.to || 'sv');
	const parts = $derived(PARTS.filter(([p]) => config[p] !== false));
	const all = $derived(config.layout === 'all');
	let tab = $state<Part>('translate');
	const open = $derived(parts.some(([p]) => p === tab) ? tab : (parts[0]?.[0] ?? 'translate'));

	// The last search, kept with the module: read once when the tile starts.
	let typed = $state(untrack(() => config.word ?? ''));
	let word = $state(untrack(() => config.word ?? ''));
	function search(e: SubmitEvent) {
		e.preventDefault();
		look(typed);
	}
	function look(w: string) {
		typed = w = w.trim();
		word = w;
		if (w !== config.word) setValue?.('word', w);
	}

	// Each part's answer for the word, asked once (gro's server keeps answers a while too).
	type Answer = { busy: true } | { problem: string } | { translate: string } | { senses: Sense[] } | { words: string[]; note?: string } | { facts: Facts } | { summary: Summary };
	let answers = $state<Record<string, Answer>>({});
	const json = async (url: string) => JSON.parse(await viaGro(url));
	async function wikitext(w: string) {
		const section = readSection(await json(sectionsUrl(w)), from);
		return section ? readWikitext(await json(wikitextUrl(w, section))) : null;
	}
	const ASK: Record<Part, (w: string) => Promise<Answer>> = {
		translate: async (w) => {
			const r = readTranslation(await json(translateUrl(w, from, to)));
			return 'text' in r ? { translate: r.text } : r;
		},
		dictionary: async (w) => {
			const senses = readDefinitions(await json(definitionUrl(w)).catch(() => null), from);
			return senses.length ? { senses } : { problem: `No ${langName(from)} entry for “${w}” in Wiktionary.` };
		},
		synonyms: async (w) => {
			if (from === 'en') return { words: readDatamuse(await json(datamuseUrl('syn', w))) };
			const wt = await wikitext(w);
			return { words: wt ? wikitextSynonyms(wt) : [], note: `From Wiktionary, where ${langName(from)} synonyms are fewer.` };
		},
		rhymes: async (w) => (from === 'en' ? { words: readDatamuse(await json(datamuseUrl('rhy', w))) } : { problem: 'Rhymes are for English words only (Datamuse).' }),
		facts: async (w) => {
			const wt = await wikitext(w);
			if (!wt) return { problem: `No ${langName(from)} entry for “${w}” in Wiktionary.` };
			return { facts: readFacts(await json(renderUrl(w, factsSource(wt)))) };
		},
		encyclopedia: async (w) => {
			const s = readSummary(await json(summaryUrl(from, w)).catch(() => null));
			return s ? { summary: s } : { problem: `Nothing on “${w}” in the ${langName(from)} Wikipedia.` };
		}
	};
	const keyOf = (p: Part) => `${p}|${from}|${to}|${word}`;
	$effect(() => {
		if (!word) return;
		for (const p of all ? parts.map(([p]) => p) : [open]) {
			const key = keyOf(p);
			if (answers[key]) continue;
			answers[key] = { busy: true };
			ASK[p](word)
				.then((a) => (answers[key] = a))
				.catch((e) => (answers[key] = { problem: e instanceof Error && e.message ? e.message : 'gro could not reach it.' }));
		}
	});
	const answer = (p: Part) => answers[keyOf(p)];
	// Two values one after the other: a module's setValue writes from the board as it is drawn, so the second waits a beat.
	async function swap() {
		const [a, b] = [from, to];
		setValue?.('lang', b);
		await tick();
		setValue?.('to', a);
	}
</script>

<div class="words">
	<form class="find" onsubmit={search}>
		<label class="box"><Icon name="search" /><input type="search" aria-label="Word" placeholder="A word, or a sentence to translate" bind:value={typed} /></label>
		{#if config.translate !== false}
			<button type="button" class="langs" title="Swap the languages" aria-label="{langName(from)} to {langName(to)}: swap" onclick={swap}>{from.toUpperCase()} → {to.toUpperCase()}</button>
		{/if}
	</form>
	{#if !parts.length}
		<Empty icon="book" text="Switch on a part in Edit." />
	{:else}
		{#if !all && parts.length > 1}
			<div class="tabs" role="tablist" aria-label="Parts">
				{#each parts as [p, label] (p)}<button role="tab" aria-selected={open === p} onclick={() => (tab = p)}>{label}</button>{/each}
			</div>
		{/if}
		<div class="out">
			{#if !word}
				<Empty icon="book" text="Look a word up." />
			{:else}
				{#each all ? parts : parts.filter(([p]) => p === open) as [p, label] (p)}
					{@const a = answer(p)}
					<section class="part" aria-label={label}>
						{#if all || parts.length === 1}<h4 class="cap">{label}</h4>{/if}
						{#if !a || 'busy' in a}
							<p class="quiet">Looking…</p>
						{:else if 'problem' in a}
							<p class="quiet">{a.problem}</p>
						{:else if 'translate' in a}
							<p class="translation" lang={to}>{a.translate}</p>
						{:else if 'senses' in a}
							{#each a.senses as s, i (i)}
								<p class="pos">{s.pos}</p>
								<ol>
									{#each s.defs as d, j (j)}<li>{d.text}{#if d.example}<small lang={from}>{d.example}</small>{/if}</li>{/each}
								</ol>
							{/each}
						{:else if 'words' in a}
							{#if a.words.length}
								<ul class="chips" aria-label={label}>{#each a.words as w (w)}<li><button title="Look up {w}" onclick={() => look(w)}>{w}</button></li>{/each}</ul>
							{:else}
								<p class="quiet">None found.</p>
							{/if}
							{#if a.note}<p class="quiet small">{a.note}</p>{/if}
						{:else if 'facts' in a}
							{#if a.facts.ipa.length}<p><span class="what">Said</span> {a.facts.ipa.join(', ')}</p>{/if}
							{#if a.facts.forms.length}<p><span class="what">Forms</span> {a.facts.forms.join(' · ')}</p>{/if}
							{#if a.facts.origin}<p><span class="what">From</span> {a.facts.origin}</p>{/if}
							{#if !a.facts.ipa.length && !a.facts.forms.length && !a.facts.origin}<p class="quiet">Wiktionary has no facts for it yet.</p>{/if}
						{:else if 'summary' in a}
							<p><b>{a.summary.title}</b> {a.summary.extract}</p>
							{#if a.summary.url}<a class="more" href={a.summary.url} target="_blank" rel="noreferrer">On Wikipedia <Icon name="external" /></a>{/if}
						{/if}
					</section>
				{/each}
			{/if}
		</div>
	{/if}
</div>

<style>
	.words {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 0.6em;
		font-size: calc(13px * var(--text-scale, 1));
		min-height: 0;
	}

	.find {
		display: flex;
		gap: 6px;
	}

	.box {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 0.5em;
		padding: 0 0.8em;
		min-height: 2.4em;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.box input {
		flex: 1;
		min-width: 0;
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		outline: none;
	}

	.box :global(.i) {
		flex: none;
		width: 1.1em;
		height: 1.1em;
		color: var(--muted);
	}

	.langs {
		all: unset;
		flex: none;
		padding: 0 0.8em;
		border-radius: 999px;
		font-size: 0.85em;
		font-weight: 700;
		letter-spacing: 0.04em;
		background: color-mix(in srgb, currentColor 10%, transparent);
		cursor: pointer;
	}

	.langs:hover,
	.langs:focus-visible {
		background: color-mix(in srgb, currentColor 16%, transparent);
	}

	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	.tabs button {
		all: unset;
		padding: 0.25em 0.75em;
		border-radius: 999px;
		font-size: 0.85em;
		color: var(--muted);
		cursor: pointer;
	}

	.tabs button[aria-selected='true'] {
		color: inherit;
		font-weight: 700;
		background: color-mix(in srgb, currentColor 12%, transparent);
	}

	.tabs button:focus-visible,
	.chips button:focus-visible {
		outline: 2px solid var(--tile-accent, currentColor);
	}

	.out {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: thin;
		display: flex;
		flex-direction: column;
		gap: 1em;
	}

	.part p {
		margin: 0 0 0.4em;
		line-height: 1.45;
	}

	.cap {
		margin: 0 0 0.4em;
		font-size: 0.85em;
		font-weight: 500;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--muted);
	}

	.translation {
		font-size: 1.35em;
		font-weight: 700;
	}

	.pos {
		font-style: italic;
		color: var(--muted);
	}

	ol {
		margin: 0 0 0.6em;
		padding-left: 2.2em; /* room for "10." */
		display: grid;
		gap: 0.3em;
		line-height: 1.4;
	}

	ol small {
		display: block;
		color: var(--muted);
		font-style: italic;
	}

	.chips {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	.chips button {
		all: unset;
		padding: 0.2em 0.65em;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 9%, transparent);
		cursor: pointer;
	}

	.chips button:hover {
		background: color-mix(in srgb, currentColor 16%, transparent);
	}

	.what {
		font-size: 0.8em;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--muted);
		margin-right: 0.4em;
	}

	.quiet {
		color: var(--muted);
	}

	.small {
		font-size: 0.85em;
	}

	.more {
		display: inline-flex;
		align-items: center;
		gap: 0.3em;
		color: inherit;
		font-size: 0.9em;
	}

	.more :global(.i) {
		width: 0.95em;
		height: 0.95em;
	}
</style>
