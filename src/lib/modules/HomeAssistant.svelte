<script lang="ts">
	// Home Assistant, drawn directly (owner's calls, 2026-10-11): the things picked in Edit, in that order, read on
	// gro's server (/api/homeassistant) every 15 s while the tab is shown. A reading shows its value and unit;
	// a light or switch (plugs are switches) has an on/off switch, sent at once and shown before Home Assistant
	// answers. Nothing else can be changed from gro.
	import Empty from '#lib/modules/Empty.svelte';
	import { poll } from '#lib/modules/poll.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { readJson } from '#lib/modules/convert.js';
	import { ago } from '#lib/modules/feeds.js';

	type HaConfig = { connection?: string; entities?: string; locale?: string };
	type Entity = { id: string; name: string; state: string; unit: string; switchable: boolean };
	let { config }: ModuleProps<HaConfig> = $props();

	const sv = $derived(config.locale === 'sv-SE');
	const ids = $derived(readJson<string[]>(config.entities, [], Array.isArray));
	let list = $state<Entity[] | null>(null);
	let problem = $state('');
	let busy = $state<string[]>([]); // switched, waiting for Home Assistant

	async function load() {
		const res = await fetch(`/api/homeassistant?c=${encodeURIComponent(config.connection ?? '')}&e=${encodeURIComponent(ids.join(','))}`).catch(() => null);
		if (res?.ok) [list, problem] = [await res.json(), ''];
		else problem = (await res?.json().catch(() => null))?.message ?? 'gro could not be reached.';
	}
	$effect(() => {
		[list, problem] = [null, ''];
		if (!config.connection) return void (problem = sv ? 'Välj en Home Assistant-anslutning i Edit.' : 'Pick a Home Assistant connection in Edit.');
		if (!ids.length) return void (problem = sv ? 'Välj saker att visa i Edit.' : 'Pick things to show in Edit.');
		return poll(load, 15_000);
	});

	async function flip(e: Entity, on: boolean) {
		busy = [...busy, e.id];
		e.state = on ? 'on' : 'off';
		const res = await fetch('/api/homeassistant', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ c: config.connection, id: e.id, on }) }).catch(() => null);
		if (!res?.ok) problem = (await res?.json().catch(() => null))?.message ?? 'Home Assistant did not answer.';
		busy = busy.filter((x) => x !== e.id);
		setTimeout(load, 600); // what Home Assistant says it is now
	}

	const WORDS: Record<string, [string, string]> = { on: ['On', 'På'], off: ['Off', 'Av'], unavailable: ['Unavailable', 'Ej tillgänglig'], unknown: ['Unknown', 'Okänd'], open: ['Open', 'Öppen'], closed: ['Closed', 'Stängd'], home: ['Home', 'Hemma'], not_home: ['Away', 'Borta'] };
	/** A reading as text: a number rounded to one decimal in the module's language, a known word, or as it is. */
	function value(e: Entity) {
		const n = Number(e.state);
		if (e.state !== '' && Number.isFinite(n)) return `${new Intl.NumberFormat(sv ? 'sv-SE' : 'en-GB', { maximumFractionDigits: 1 }).format(n)}${e.unit ? ` ${e.unit}` : ''}`;
		// A scene's or a button's state is when it was last used: "2 d ago", not the whole timestamp (owner's screenshots, 2026-12-17).
		if (/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(e.state)) return ago(Date.parse(e.state), Date.now(), sv ? 'sv-SE' : 'en-GB');
		return WORDS[e.state]?.[sv ? 1 : 0] ?? e.state;
	}
</script>

<div class="room">
	{#if list && list.length}
		<ul class="rows" aria-label="Home Assistant">
			{#each list as e (e.id)}
				<li class="row" class:off={e.state === 'unavailable'} title={e.id}>
					<span class="name">{e.name}</span>
					{#if e.switchable && (e.state === 'on' || e.state === 'off')}
						<label class="switch"><input type="checkbox" aria-label={e.name} checked={e.state === 'on'} disabled={busy.includes(e.id)} onchange={(ev) => flip(e, ev.currentTarget.checked)} /><span class="track"></span></label>
					{:else}
						<span class="value">{value(e)}</span>
					{/if}
				</li>
			{/each}
		</ul>
		{#if problem}<p class="note">{problem}</p>{/if}
	{:else if list}
		<Empty icon="house" text={sv ? 'Inget av det valda finns i Home Assistant längre.' : 'None of the picked things are in Home Assistant any more.'} />
	{:else if problem}
		<Empty icon="house" text={problem} />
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
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.4em;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 0.65em;
		min-height: 2.2em;
		padding: 0.3em 0.6em;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
	}

	.row.off {
		opacity: 0.6;
	}

	.name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.value {
		flex: none;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}

	.switch {
		margin: 0;
	}

	.note {
		margin: 0.4em 0 0;
		font-size: 0.9em;
		color: var(--muted);
	}
</style>
