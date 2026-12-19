<script lang="ts">
	// Nextcloud, drawn directly (owner's calls, 2026-10-11): Storage (a bar, used of total), Recent files (each
	// opens in Nextcloud), Server health (admins) and Notifications, each switched on or off in Edit, read on
	// gro's server (/api/nextcloud) every minute while the tab is shown. A part that cannot be read says why; the
	// others still show. Look only.
	import Empty from '#lib/modules/Empty.svelte';
	import { poll } from '#lib/modules/poll.js';
	import { paint } from '#lib/modules/paint.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { ago } from '#lib/modules/feeds.js';
	import { bytes } from '#lib/modules/units.js';

	type NcConfig = { connection?: string; storage?: boolean; recent?: boolean; health?: boolean; notes?: boolean; locale?: string; ringColour?: string };
	type Info = {
		storage?: { used: number; total: number | null };
		recent?: { name: string; path: string; modified: number; link: string }[];
		health?: { version: string; freeSpace: number | null; users: number | null; activeDay: number | null; updates: number | null };
		notes?: { id: number; app: string; subject: string; message: string; time: number; link: string }[];
		errors: Record<string, string>;
	};
	let { config, tile }: ModuleProps<NcConfig> = $props();

	const sv = $derived(config.locale === 'sv-SE');
	const locale = $derived(sv ? 'sv-SE' : 'en-GB');
	const colour = $derived(paint(config.ringColour, 'var(--tile-accent, currentColor)', tile?.roles));
	const parts = $derived((['storage', 'recent', 'health', 'notes'] as const).filter((p) => config[p] !== false));
	let info = $state<Info | null>(null);
	let problem = $state('');
	let now = $state(Date.now());

	$effect(() => {
		const id = config.connection ?? '';
		const asked = parts.join(',');
		[info, problem] = [null, ''];
		if (!id) return void (problem = sv ? 'Välj en Nextcloud-anslutning i Edit.' : 'Pick a Nextcloud connection in Edit.');
		if (!asked) return void (problem = sv ? 'Slå på något att visa i Edit.' : 'Switch on something to show in Edit.');
		const load = async () => {
			const res = await fetch(`/api/nextcloud?c=${encodeURIComponent(id)}&parts=${asked}`).catch(() => null);
			if (res?.ok) [info, problem, now] = [await res.json(), '', Date.now()];
			else problem = (await res?.json().catch(() => null))?.message ?? 'gro could not be reached.';
		};
		return poll(load, 60_000);
	});

	const T = $derived(
		sv
			? { storage: 'Lagring', recent: 'Senaste filer', health: 'Servern', notes: 'Notiser', of: 'av', used: 'använt', free: 'ledigt', version: 'Version', users: 'Användare', active: 'aktiva senaste dygnet', updates: 'appuppdateringar', noUpdates: 'Inga uppdateringar', none: 'Inga', noFiles: 'Inga filer än' }
			: { storage: 'Storage', recent: 'Recent files', health: 'Server', notes: 'Notifications', of: 'of', used: 'used', free: 'free', version: 'Version', users: 'Users', active: 'active in the last day', updates: 'app updates', noUpdates: 'No updates', none: 'None', noFiles: 'No files yet' }
	);
	const share = $derived(info?.storage?.total ? Math.min(1, info.storage.used / info.storage.total) : null);
</script>

<div class="room" style:--fill={colour}>
	{#if info}
		{#each parts as p (p)}
			<section>
				<h4>{T[p]}</h4>
				{#if info.errors[p]}
					<p class="note">{info.errors[p]}</p>
				{:else if p === 'storage' && info.storage}
					<p class="big">{bytes(info.storage.used, locale)}{#if info.storage.total}<span> {T.of} {bytes(info.storage.total, locale)}</span>{:else}<span> {T.used}</span>{/if}</p>
					{#if share != null}<div class="bar" role="img" aria-label="{Math.round(share * 100)} % {T.used}"><span style:width="{share * 100}%"></span></div>{/if}
				{:else if p === 'recent' && info.recent}
					{#if info.recent.length}
						<ul class="rows">
							{#each info.recent as f (f.path)}
								<li><a class="row" href={f.link} target="_blank" rel="noopener" title={f.path}><span class="name">{f.name}</span><span class="when">{ago(f.modified, now, locale)}</span></a></li>
							{/each}
						</ul>
					{:else}<p class="note">{T.noFiles}</p>{/if}
				{:else if p === 'health' && info.health}
					{@const h = info.health}
					<dl class="facts">
						{#if h.freeSpace != null}<div><dt>{T.free}</dt><dd>{bytes(h.freeSpace, locale)}</dd></div>{/if}
						{#if h.users != null}<div><dt>{T.users}</dt><dd>{h.users}{#if h.activeDay != null}<span> · {h.activeDay} {T.active}</span>{/if}</dd></div>{/if}
						{#if h.version}<div><dt>{T.version}</dt><dd>{h.version}</dd></div>{/if}
						<div><dt>{T.updates}</dt><dd class:warn={!!h.updates}>{h.updates ? h.updates : T.noUpdates}</dd></div>
					</dl>
				{:else if p === 'notes' && info.notes}
					{#if info.notes.length}
						<ul class="rows">
							{#each info.notes.slice(0, 6) as n (n.id)}
								<li>
									{#if n.link}<a class="row" href={n.link} target="_blank" rel="noopener"><span class="name">{n.subject}</span><span class="when">{ago(n.time, now, locale)}</span></a>
									{:else}<span class="row"><span class="name">{n.subject}</span><span class="when">{ago(n.time, now, locale)}</span></span>{/if}
								</li>
							{/each}
						</ul>
					{:else}<p class="note">{T.none}</p>{/if}
				{/if}
			</section>
		{/each}
	{:else if problem}
		<Empty icon="circles" text={problem} />
	{/if}
</div>

<style>
	.room {
		height: 100%;
		overflow-y: auto;
		scrollbar-width: thin;
		display: flex;
		flex-direction: column;
		gap: 0.9em;
		font-size: calc(13px * var(--text-scale, 1));
	}

	section {
		display: flex;
		flex-direction: column;
		gap: 0.4em;
	}

	h4 {
		margin: 0;
		font-size: 0.8em;
		font-weight: 400;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--muted);
	}

	.big {
		margin: 0;
		font-size: 1.5em;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}

	.big span {
		font-size: 0.6em;
		font-weight: 400;
		color: var(--muted);
	}

	/* Used of total, filled in the tile's colour. */
	.bar {
		height: 0.5em;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 12%, transparent);
		overflow: hidden;
	}

	.bar span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--fill);
	}

	.rows {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.3em;
	}

	.row {
		display: flex;
		align-items: baseline;
		gap: 0.6em;
		padding: 0.35em 0.6em;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
		color: inherit;
		text-decoration: none;
	}

	a.row:hover,
	a.row:focus-visible {
		background: color-mix(in srgb, currentColor 13%, transparent);
	}

	.name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.when {
		flex: none;
		font-size: 0.85em;
		color: var(--muted);
	}

	.facts {
		margin: 0;
		display: grid;
		gap: 0.25em;
	}

	.facts div {
		display: flex;
		justify-content: space-between;
		gap: 0.6em;
	}

	dt {
		color: var(--muted);
	}

	dd {
		margin: 0;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		text-align: right;
	}

	dd span {
		font-weight: 400;
		color: var(--muted);
	}

	dd.warn {
		color: var(--fill);
	}

	.note {
		margin: 0;
		font-size: 0.9em;
		color: var(--muted);
	}
</style>
