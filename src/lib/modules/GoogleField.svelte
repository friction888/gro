<script lang="ts">
	// The Calendar's Google Calendar in Modules (owner, 2026-10-19; gcal.ts): a switch, then where gro stands: no
	// Google connection yet (the steps are the help field under it), Sign in with Google (and, when gro is not at
	// 127.0.0.1, the address Google sent you to pasted here), or signed in, with Sign out.
	type Status = { client: boolean; connected: boolean; paste: boolean };
	let { value, onset }: { value: unknown; onset: (v: boolean) => void } = $props();

	let status = $state<Status | null>(null);
	let problem = $state('');
	let pasted = $state('');
	const answer = async (res: Response) => (res.ok ? res.json() : Promise.reject(new Error((await res.json().catch(() => null))?.message ?? 'Google could not be reached.')));
	const post = (body: object) => fetch('/api/google', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(answer);
	async function load() {
		status = await fetch(`/api/google?status&origin=${encodeURIComponent(location.origin)}`).then(answer).catch(() => null);
	}
	$effect(() => void (value && load()));

	async function signIn() {
		try {
			const { url } = await post({ login: true, origin: location.origin });
			window.open(url, '_blank', 'noopener');
			// Back from Google's tab: look again.
			const look = () => !document.hidden && (load(), document.removeEventListener('visibilitychange', look));
			document.addEventListener('visibilitychange', look);
			problem = '';
		} catch (e) {
			problem = (e as Error).message;
		}
	}
	async function paste() {
		try {
			await post({ paste: pasted });
			[pasted, problem] = ['', ''];
			load();
		} catch (e) {
			problem = (e as Error).message;
		}
	}
	async function signOut() {
		await post({ logout: true }).catch(() => null);
		load();
	}
</script>

<label class="switch"><input type="checkbox" checked={!!value} onchange={(e) => onset(e.currentTarget.checked)} /><span class="track"></span>Google Calendar, with its colours</label>
{#if value}
	<div class="google" role="status">
		{#if !status}
			<p>Google cannot be reached from gro right now.</p>
		{:else if !status.client}
			<p>First a Google connection: follow the steps below.</p>
		{:else if !status.connected}
			<button class="btn primary small" onclick={signIn}>Sign in with Google</button>
			{#if status.paste}
				<p class="hint">gro is not at 127.0.0.1, so Google cannot send you back to it. After you Continue, Google shows a page that does not load: copy its whole address and paste it here.</p>
				<form class="paste" onsubmit={(e) => (e.preventDefault(), paste())}>
					<input class="input" aria-label="Address from Google" placeholder="http://127.0.0.1:8765/callback?state=…" bind:value={pasted} />
					<button class="btn small" disabled={!pasted.trim()}>Done</button>
				</form>
			{/if}
		{:else}
			<p>Signed in: your Google calendars show in this Calendar, in their colours.</p>
			<button class="btn ghost small" onclick={signOut}>Sign out</button>
		{/if}
		{#if problem}<p class="problem">{problem}</p>{/if}
	</div>
{/if}

<style>
	.google {
		display: grid;
		justify-items: start;
		gap: 8px;
		font-size: calc(13px * var(--text-scale, 1));
	}

	.google p {
		margin: 0;
	}

	.hint,
	.problem {
		color: var(--page-muted);
		line-height: 1.45;
	}

	.paste {
		display: flex;
		gap: 6px;
		width: 100%;
	}

	.paste .input {
		flex: 1;
		min-width: 0;
	}
</style>
