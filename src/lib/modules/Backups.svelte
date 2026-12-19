<script lang="ts">
	// Backups (owner, 2026-11-02; rules in backups.ts, gro's side src/lib/server/backups.ts): each backup job's last
	// check-in: a dot (green OK, red failed, amber late, grey never), its name, when, and a strip of its last check-ins.
	// Read every minute while the page is shown. Set up in Edit (the lines to paste into a backup script).
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { poll } from '#lib/modules/poll.js';
	import { jobsToShow, stateOf, type JobLog, type JobState } from '#lib/modules/backups.js';
	import { ago } from '#lib/modules/feeds.js';

	let { config }: ModuleProps<{ jobs?: string }> = $props();
	let logs = $state<JobLog[] | null>(null);
	let problem = $state('');
	let now = $state(Date.now());
	async function load() {
		const res = await fetch('/api/backups').catch(() => null);
		if (!res?.ok) return void (problem = 'gro could not read the check-ins.');
		[logs, problem, now] = [(await res.json()).jobs, '', Date.now()];
	}
	$effect(() => {
		return poll(load, 60_000);
	});
	const jobs = $derived(logs ? jobsToShow(logs, config.jobs) : []);
	const WORD: Record<JobState, string> = { ok: 'OK', failed: 'Failed', late: 'Late', never: 'No check-in yet' };
</script>

<div class="room">
	{#if jobs.length}
		<ul class="rows" aria-label="Backup jobs">
			{#each jobs as j (j.job)}
				{@const state = stateOf(j.checkins, j.hours, now)}
				<li class="row" aria-label="{j.job}: {WORD[state]}">
					<i class={state}></i>
					<span class="name">{j.job}</span>
					<span class="when">{state === 'never' ? WORD.never : `${WORD[state]} · ${ago(j.checkins[0]!.at, now)}`}</span>
					{#if j.checkins.length > 1}
						<span class="strip" aria-hidden="true">{#each j.checkins.slice(0, 14).reverse() as c, k (k)}<b class:failed={!c.ok} title="{new Date(c.at).toLocaleString('en-GB')}{c.note ? `: ${c.note}` : ''}"></b>{/each}</span>
					{/if}
				</li>
			{/each}
		</ul>
	{:else if logs}
		<p class="note">No backup has checked in yet. Open Edit for the line to add at the end of a backup script.</p>
	{:else if problem}
		<p class="note">{problem}</p>
	{/if}
</div>

<style>
	.room {
		height: 100%;
		overflow-y: auto;
		scrollbar-width: thin;
		font-size: calc(13px * var(--text-scale, 1));
	}

	.rows {
		container-type: inline-size;
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.3em;
	}

	.row {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.3em 0.6em;
		padding: 0.45em 0.6em;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
	}

	/* As Since's and Uptime Kuma's dots: green fine, red broke, amber waiting, grey nothing yet. */
	i {
		flex: none;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: color-mix(in srgb, currentColor 35%, transparent);
	}

	i.ok,
	.strip b {
		background: var(--status-up);
	}

	i.failed,
	.strip b.failed {
		background: var(--status-down);
	}

	i.late {
		background: var(--status-wait);
	}

	.name {
		flex: 1;
		min-width: 0;
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* Under the name, so a long name has the whole width; beside it once the tile is wide. */
	.when {
		flex-basis: 100%;
		padding-left: calc(0.6rem + 0.6em);
		color: var(--muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	@container (min-width: 340px) {
		.when {
			flex-basis: auto;
			padding-left: 0;
		}
	}

	/* The last check-ins, oldest to newest, a bar each. */
	.strip {
		flex-basis: 100%;
		margin-left: calc(0.6rem + 0.6em);
		display: flex;
		gap: 2px;
		height: 0.45rem;
	}

	.strip b {
		flex: 1;
		max-width: 1rem;
		border-radius: 2px;
	}

	.note {
		margin: 0;
		color: var(--muted);
	}
</style>
