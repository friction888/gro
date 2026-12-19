<script lang="ts">
	// Backups' setup in Modules (owner, 2026-11-02; a field of kind `checkin`): gro's address as a backup machine
	// reaches it, a job's name, and the lines to paste at the end of that job's script, each with Copy. The key in them
	// is gro's own (src/lib/server/backups.ts).
	import Icon from '#lib/Icon.svelte';
	import { copyText } from '#lib/copy.js';
	import { jobName, snippets } from '#lib/modules/backups.js';

	let { address, onset }: { address: unknown; onset: (key: string, value: string) => void } = $props();
	let key = $state('');
	$effect(() => void fetch('/api/backups').then((r) => (r.ok ? r.json() : null)).then((b) => b && (key = b.key)).catch(() => {}));
	// localhost only reaches gro from this machine: another address is needed for a backup running elsewhere.
	const base = $derived(String(address || location.origin));
	const local = $derived(/localhost|127\.0\.0\.1|\[::1\]/.test(base));
	let job = $state('nightly');
	const lines = $derived(key ? snippets(base, jobName(job) || 'nightly', key) : []);
	let copied = $state(-1);
	const copy = async (i: number, text: string) => (await copyText(text)) && ((copied = i), setTimeout(() => copied === i && (copied = -1), 1500));
</script>

<div class="checkin" role="group" aria-label="Checking in">
	<span class="caption">Checking in<small>Each backup tells gro when it is done: add a line at the end of its script.</small></span>
	<label class="line"><span class="caption">gro's address<small>As the backup machine reaches it{local ? ': localhost only works on this machine' : ''}.</small></span>
		<input class="input" type="url" aria-label="gro's address" placeholder={location.origin} value={String(address ?? '')} oninput={(e) => onset('address', e.currentTarget.value.trim())} />
	</label>
	<label class="line"><span class="caption">Job</span><input class="input" aria-label="Job name" bind:value={job} /></label>
	{#each lines as l, i (l.label)}
		<div class="snippet">
			<span class="caption">{l.label}</span>
			<pre>{l.text}</pre>
			<button class="btn small ghost" aria-label="Copy: {l.label}" onclick={() => copy(i, l.text)}><Icon name={copied === i ? 'check' : 'copy'} />{copied === i ? 'Copied' : 'Copy'}</button>
		</div>
	{/each}
	<p class="note">Keep the key private: with it, anyone could say a backup worked. Then add the job to the list below if it should show even before its first check-in, or to set how often it runs.</p>
</div>

<style>
	.checkin {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.snippet {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 4px;
	}

	pre {
		width: 100%;
		box-sizing: border-box;
		margin: 0;
		padding: 8px 10px;
		border-radius: var(--radius-sm, 6px);
		background: var(--well);
		font-size: calc(11px * var(--text-scale, 1));
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.note {
		margin: 0;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}
</style>
