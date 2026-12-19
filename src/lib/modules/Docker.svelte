<script lang="ts">
	// Docker, drawn directly (owner's calls, 2026-10-05): the containers on the owner's server, through a
	// connection (a read-only docker-socket-proxy), read on gro's server (/api/docker) every 30 s while the tab is
	// shown. Show as **List** (app icon, name, a dot and how long up), **Icons** (big app icons with a dot,
	// stopped ones faded) or **Summary** (how many run, the ones that need a look, the rest as icons). Look only.
	// A container is fine when it runs and its health check (if any) is not failing; the words say which.
	import Empty from '#lib/modules/Empty.svelte';
	import { poll } from '#lib/modules/poll.js';
	import { paint } from '#lib/modules/paint.js';
	import type { ModuleProps } from '#lib/modules/contract.js';

	type DockerConfig = { connection?: string; style?: string; locale?: string; ringColour?: string };
	type Container = { name: string; image: string; state: string; since: string; health: string; icon: string | null };
	let { config, tile }: ModuleProps<DockerConfig> = $props();

	const sv = $derived(config.locale === 'sv-SE');
	const colour = $derived(paint(config.ringColour, 'var(--tile-accent, currentColor)', tile?.roles));
	let list = $state<Container[] | null>(null);
	let problem = $state('');
	let broken = $state<string[]>([]); // app icons that did not load: their letter instead

	$effect(() => {
		const id = config.connection ?? '';
		[list, problem] = [null, ''];
		if (!id) return void (problem = sv ? 'Välj en Docker-anslutning i Edit.' : 'Pick a Docker connection in Edit.');
		const load = async () => {
			const res = await fetch(`/api/docker?c=${encodeURIComponent(id)}`).catch(() => null);
			if (res?.ok) [list, problem] = [(await res.json()).containers, ''];
			else problem = (await res?.json().catch(() => null))?.message ?? 'gro could not be reached.';
		};
		return poll(load, 30_000);
	});

	const fine = (c: Container) => c.state === 'running' && c.health !== 'unhealthy';
	const WORDS: Record<string, [string, string]> = {
		exited: ['Stopped', 'Stoppad'],
		restarting: ['Restarting', 'Startar om'],
		paused: ['Paused', 'Pausad'],
		created: ['Not started', 'Ej startad'],
		dead: ['Dead', 'Död'],
		removing: ['Removing', 'Tas bort']
	};
	/** In words: "3d" while it runs fine, else what is wrong ("Stopped 2h", "Unhealthy"). */
	const status = (c: Container) =>
		c.state === 'running'
			? c.health === 'unhealthy' ? (sv ? 'Ohälsosam' : 'Unhealthy') : c.since || (sv ? 'Igång' : 'Running')
			: `${(WORDS[c.state] ?? [c.state, c.state])[sv ? 1 : 0]}${c.since ? ' ' + c.since : ''}`;
	const running = $derived(list?.filter(fine) ?? []);
	const trouble = $derived(list?.filter((c) => !fine(c)) ?? []);
</script>

<!-- An app's own icon (Dashboard Icons), else the first letter of its name. -->
{#snippet icon(c: Container, big = false)}
	<span class="icon" class:big aria-hidden="true">
		{#if c.icon && !broken.includes(c.icon)}<img src="/api/icons/apps/{c.icon}" alt="" draggable="false" onerror={() => (broken = [...broken, c.icon!])} />{:else}{c.name.charAt(0).toUpperCase()}{/if}
	</span>
{/snippet}

{#snippet row(c: Container)}
	<li class="row" class:off={!fine(c)} title={c.image}>
		{@render icon(c)}
		<span class="name">{c.name}</span>
		<span class="state"><i class:down={!fine(c)}></i>{status(c)}</span>
	</li>
{/snippet}

<div class="room" style:--fill={colour} style:--behind={tile?.on}>
	{#if list && list.length}
		{#if config.style === 'icons'}
			<ul class="grid" aria-label={sv ? 'Containrar' : 'Containers'}>
				{#each list as c (c.name)}
					<li class:off={!fine(c)} title="{c.name} · {status(c)}">
						<span class="badge">{@render icon(c, true)}<i class:down={!fine(c)}></i></span>
						<span class="label">{c.name}</span>
					</li>
				{/each}
			</ul>
		{:else if config.style === 'summary'}
			<div class="summary">
				<p class="count"><b>{running.length}</b><span>/ {list.length}</span></p>
				<p class="cap">{sv ? 'containrar igång' : 'containers running'}</p>
				{#if trouble.length}
					<p class="cap need">{sv ? 'Behöver kollas' : 'Needs a look'}</p>
					<ul class="rows">{#each trouble as c (c.name)}{@render row(c)}{/each}</ul>
				{/if}
				{#if running.length}
					<p class="cap">{sv ? 'Igång' : 'Running'}</p>
					<ul class="strip" aria-label={sv ? 'Igång' : 'Running'}>{#each running as c (c.name)}<li title="{c.name} · {status(c)}">{@render icon(c)}</li>{/each}</ul>
				{/if}
			</div>
		{:else}
			<ul class="rows" aria-label={sv ? 'Containrar' : 'Containers'}>{#each list as c (c.name)}{@render row(c)}{/each}</ul>
		{/if}
	{:else if list}
		<Empty icon="box" text={sv ? 'Inga containrar.' : 'No containers.'} />
	{:else if problem}
		<Empty icon="box" text={problem} />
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

	/* An app icon: its own picture, or a letter on a soft square. */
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

	/* A status dot: green while fine, red when not (the words or tooltip say which). */
	i {
		flex: none;
		display: inline-block;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: var(--status-up);
	}

	i.down {
		background: var(--status-down);
	}

	/* List: rows as soft cards, like News's. */
	.rows {
		display: flex;
		flex-direction: column;
		gap: 0.4em;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 0.65em;
		padding: 0.45em 0.6em;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
	}

	.off {
		opacity: 0.6;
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
		display: flex;
		align-items: center;
		gap: 0.4em;
		font-size: 0.85em;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	/* Icons: as many to a row as fit; the name under each. */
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

	.badge {
		position: relative;
	}

	.badge i {
		position: absolute;
		top: -0.2rem;
		right: -0.25rem;
		width: 0.7rem;
		height: 0.7rem;
		box-shadow: 0 0 0 2px var(--behind, transparent); /* a ring in the tile's colour, so the dot stands off the icon */
	}

	.label {
		max-width: 100%;
		font-size: 0.8em;
		color: var(--muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* Summary: how many run, big; then what needs a look; then the rest as a strip of icons. */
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

	.summary .cap {
		margin: 0.35em 0 1.1em;
		font-size: 0.72em;
		font-weight: 500;
		text-transform: uppercase;
		letter-spacing: 0.09em;
		color: var(--muted);
	}

	.summary .cap.need {
		color: var(--tile-accent, currentColor);
		margin-bottom: 0.6em;
	}

	.summary .rows {
		margin-bottom: 1.2em;
	}

	.strip {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4em;
	}

</style>
