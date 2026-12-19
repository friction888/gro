<script lang="ts">
	// Home Assistant's things in Modules (owner's call, 2026-10-11: "picked in Edit"): everything the chosen
	// connection has, searched by name or id, each with a switch to show it on this tile. The picked ones come
	// first, in the order picked (the tile's order). Stored as the module's `entities` value (ids, JSON).
	import { readJson } from '#lib/modules/convert.js';

	type Entity = { id: string; name: string; state: string; unit: string; switchable: boolean };
	let { connection, entities, onset }: { connection: unknown; entities: unknown; onset: (key: 'entities', value: string) => void } = $props();
	const [label, hint] = ['Things to show', 'Lights and switches get an on/off switch on the tile.'];

	let all = $state<Entity[] | null>(null);
	let problem = $state('');
	let query = $state('');
	$effect(() => {
		const c = String(connection ?? '');
		[all, problem] = [null, ''];
		if (!c) return void (problem = 'Pick a Home Assistant connection above first.');
		fetch(`/api/homeassistant?c=${encodeURIComponent(c)}`)
			.then(async (r) => (r.ok ? r.json() : Promise.reject(new Error((await r.json().catch(() => null))?.message))))
			.then((list: Entity[]) => (all = list))
			.catch((e) => (problem = e?.message || 'gro could not reach Home Assistant.'));
	});

	const picked = $derived(readJson<string[]>(entities, [], Array.isArray));
	const shown = $derived.by(() => {
		if (!all) return [];
		const q = query.trim().toLowerCase();
		const hit = (e: Entity) => !q || e.name.toLowerCase().includes(q) || e.id.includes(q);
		const mine = picked.map((id) => all!.find((e) => e.id === id)).filter((e): e is Entity => !!e && hit(e));
		return [...mine, ...all.filter((e) => !picked.includes(e.id) && hit(e)).slice(0, 60)];
	});
	const pick = (id: string, on: boolean) => onset('entities', JSON.stringify(on ? [...picked, id] : picked.filter((x) => x !== id)));
</script>

<div class="things">
	<span class="caption">{label}<small>{picked.length ? `${picked.length} picked. ` : ''}{hint}</small></span>
	{#if all}
		<input class="input" type="search" aria-label="Search things" placeholder="Search by name…" bind:value={query} />
		<ul aria-label="Things">
			{#each shown as e (e.id)}
				<li>
					<label class="switch"><input type="checkbox" aria-label="Show {e.name}" checked={picked.includes(e.id)} onchange={(ev) => pick(e.id, ev.currentTarget.checked)} /><span class="track"></span></label>
					<span class="name">{e.name}<small>{e.id}</small></span>
					<span class="state">{e.state}{e.unit ? ` ${e.unit}` : ''}</span>
				</li>
			{/each}
		</ul>
	{:else if problem}
		<p class="note">{problem}</p>
	{/if}
</div>

<style>
	.things,
	ul {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		max-height: 320px;
		overflow-y: auto;
	}

	li {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 6px 12px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}

	.name {
		flex: 1;
		min-width: 0;
		display: grid;
		overflow: hidden;
	}

	.name small,
	.state {
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--page-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.switch {
		margin: 0;
	}
</style>
