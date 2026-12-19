<script lang="ts">
	// Ask's model in Modules (owner, 2026-10-18): the chosen connection's own list of models, read through gro
	// (/api/ask?models=), with Automatic first (a fast one, picked by gro). Stored as the module's `model` value.
	let { connection, model, onset }: { connection: unknown; model: unknown; onset: (key: 'model', value: string) => void } = $props();

	let list = $state<{ models: string[]; auto: string } | null>(null);
	let problem = $state('');
	$effect(() => {
		const c = String(connection ?? '');
		[list, problem] = [null, ''];
		if (!c) return void (problem = 'Pick where answers come from above first.');
		fetch(`/api/ask?models=${encodeURIComponent(c)}`)
			.then(async (r) => (r.ok ? r.json() : Promise.reject(new Error((await r.json().catch(() => null))?.message))))
			.then((l) => (list = l))
			.catch((e) => (problem = e?.message || 'gro could not read the models.'));
	});
	const value = $derived(String(model ?? ''));
</script>

<label class="line">
	<span class="caption">Model{#if problem}<small>{problem}</small>{:else if !list}<small>Reading the models…</small>{/if}</span>
	<select class="input" aria-label="Model" value={value} onchange={(e) => onset('model', e.currentTarget.value)} disabled={!list}>
		<option value="">Automatic{list?.auto ? ` (${list.auto})` : ''}</option>
		{#if value && list && !list.models.includes(value)}<option value={value}>{value}</option>{/if}
		{#each list?.models ?? [] as m (m)}<option value={m}>{m}</option>{/each}
	</select>
</label>
