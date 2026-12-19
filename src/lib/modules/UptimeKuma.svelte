<script lang="ts">
	// Uptime Kuma, drawn directly (owner's calls, 2026-10-11): the monitors on one of the owner's status pages,
	// through a connection, read on gro's server (/api/uptimekuma) every 30 s while the tab is shown. Show as
	// **List** (a dot, the name, the last day's uptime, and the latest checks as a row of bars), **Icons** (app
	// icons with a dot, down ones faded) or **Summary** (how many are up, the ones that are not, the rest as icons),
	// as Docker. Look only.
	import Empty from '#lib/modules/Empty.svelte';
	import { poll } from '#lib/modules/poll.js';
	import { paint } from '#lib/modules/paint.js';
	import type { ModuleProps } from '#lib/modules/contract.js';

	type KumaConfig = { connection?: string; style?: string; locale?: string; ringColour?: string };
	type State = 'up' | 'down' | 'pending' | 'maintenance' | 'unknown';
	type Monitor = { id: number; name: string; group: string; state: State; beats: State[]; uptime: number | null; ping: number | null; message: string; icon: string | null };
	let { config, tile }: ModuleProps<KumaConfig> = $props();

	const sv = $derived(config.locale === 'sv-SE');
	const colour = $derived(paint(config.ringColour, 'var(--tile-accent, currentColor)', tile?.roles));
	let list = $state<Monitor[] | null>(null);
	let problem = $state('');
	let broken = $state<string[]>([]); // app icons that did not load: their letter instead

	$effect(() => {
		const id = config.connection ?? '';
		[list, problem] = [null, ''];
		if (!id) return void (problem = sv ? 'Välj en Uptime Kuma-anslutning i Edit.' : 'Pick an Uptime Kuma connection in Edit.');
		const load = async () => {
			const res = await fetch(`/api/uptimekuma?c=${encodeURIComponent(id)}`).catch(() => null);
			if (res?.ok) [list, problem] = [(await res.json()).monitors, ''];
			else problem = (await res?.json().catch(() => null))?.message ?? 'gro could not be reached.';
		};
		return poll(load, 30_000);
	});

	// Maintenance counts as fine (it was planned); pending and unknown are not yet down, so not counted as down.
	const down = (m: Monitor) => m.state === 'down';
	const WORDS: Record<State, [string, string]> = { up: ['Up', 'Uppe'], down: ['Down', 'Nere'], pending: ['Pending', 'Väntar'], maintenance: ['Maintenance', 'Underhåll'], unknown: ['No checks yet', 'Inga kontroller'] };
	const word = (s: State) => WORDS[s][sv ? 1 : 0];
	const pct = (u: number | null) => (u == null ? '' : `${new Intl.NumberFormat(sv ? 'sv-SE' : 'en-GB', { maximumFractionDigits: u >= 0.9995 ? 0 : 1 }).format(u * 100)} %`);
	const tip = (m: Monitor) => [m.name, word(m.state), m.ping != null ? `${m.ping} ms` : '', m.message].filter(Boolean).join(' · ');
	const up = $derived(list?.filter((m) => !down(m)) ?? []);
	const trouble = $derived(list?.filter(down) ?? []);
	const dayUptime = $derived.by(() => {
		const known = (list ?? []).filter((m) => m.uptime != null);
		return known.length ? known.reduce((s, m) => s + m.uptime!, 0) / known.length : null;
	});
</script>

<!-- An app's own icon (Dashboard Icons), else the first letter of its name. -->
{#snippet icon(m: Monitor, big = false)}
	<span class="icon" class:big aria-hidden="true">
		{#if m.icon && !broken.includes(m.icon)}<img src="/api/icons/apps/{m.icon}" alt="" draggable="false" onerror={() => (broken = [...broken, m.icon!])} />{:else}{m.name.charAt(0).toUpperCase()}{/if}
	</span>
{/snippet}

{#snippet row(m: Monitor)}
	<li class="row" class:off={down(m)} title={tip(m)}>
		<span class="line">
			<i class={m.state}></i>
			<span class="name">{m.name}</span>
			<span class="state">{down(m) || m.state === 'unknown' ? word(m.state) : pct(m.uptime)}</span>
		</span>
		{#if m.beats.length}
			<span class="beats" aria-hidden="true">{#each m.beats as b, k (k)}<b class={b}></b>{/each}</span>
		{/if}
	</li>
{/snippet}

<div class="room" style:--fill={colour} style:--behind={tile?.on}>
	{#if list && list.length}
		{#if config.style === 'icons'}
			<ul class="grid" aria-label={sv ? 'Monitorer' : 'Monitors'}>
				{#each list as m (m.id)}
					<li class:off={down(m)} title={tip(m)}>
						<span class="badge">{@render icon(m, true)}<i class={m.state}></i></span>
						<span class="label">{m.name}</span>
					</li>
				{/each}
			</ul>
		{:else if config.style === 'summary'}
			<div class="summary">
				<p class="count"><b>{up.length}</b><span>/ {list.length}</span></p>
				<p class="cap">{sv ? 'uppe' : 'up'}{dayUptime != null ? ` · ${sv ? 'senaste dygnet' : 'last 24 h'} ${pct(dayUptime)}` : ''}</p>
				{#if trouble.length}
					<p class="cap need">{sv ? 'Nere' : 'Down'}</p>
					<ul class="rows">{#each trouble as m (m.id)}{@render row(m)}{/each}</ul>
				{/if}
				{#if up.length}
					<p class="cap">{sv ? 'Uppe' : 'Up'}</p>
					<ul class="strip" aria-label={sv ? 'Uppe' : 'Up'}>{#each up as m (m.id)}<li title={tip(m)}>{@render icon(m)}</li>{/each}</ul>
				{/if}
			</div>
		{:else}
			<ul class="rows" aria-label={sv ? 'Monitorer' : 'Monitors'}>{#each list as m (m.id)}{@render row(m)}{/each}</ul>
		{/if}
	{:else if list}
		<Empty icon="heartbeat" text={sv ? 'Inga monitorer på statussidan.' : 'No monitors on the status page.'} />
	{:else if problem}
		<Empty icon="heartbeat" text={problem} />
	{/if}
</div>

<style>
	.room {
		height: 100%;
		overflow-y: auto;
		scrollbar-width: thin;
		container-type: inline-size;
		font-size: calc(13px * var(--text-scale, 1));
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.icon {
		flex: none;
		width: 1.7em;
		height: 1.7em;
		display: grid;
		place-items: center;
		overflow: hidden;
		border-radius: 0.4em;
		background: color-mix(in srgb, currentColor 10%, transparent);
		font-weight: 800;
		font-size: 0.85em;
	}

	.icon:has(img) {
		background: none;
	}

	.icon img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}

	.icon.big {
		width: 2.8em;
		height: 2.8em;
		border-radius: 0.6em;
		font-size: 1.2em;
	}

	/* A status dot and a check's bar: green up, red down, amber pending, blue-grey maintenance (as Docker's dots). */
	i,
	.beats b {
		background: var(--status-up);
	}

	i.down,
	.beats b.down {
		background: var(--status-down);
	}

	i.pending,
	.beats b.pending {
		background: var(--status-wait);
	}

	i.maintenance,
	.beats b.maintenance,
	i.unknown,
	.beats b.unknown {
		background: color-mix(in srgb, currentColor 35%, transparent);
	}

	i {
		flex: none;
		display: inline-block;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
	}

	.rows {
		display: flex;
		flex-direction: column;
		gap: 0.4em;
	}

	.row {
		display: flex;
		flex-direction: column;
		gap: 0.35em;
		padding: 0.45em 0.6em;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
	}

	.line {
		display: flex;
		align-items: center;
		gap: 0.65em;
		min-width: 0;
	}

	/* The latest checks, oldest on the left: thin bars filling the row. */
	.beats {
		display: flex;
		gap: 2px;
		height: 0.55em;
	}

	.beats b {
		flex: 1;
		min-width: 2px;
		border-radius: 1px;
	}

	.off {
		opacity: 0.85;
	}

	.name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.state {
		flex: none;
		font-size: 0.85em;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(4.6em, 1fr));
		gap: 0.9em 0.5em;
	}

	.grid li {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.35em;
		min-width: 0;
	}

	.grid li.off {
		opacity: 0.6;
	}

	.badge {
		position: relative;
	}

	.badge i {
		position: absolute;
		top: -0.2rem;
		right: -0.25rem;
		width: 0.7rem;
		height: 0.7rem;
		box-shadow: 0 0 0 2px var(--behind, transparent);
	}

	.label {
		max-width: 100%;
		font-size: 0.8em;
		color: var(--muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.summary p {
		margin: 0;
	}

	.count {
		display: flex;
		align-items: baseline;
		gap: 0.3em;
		line-height: 1;
	}

	.count b {
		font-size: clamp(2.2em, 14cqw, 4em);
		font-weight: 800;
		letter-spacing: -0.03em;
		color: var(--fill);
		font-variant-numeric: tabular-nums;
	}

	.count span {
		font-size: 1.3em;
		color: var(--muted);
	}

	.cap {
		margin: 0.2em 0 0.6em !important;
		font-size: 0.85em;
		color: var(--muted);
	}

	.cap.need {
		margin-top: 0.8em !important;
		color: inherit;
		font-weight: 700;
	}

	.strip {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4em;
	}

	.note {
		margin: 0;
		font-size: 0.9em;
		color: var(--muted);
	}
</style>
