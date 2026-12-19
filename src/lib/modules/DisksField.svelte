<script lang="ts">
	// Disk Monitor's disks in Modules (owner, 2026-10-05: "name a disk"): every disk gro finds on its machine,
	// each with a name of your own (blank keeps the automatic one: System, or the last part of where it is
	// mounted) and a switch to show it; and which one a 1 × 1 tile shows (`face`, a mount). Stored as the module's values: `names` ({ mount: name }, JSON) and
	// `hidden` (mounts, JSON). The old "Only these disks" text (`only`) becomes switches the first time this opens.
	import { diskName, readDiskNames, readHidden, type Machine } from '#lib/modules/machine.svelte.js';

	let { names, hidden, only, face, onset }: { names: unknown; hidden: unknown; only: unknown; face?: unknown; onset: (key: 'names' | 'hidden' | 'only' | 'face', value: string) => void } = $props();

	let disks = $state<Machine['disks'] | null>(null);
	let problem = $state('');
	$effect(() => {
		fetch('/api/system')
			.then((r) => (r.ok ? r.json() : Promise.reject()))
			.then((m: Machine) => (disks = m.disks))
			.catch(() => (problem = 'gro could not read this machine.'));
	});

	const named = $derived(readDiskNames(names));
	const off = $derived(readHidden(hidden));
	// Old modules: "Only these disks" (names or mounts, one per line) turns into switches.
	$effect(() => {
		const list = String(only ?? '').split('\n').map((s) => s.trim().toLowerCase()).filter(Boolean);
		if (!disks || !list.length) return;
		onset('hidden', JSON.stringify(disks.filter((d) => !list.includes(d.mount.toLowerCase()) && !list.includes(diskName(d.mount).toLowerCase())).map((d) => d.mount)));
		onset('only', '');
	});

	const rename = (mount: string, name: string) => {
		const next = { ...named, [mount]: name.trim() };
		if (!next[mount]) delete next[mount];
		onset('names', JSON.stringify(next));
	};
	const show = (mount: string, on: boolean) => onset('hidden', JSON.stringify(on ? off.filter((m) => m !== mount) : [...off, mount]));
</script>

<div class="disks">
	<span class="caption">Disks<small>Name a disk, or switch it off to leave it out. A blank name keeps the automatic one.</small></span>
	{#if disks}
		<ul aria-label="Disks">
			{#each disks as d (d.mount)}
				<li>
					<label class="switch" title={off.includes(d.mount) ? 'Hidden' : 'Shown'}>
						<input type="checkbox" aria-label="Show {named[d.mount] || diskName(d.mount)}" checked={!off.includes(d.mount)} onchange={(e) => show(d.mount, e.currentTarget.checked)} /><span class="track"></span>
					</label>
					<label class="name">
						<input class="input" aria-label="Name for {d.mount}" placeholder={diskName(d.mount)} value={named[d.mount] ?? ''} disabled={off.includes(d.mount)} onchange={(e) => rename(d.mount, e.currentTarget.value)} />
						<small>{d.mount}</small>
					</label>
				</li>
			{/each}
		</ul>
		<!-- 1 × 1 (owner, 2026-10-16): which disk the one ring shows; a click on the tile shows them all. -->
		<label class="one"><span class="caption">On a 1 × 1 tile<small>One ring; a click shows them all</small></span>
			<select class="input" aria-label="On a 1 × 1 tile" value={String(face ?? '')} onchange={(e) => onset('face', e.currentTarget.value)}>
				<option value="">The first disk shown</option>
				{#each disks as d (d.mount)}<option value={d.mount}>{named[d.mount] || diskName(d.mount)}</option>{/each}
			</select>
		</label>
	{:else if problem}
		<p class="note">{problem}</p>
	{/if}
</div>

<style>
	.disks,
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
		gap: 12px;
		padding: 8px 12px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}

	.switch {
		margin: 0;
	}

	.name {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.name .input {
		background: var(--section);
	}

	.name .input:disabled {
		opacity: 0.5;
	}

	.name small,
	.note {
		margin: 0;
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--page-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.one {
		display: grid;
		gap: 6px;
		margin-top: 6px;
	}
</style>
