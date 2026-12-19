<script lang="ts">
	// GitHub (owner, 2026-11-02; rules in github.ts): three views, picked at the top and kept (`view`): **Repos** (each
	// repo's last build as a dot, its name, open pull requests and issues, stars, when pushed), **Inbox** (your unread
	// notifications, how many beside the name) and **Activity** (what happened on the repos you watch). A click opens it on
	// GitHub. Read on gro's server (/api/github) every 5 minutes while the page is shown.
	import Icon from '#lib/Icon.svelte';
	import { poll } from '#lib/modules/poll.js';
	import { iconColourOn } from '#lib/theme.js';
	import Empty from '#lib/modules/Empty.svelte';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { ago } from '#lib/modules/feeds.js';
	import { readRepoList, type GitHubInfo } from '#lib/modules/github.js';

	type Config = { connection?: string; repos?: string; view?: string };
	let { config, setValue, tile }: ModuleProps<Config> = $props();
	let info = $state<(GitHubInfo & { missing: string[] }) | null>(null);
	let problem = $state('');
	let now = $state(Date.now());
	const VIEWS = [['repos', 'Repos'], ['notes', 'Inbox'], ['activity', 'Activity']] as const;
	let view = $state<string>('repos');
	$effect(() => void (view = VIEWS.some(([v]) => v === config.view) ? config.view! : 'repos'));
	const pick = (v: string) => ((view = v), setValue?.('view', v));

	async function load(id: string, repos: string) {
		const res = await fetch(`/api/github?c=${encodeURIComponent(id)}&repos=${encodeURIComponent(repos)}`).catch(() => null);
		if (!res?.ok) return void (problem = (await res?.json().catch(() => null))?.message ?? 'gro could not be reached.');
		[info, problem, now] = [await res.json(), '', Date.now()];
	}
	$effect(() => {
		const [id, repos] = [config.connection ?? '', readRepoList(config.repos).join(',')];
		[info, problem] = [null, ''];
		if (!id) return void (problem = 'Pick a GitHub connection in Edit.');
		return poll(() => load(id, repos), 5 * 60_000);
	});
	const missingFor = (what: string) => info?.missing.find((m) => m.startsWith(what));
	const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
</script>

{#if info}
	<div class="gh" style:--on-count={tile ? iconColourOn(tile.accent) : undefined}>
		<div class="seg" role="group" aria-label="Show">
			{#each VIEWS as [v, label] (v)}<button aria-pressed={view === v} onclick={() => pick(v)}>{label}{#if v === 'notes' && info.notes.length}<b class="count">{info.notes.length}</b>{/if}</button>{/each}
		</div>
		<ul class="rows" aria-label={VIEWS.find(([v]) => v === view)![1]}>
			{#if view === 'repos'}
				{#each info.repos as r (r.name)}
					<li><a href={r.url} target="_blank" rel="noreferrer">
						<i class={r.build} title={r.build ? `Last build ${r.build}` : 'No builds'}></i>
						<span class="main"><span class="title">{r.name.split('/')[1]}{#if r.private}<Icon name="lock" />{/if}</span>
							<span class="sub">{[r.prs && plural(r.prs, 'pull request'), r.issues && plural(r.issues, 'issue'), r.stars && `★ ${r.stars}`].filter(Boolean).join(' · ') || 'Nothing open'}</span></span>
						<time>{ago(r.pushed, now)}</time>
					</a></li>
				{:else}<li class="none">No repos yet.</li>{/each}
			{:else if view === 'notes'}
				{#each info.notes as n, i (i)}
					<li><a href={n.url} target="_blank" rel="noreferrer">
						<span class="main"><span class="title">{n.title}</span><span class="sub">{n.repo.split('/')[1]} · {n.reason}</span></span>
						<time>{ago(n.at, now)}</time>
					</a></li>
				{:else}<li class="none">{missingFor('Notifications') ? 'Notifications need a classic token with notifications (Edit → Setting up).' : 'All read.'}</li>{/each}
			{:else}
				{#each info.activity as a, i (i)}
					<li><a href={a.url} target="_blank" rel="noreferrer">
						<span class="main"><span class="title"><b>{a.who}</b> {a.text}</span><span class="sub">{a.repo}</span></span>
						<time>{ago(a.at, now)}</time>
					</a></li>
				{:else}<li class="none">Nothing lately.</li>{/each}
			{/if}
		</ul>
	</div>
{:else}
	<Empty icon="code" text={problem || 'Asking GitHub…'} />
{/if}

<style>
	.gh {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 0.5em;
		font-size: calc(13px * var(--text-scale, 1));
	}

	.seg {
		align-self: flex-start;
		max-width: 100%;
		overflow-x: auto;
		scrollbar-width: none;
	}

	.count {
		margin-left: 0.4em;
		padding: 0 0.45em;
		border-radius: 999px;
		background: var(--tile-accent, currentColor);
		color: var(--on-count, inherit);
		font-size: 0.85em;
	}

	.rows {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: thin;
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.3em;
	}

	a {
		display: flex;
		align-items: center;
		gap: 0.6em;
		padding: 0.45em 0.6em;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
		color: inherit;
		text-decoration: none;
	}

	a:hover {
		background: color-mix(in srgb, currentColor 12%, transparent);
	}

	.main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}

	.title,
	.sub {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.title {
		font-weight: 700;
	}

	.title b {
		font-weight: 800;
	}

	.title :global(svg.i) {
		width: 0.9em;
		height: 0.9em;
		margin-left: 0.3em;
		vertical-align: -0.1em;
		opacity: 0.6;
	}

	.sub,
	time,
	.none {
		color: var(--muted);
	}

	time {
		flex: none;
		white-space: nowrap;
	}

	/* The last build: as Since's and Backups' dots. */
	i {
		flex: none;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: color-mix(in srgb, currentColor 25%, transparent);
	}

	i.passing {
		background: var(--status-up);
	}

	i.failing {
		background: var(--status-down);
	}

	i.running {
		background: var(--status-wait);
	}
</style>
