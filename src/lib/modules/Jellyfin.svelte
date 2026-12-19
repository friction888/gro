<script lang="ts">
	// Jellyfin, drawn directly (owner, 2026-10-26; rules in jellyfin.ts): Now playing (who watches what on which device,
	// how far in, paused) and Latest added as posters, newest first, each opening in Jellyfin; each part switched on or
	// off in Edit. Read on gro's server (/api/jellyfin) every 15 seconds while the tab is shown. Look only.
	import Icon from '#lib/Icon.svelte';
	import { poll } from '#lib/modules/poll.js';
	import Empty from '#lib/modules/Empty.svelte';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { itemLink, type JellyfinInfo } from '#lib/modules/jellyfin.js';

	type JfConfig = { connection?: string; playing?: boolean; latest?: boolean; count?: number };
	let { config }: ModuleProps<JfConfig> = $props();
	let info = $state<JellyfinInfo | null>(null);
	let problem = $state('');

	$effect(() => {
		const id = config.connection ?? '';
		const n = config.count ?? 12;
		[info, problem] = [null, ''];
		if (!id) return void (problem = 'Pick a Jellyfin connection in Edit.');
		const load = async () => {
			const res = await fetch(`/api/jellyfin?c=${encodeURIComponent(id)}&n=${n}`).catch(() => null);
			if (res?.ok) [info, problem] = [await res.json(), ''];
			else problem = (await res?.json().catch(() => null))?.message ?? 'gro could not be reached.';
		};
		return poll(load, 15_000);
	});

	const poster = (id: string) => `/api/jellyfin?c=${encodeURIComponent(config.connection ?? '')}&img=${encodeURIComponent(id)}`;
	const link = (id: string) => (info ? itemLink(info.base, id, info.serverId) : '#');
	const gone = (e: Event) => (e.currentTarget as HTMLElement).remove();
	const showPlaying = $derived(config.playing !== false);
	const showLatest = $derived(config.latest !== false);
</script>

<div class="jf">
	{#if problem && !info}
		<Empty icon="film" text={problem} />
	{:else if !info}
		<Empty icon="film" text="Asking Jellyfin…" />
	{:else}
		{#if showPlaying}
			<h4 class="cap">Now playing</h4>
			{#if info.playing.length}
				<ul class="playing" aria-label="Now playing">
					{#each info.playing as p (p.id + p.device)}
						<li>
							<a href={link(p.id)} target="_blank" rel="noreferrer">
								<span class="thumb">{#if p.image}<img src={poster(p.image)} alt="" loading="lazy" onerror={gone} />{/if}</span>
								<span class="what">
									<b>{p.title}</b>
									{#if p.detail}<small>{p.detail}</small>{/if}
									<small class="who">{#if p.paused}<Icon name="pause" />{/if}{[p.user, p.device].filter(Boolean).join(' · ')}</small>
									<span class="bar" aria-label="{Math.round(p.progress * 100)}% watched"><i style:width="{p.progress * 100}%"></i></span>
								</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="quiet">Nothing playing right now.</p>
			{/if}
		{/if}
		{#if showLatest}
			<h4 class="cap">Latest added</h4>
			<ol class="latest" aria-label="Latest added">
				{#each info.latest as a (a.id)}
					<li>
						<a href={link(a.id)} target="_blank" rel="noreferrer" title={a.title}>
							<span class="poster">{#if a.image}<img src={poster(a.image)} alt="" loading="lazy" onerror={gone} />{/if}</span>
							<b>{a.title}</b>
							{#if a.detail}<small>{a.detail}</small>{/if}
						</a>
					</li>
				{/each}
			</ol>
		{/if}
		{#if !showPlaying && !showLatest}<Empty icon="film" text="Switch on something to show in Edit." />{/if}
	{/if}
</div>

<style>
	.jf {
		height: 100%;
		overflow-y: auto;
		scrollbar-width: thin;
		font-size: calc(13px * var(--text-scale, 1));
	}

	.cap {
		margin: 0.2em 0 0.5em;
		font-size: 0.85em;
		font-weight: 500;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--muted);
	}

	.cap:not(:first-child) {
		margin-top: 1em;
	}

	a {
		color: inherit;
		text-decoration: none;
	}

	.playing {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 6px;
	}

	.playing a {
		display: flex;
		gap: 0.7em;
		padding: 6px;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
	}

	.playing a:hover {
		background: color-mix(in srgb, currentColor 12%, transparent);
	}

	.thumb {
		flex: none;
		width: 3em;
		aspect-ratio: 2 / 3;
		border-radius: 4px;
		overflow: hidden;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.thumb img,
	.poster img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.what {
		min-width: 0;
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
		justify-content: center;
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
	}

	.who {
		display: flex;
		align-items: center;
		gap: 0.3em;
	}

	.who :global(.i) {
		width: 1em;
		height: 1em;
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

	.quiet {
		margin: 0;
		color: var(--muted);
	}

	.latest {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(6.5em, 1fr));
		gap: 10px 8px;
	}

	.latest a {
		display: flex;
		flex-direction: column;
		gap: 3px;
		min-width: 0;
	}

	.poster {
		aspect-ratio: 2 / 3;
		border-radius: var(--radius-sm, 6px);
		overflow: hidden;
		background: color-mix(in srgb, currentColor 10%, transparent);
		margin-bottom: 2px;
	}

	.latest a:hover .poster {
		outline: 2px solid var(--tile-accent, currentColor);
	}

	.latest b,
	.latest small {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.latest b {
		font-weight: 600;
	}
</style>
