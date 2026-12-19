<script lang="ts">
	// LAN drop, drawn directly (owner's calls, 2026-10-12; src/lib/drops.ts, gro's side in src/lib/server/drops.ts):
	// drop a file on the tile, pick one, or type or paste text and Send; the phone opens gro's /drop page (the QR
	// code under Phone) to save it, and sends things back the same way. Drops go after the hours set in Edit (a day).
	// Read every 10 s while the tab is shown, so what the phone sends shows up.
	import { listDrops, phoneUrl, sendFile, sendText, type Drop } from '#lib/drops.js';
	import DropList from '#lib/DropList.svelte';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { getApp } from '#lib/app.js';
	import { paletteOf } from '#lib/theme.js';
	import { qrInk, qrPath } from '#lib/modules/qr.js';

	let { config }: ModuleProps<{ keep?: number; address?: string }> = $props();
	const keep = $derived(Number(config.keep) || 24);
	let drops = $state<Drop[]>([]);
	let phone = $state<string[]>([]);
	let now = $state(Date.now());
	let problem = $state('');
	let text = $state('');
	let progress = $state<number | null>(null);
	let over = $state(false);
	let showQr = $state(false);
	let picker = $state<HTMLInputElement>();

	async function load() {
		try {
			[{ drops, phone }, now] = [await listDrops(), Date.now()];
		} catch (e) {
			problem = (e as Error).message;
		}
	}
	$effect(() => {
		load();
		const t = setInterval(() => !document.hidden && load(), 10_000); // gro is the new-tab page: only shown tabs read
		return () => clearInterval(t);
	});

	async function send(files: FileList | File[] | null | undefined) {
		problem = '';
		for (const f of files ?? []) {
			progress = 0;
			try {
				await sendFile(f, 'desktop', keep, (p) => (progress = p));
			} catch (e) {
				problem = (e as Error).message;
			}
		}
		progress = null;
		load();
	}
	async function sendTyped() {
		if (!text.trim()) return;
		problem = '';
		try {
			await sendText(text, 'desktop', keep);
			text = '';
		} catch (e) {
			problem = (e as Error).message;
		}
		load();
	}
	// Pasting a picture or file (Ctrl+V on the tile) sends it; pasted text goes in the field as usual.
	function paste(e: ClipboardEvent) {
		const files = [...(e.clipboardData?.files ?? [])];
		if (files.length) {
			e.preventDefault();
			send(files);
		}
	}
	const url = $derived(phoneUrl(config.address ?? '', phone));
	const qr = $derived(showQr ? qrPath(url) : null);
	const app = getApp();
	const ink = $derived(qrInk(app ? [...paletteOf(app.look())] : []));
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (dropping files; the buttons and field do the same by keyboard) -->
<div class="room" class:over ondragover={(e) => { if (e.dataTransfer?.types.includes('Files')) (e.preventDefault(), (over = true)); }} ondragleave={() => (over = false)} ondrop={(e) => { e.preventDefault(); over = false; send(e.dataTransfer?.files); }} onpaste={paste}>
	{#if qr}
		<div class="qr">
			<svg viewBox="0 0 {qr.size} {qr.size}" role="img" aria-label="QR code for {url}" shape-rendering="crispEdges"><rect width={qr.size} height={qr.size} fill={ink.light} rx="1" /><path d={qr.d} fill={ink.dark} /></svg>
			<p>Point the phone's camera here, or open<br /><b>{url}</b></p>
			<button class="act" onclick={() => (showQr = false)}>Back to drops</button>
		</div>
	{:else}
		<div class="send">
			<input class="field" aria-label="Text to send" placeholder="Type or paste text…" bind:value={text} onkeydown={(e) => e.key === 'Enter' && sendTyped()} />
			<button class="act" onclick={sendTyped} disabled={!text.trim()}>Send</button>
			<button class="act" onclick={() => picker?.click()}>File…</button>
			<button class="act" onclick={() => (showQr = true)}>Phone</button>
			<input type="file" multiple hidden aria-label="Files to send" bind:this={picker} onchange={(e) => (send(e.currentTarget.files), (e.currentTarget.value = ''))} />
		</div>
		{#if progress != null}<div class="bar" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-label="Sending"><span style:width="{progress * 100}%"></span></div>{/if}
		{#if drops.length}
			<DropList {drops} {now} onchange={load} />
		{:else}
			<p class="note">Drop a file here, or send text. On the phone, open it with <b>Phone</b>.</p>
		{/if}
	{/if}
	{#if problem}<p class="note">{problem}</p>{/if}
</div>

<style>
	.room {
		height: 100%;
		overflow-y: auto;
		scrollbar-width: thin;
		display: flex;
		flex-direction: column;
		gap: 0.6em;
		border-radius: var(--radius-sm, 6px);
		font-size: calc(13px * var(--text-scale, 1));
	}

	/* A file held over the tile. */
	.room.over {
		outline: 2px dashed var(--tile-accent, currentColor);
		outline-offset: -2px;
	}

	.send {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4em;
	}

	.field {
		flex: 1 1 8em;
		min-width: 0;
		padding: 0.35em 0.8em;
		border: 0;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 10%, transparent);
		color: inherit;
		font: inherit;
	}

	.field::placeholder {
		color: var(--muted);
	}

	.field:focus {
		outline: 2px solid var(--tile-accent, currentColor);
	}

	.act {
		all: unset;
		flex: none;
		padding: 0.3em 0.8em;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 12%, transparent);
		font-size: 0.9em;
		cursor: pointer;
	}

	.act:hover,
	.act:focus-visible {
		background: color-mix(in srgb, currentColor 20%, transparent);
	}

	.act:disabled {
		opacity: 0.5;
		cursor: default;
	}

	.bar {
		height: 0.4em;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 12%, transparent);
		overflow: hidden;
	}

	.bar span {
		display: block;
		height: 100%;
		background: var(--tile-accent, currentColor);
	}

	/* The phone's way in: dark squares on a light plate from the palette, as QR handoff (qrInk). */
	.qr {
		display: grid;
		justify-items: center;
		gap: 0.6em;
		text-align: center;
	}

	.qr svg {
		width: min(100%, 14em);
		height: auto;
	}

	.qr p {
		margin: 0;
		font-size: 0.85em;
		color: var(--muted);
		word-break: break-all;
	}

	.qr b {
		color: inherit;
	}

	.note {
		margin: 0;
		font-size: 0.9em;
		color: var(--muted);
	}
</style>
