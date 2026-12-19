<script lang="ts">
	// LAN drop's phone page (owner's calls, 2026-10-12): opened from the tile's QR code. What the desktop sent, to
	// save or copy, and "Send to gro" for a photo, a file or text from the phone. In the dashboard's own colours.
	// Read every 5 s while shown.
	import { applyLook, DEFAULT_LOOK } from '#lib/theme.js';
	import { listDrops, sendFile, sendText, type Drop } from '#lib/drops.js';
	import DropList from '#lib/DropList.svelte';

	let drops = $state<Drop[]>([]);
	let now = $state(Date.now());
	let problem = $state('');
	let text = $state('');
	let progress = $state<number | null>(null);
	let sent = $state('');

	async function load() {
		try {
			[{ drops }, now] = [await listDrops(), Date.now()];
		} catch (e) {
			problem = (e as Error).message;
		}
	}
	$effect(() => {
		fetch('/api/dashboard')
			.then((r) => (r.ok ? r.json() : null))
			.then((d) => d && applyLook({ ...DEFAULT_LOOK, ...d.settings?.look }))
			.catch(() => {});
		load();
		const t = setInterval(() => !document.hidden && load(), 5_000);
		return () => clearInterval(t);
	});

	const done = (what: string) => ((sent = what), setTimeout(() => sent === what && (sent = ''), 2500), load());
	async function sendTyped() {
		if (!text.trim()) return;
		problem = '';
		try {
			await sendText(text, 'phone', 24);
			text = '';
			done('Text sent to gro');
		} catch (e) {
			problem = (e as Error).message;
		}
	}
	async function send(files: FileList | null) {
		problem = '';
		for (const f of files ?? []) {
			progress = 0;
			try {
				await sendFile(f, 'phone', 24, (p) => (progress = p));
				done(`${f.name} sent to gro`);
			} catch (e) {
				problem = (e as Error).message;
			}
		}
		progress = null;
	}
</script>

<svelte:head><title>gro · LAN drop</title><meta name="viewport" content="width=device-width, initial-scale=1" /></svelte:head>

<main>
	<h1>LAN drop</h1>
	<section class="card">
		<h2>Send to gro</h2>
		<textarea aria-label="Text to send" rows="3" placeholder="Type or paste text…" bind:value={text}></textarea>
		<div class="buttons">
			<button class="big" onclick={sendTyped} disabled={!text.trim()}>Send text</button>
			<label class="big">Send a photo or file<input type="file" multiple hidden aria-label="Photo or file to send" onchange={(e) => (send(e.currentTarget.files), (e.currentTarget.value = ''))} /></label>
		</div>
		{#if progress != null}<div class="bar" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-label="Sending"><span style:width="{progress * 100}%"></span></div>{/if}
		{#if sent}<p class="ok" role="status">{sent}</p>{/if}
	</section>
	<section class="card">
		<h2>Drops</h2>
		{#if drops.length}<DropList {drops} {now} onchange={load} big />{:else}<p class="note">Nothing yet. Drop something on the LAN drop tile on the desktop.</p>{/if}
	</section>
	{#if problem}<p class="note" role="alert">{problem}</p>{/if}
</main>

<style>
	main {
		box-sizing: border-box;
		max-width: 40rem;
		margin: 0 auto;
		padding: 1rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	h1 {
		margin: 0.2rem 0;
		font-size: 1.6rem;
		font-weight: 800;
	}

	h2 {
		margin: 0 0 0.6rem;
		font-size: 0.85rem;
		font-weight: 400;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--page-muted);
	}

	.card {
		padding: 1rem;
		border-radius: var(--radius, 12px);
		background: var(--section);
	}

	textarea {
		box-sizing: border-box;
		width: 100%;
		padding: 0.8rem;
		border: 0;
		border-radius: var(--radius-sm, 8px);
		background: var(--well);
		color: inherit;
		font: inherit;
		font-size: 1rem;
		resize: vertical;
	}

	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-top: 0.6rem;
	}

	/* Big enough for a thumb. */
	.big {
		flex: 1 1 10rem;
		box-sizing: border-box;
		min-height: 3rem;
		display: grid;
		place-items: center;
		padding: 0.6rem 1rem;
		border: 0;
		border-radius: 999px;
		background: var(--accent);
		color: var(--on-accent);
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}

	.big:disabled {
		opacity: 0.5;
	}

	.bar {
		height: 0.5rem;
		margin-top: 0.8rem;
		border-radius: 999px;
		background: var(--well);
		overflow: hidden;
	}

	.bar span {
		display: block;
		height: 100%;
		background: var(--accent);
	}

	.ok {
		margin: 0.6rem 0 0;
		font-weight: 700;
	}

	.note {
		margin: 0;
		color: var(--page-muted);
	}
</style>
