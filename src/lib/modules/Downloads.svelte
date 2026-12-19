<script lang="ts">
	// Downloads, drawn directly (owner, 2026-10-27; rules in downloads.ts): what qBittorrent, Transmission or SABnzbd
	// is downloading, each with how far, its speed and time left, and a button to pause or resume it; on top the
	// total speeds and Pause all / Resume all. Unfinished only, or All (seeding and done too), as set in Edit.
	// Read on gro's server (/api/downloads) every 5 seconds while the tab is shown.
	import Icon from '#lib/Icon.svelte';
	import { poll } from '#lib/modules/poll.js';
	import Empty from '#lib/modules/Empty.svelte';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { isPaused, left, unfinished, type Download, type DownloadsInfo } from '#lib/modules/downloads.js';
	import { rate } from '#lib/modules/units.js';

	type DlConfig = { connection?: string; show?: string; count?: number };
	let { config }: ModuleProps<DlConfig> = $props();
	let info = $state<DownloadsInfo | null>(null);
	let problem = $state('');
	let busy = $state('');

	const id = $derived(config.connection ?? '');
	async function load() {
		if (!id) return;
		const res = await fetch(`/api/downloads?c=${encodeURIComponent(id)}`).catch(() => null);
		if (res?.ok) [info, problem] = [await res.json(), ''];
		else problem = (await res?.json().catch(() => null))?.message ?? 'gro could not be reached.';
	}
	$effect(() => {
		void id;
		[info, problem] = [null, id ? '' : 'Pick a qBittorrent, Transmission or SABnzbd connection in Edit.'];
		return poll(load, 5_000);
	});

	/** Pause or resume one (its id) or all ('' ). */
	async function act(action: 'pause' | 'resume', which = '') {
		busy = which || 'all';
		const res = await fetch('/api/downloads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ c: id, action, id: which || undefined }) }).catch(() => null);
		if (!res?.ok) problem = (await res?.json().catch(() => null))?.message ?? 'gro could not be reached.';
		await load();
		busy = '';
	}

	const list = $derived(info ? (config.show === 'all' ? info.items : info.items.filter(unfinished)).slice(0, Number(config.count) || 10) : []);
	const WORDS: Record<Download['state'], string> = { downloading: '', stalled: 'Stalled', queued: 'Queued', paused: 'Paused', checking: 'Checking', seeding: 'Seeding', done: 'Done', error: 'Error' };
	function line(d: Download) {
		const parts = [`${Math.floor(d.progress * 100)}%`];
		if (d.state === 'downloading') parts.push(rate(d.down), d.eta != null ? `${left(d.eta)} left` : '');
		else if (d.state === 'seeding' && d.up) parts.push(WORDS.seeding, `↑ ${rate(d.up)}`);
		else parts.push(WORDS[d.state]);
		return parts.filter(Boolean).join(' · ');
	}
	const anyOpen = $derived(!!info?.items.some(unfinished));
</script>

<div class="dl">
	{#if !info}
		<Empty icon="download" text={problem || 'Asking…'} />
	{:else}
		<div class="top">
			<span class="speeds" aria-label="Total speed"><span>↓ {rate(info.down)}</span>{#if info.up}<span>↑ {rate(info.up)}</span>{/if}</span>
			{#if anyOpen}
				{#if info.paused}
					<button class="btn small ghost" disabled={!!busy} onclick={() => act('resume')}><Icon name="play" />Resume all</button>
				{:else}
					<button class="btn small ghost" disabled={!!busy} onclick={() => act('pause')}><Icon name="pause" />Pause all</button>
				{/if}
			{/if}
		</div>
		{#if problem}<p class="quiet" role="alert">{problem}</p>{/if}
		{#if list.length}
			<ul class="items" aria-label="Downloads">
				{#each list as d (d.id)}
					<li class:error={d.state === 'error'}>
						<span class="what">
							<b title={d.name}>{d.name}</b>
							<small>{line(d)}</small>
							<span class="bar" aria-label="{Math.floor(d.progress * 100)}% done"><i style:width="{d.progress * 100}%"></i></span>
						</span>
						{#if unfinished(d) && d.state !== 'error'}
							<button class="act" aria-label="{isPaused(d) ? 'Resume' : 'Pause'} {d.name}" title={isPaused(d) ? 'Resume' : 'Pause'} disabled={!!busy} onclick={() => act(isPaused(d) ? 'resume' : 'pause', d.id)}><Icon name={isPaused(d) ? 'play' : 'pause'} /></button>
						{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<p class="quiet">{config.show === 'all' ? 'Nothing in ' : 'Nothing downloading in '}{info.app}.</p>
		{/if}
	{/if}
</div>

<style>
	.dl {
		height: 100%;
		overflow-y: auto;
		scrollbar-width: thin;
		display: flex;
		flex-direction: column;
		gap: 0.6em;
		font-size: calc(13px * var(--text-scale, 1));
	}

	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5em;
		min-height: 2em;
	}

	.speeds {
		display: flex;
		gap: 0.9em;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	.items {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 6px;
	}

	li {
		display: flex;
		align-items: center;
		gap: 0.5em;
		padding: 6px 8px;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
	}

	.what {
		min-width: 0;
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.what b,
	.what small {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	small {
		color: var(--muted);
		font-size: 0.9em;
		font-variant-numeric: tabular-nums;
	}

	.error small {
		color: var(--status-down, currentColor);
	}

	.bar {
		margin-top: 3px;
		height: 3px;
		border-radius: 2px;
		background: color-mix(in srgb, currentColor 15%, transparent);
		overflow: hidden;
	}

	.bar i {
		display: block;
		height: 100%;
		background: var(--tile-accent, currentColor);
	}

	.act {
		all: unset;
		flex: none;
		display: grid;
		place-items: center;
		width: 2em;
		height: 2em;
		border-radius: 50%;
		cursor: pointer;
	}

	.act:hover {
		background: color-mix(in srgb, currentColor 12%, transparent);
	}

	.act:focus-visible {
		outline: 2px solid var(--tile-accent, currentColor);
	}

	.act :global(.i) {
		width: 1.1em;
		height: 1.1em;
	}

	.quiet {
		margin: 0;
		color: var(--muted);
	}
</style>
