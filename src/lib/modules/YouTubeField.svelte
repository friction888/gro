<script lang="ts">
	// YouTube's channels in Modules (owner, 2026-10-14): search by name, @handle or link (a big search field on top,
	// focused at once, so typing never lands in Name), pick from what YouTube finds, and the channel joins the list
	// (the bin takes it off). Stored as the module's `channels` (JSON), and remembered on gro's server too: a new
	// YouTube tile starts with the channels from before. Rules in youtube.ts; the search goes through gro.
	import { onMount } from 'svelte';
	import Icon from '#lib/Icon.svelte';
	import { readChannels, type Channel } from '#lib/modules/youtube.js';

	let { channels, onset }: { channels: unknown; onset: (key: 'channels', value: string) => void } = $props();

	const list = $derived(readChannels(channels));
	function save(next: Channel[]) {
		onset('channels', JSON.stringify(next));
		fetch('/api/youtube?channels', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(next) });
	}
	let box = $state<HTMLInputElement>();
	let before = $state(false);
	onMount(async () => {
		box?.focus();
		if (list.length) return;
		const kept: Channel[] = await fetch('/api/youtube?channels').then((r) => (r.ok ? r.json() : []), () => []);
		if (!kept.length || list.length) return;
		onset('channels', JSON.stringify(kept));
		before = true;
	});
	let typed = $state('');
	let found = $state<Channel[] | null>(null);
	let busy = $state(false);
	let problem = $state('');

	async function find() {
		if (!typed.trim() || busy) return;
		[busy, problem, found] = [true, '', null];
		try {
			const res = await fetch(`/api/youtube?find=${encodeURIComponent(typed.trim())}`);
			if (!res.ok) throw new Error();
			found = await res.json();
			if (!found!.length) problem = 'No channel found. Try its @handle or a link to it.';
		} catch {
			problem = 'YouTube could not be reached.';
		}
		busy = false;
	}
	function add(c: Channel) {
		if (!list.some((o) => o.id === c.id)) save([...list, c]);
		[found, typed] = [null, ''];
	}
	const avatar = (c: Channel) => (c.avatar ? `/api/youtube?avatar=${encodeURIComponent(c.avatar)}` : '');
</script>

{#snippet face(c: Channel)}
	<span class="face">{#if c.avatar}<img src={avatar(c)} alt="" loading="lazy" onerror={(e) => e.currentTarget.remove()} />{/if}{c.name.slice(0, 1)}</span>
{/snippet}

<div class="field">
	<span class="caption">Channels<small>Search by name, @handle or a link to the channel.</small></span>
	<div class="find">
		<label class="box"><Icon name="search" /><input bind:this={box} aria-label="Search YouTuber" placeholder="Search YouTuber…" bind:value={typed} onkeydown={(e) => e.key === 'Enter' && (e.preventDefault(), find())} /></label>
		<button class="btn" aria-label="Search YouTube" onclick={find} disabled={!typed.trim() || busy}>{busy ? 'Searching…' : 'Search'}</button>
	</div>
	{#if found?.length}
		<ul aria-label="Found">
			{#each found as c (c.id)}
				{@const has = list.some((o) => o.id === c.id)}
				<li>
					{@render face(c)}
					<span class="who"><b>{c.name}</b>{#if c.handle}<small>{c.handle}</small>{/if}</span>
					<button class="btn small" aria-label="Add {c.name}" disabled={has} onclick={() => add(c)}>{#if has}Added{:else}<Icon name="plus" />Add{/if}</button>
				</li>
			{/each}
		</ul>
	{/if}
	{#if problem}<p class="note">{problem}</p>{/if}
	{#if list.length}
		<span class="caption">Your channels{#if before}<small>The ones you had before.</small>{/if}</span>
		<ul aria-label="Channels">
			{#each list as c (c.id)}
				<li>
					{@render face(c)}
					<span class="who"><b>{c.name}</b>{#if c.handle}<small>{c.handle}</small>{/if}</span>
					<button class="btn small ghost icon" aria-label="Delete {c.name}" title="Delete" onclick={() => save(list.filter((o) => o.id !== c.id))}><Icon name="trash" /></button>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.field,
	ul {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 8px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}

	.face {
		position: relative;
		flex: none;
		width: 28px;
		height: 28px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		overflow: hidden;
		background: var(--section);
		font-weight: 700;
		font-size: 13px;
	}

	.face img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.who {
		flex: 1;
		min-width: 0;
		display: grid;
	}

	.who b,
	.who small {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.who small {
		color: var(--page-muted, var(--muted));
	}

	.find {
		display: flex;
		gap: 8px;
	}

	/* The search: bigger than the other fields, its icon inside, ringed in the accent while typing. */
	.box {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 44px;
		padding: 0 14px;
		border-radius: 999px;
		background: var(--well);
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 45%, transparent);
		cursor: text;
	}

	.box:focus-within {
		box-shadow: 0 0 0 2px var(--accent);
	}

	.box :global(.i) {
		width: 18px;
		height: 18px;
		color: var(--accent);
	}

	.box input {
		flex: 1;
		min-width: 0;
		border: 0;
		outline: none;
		background: none;
		color: var(--text);
		font: inherit;
		font-size: calc(15px * var(--text-scale, 1));
	}

	.find .btn {
		border-radius: 999px;
		padding-inline: 18px;
	}

	.note {
		margin: 0;
		font-size: 12px;
		color: var(--page-muted, var(--muted));
	}
</style>
