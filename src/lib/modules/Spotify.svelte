<script lang="ts">
	// Spotify, drawn directly (owner's calls, 2026-10-16; rules in spotify.ts, gro's side src/lib/server/spotify.ts):
	// what plays on the owner's Spotify on any device (cover, song, artists, a progress bar, the device), previous,
	// play/pause and next, the device's volume, and the last 10 playlists or albums played from as cards (a click
	// plays one). Asked every 5 seconds while the tab shows; the bar moves on between. Before it is set up: what to
	// do next, the Redirect URI to give Spotify, and Log in to Spotify (or the pasted address, see PASTE_REDIRECT).
	import Icon from '#lib/Icon.svelte';
	import { copyText } from '#lib/copy.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { iconColourOn } from '#lib/theme.js';
	import { clock, coverUrl, type NowPlaying, type Recent } from '#lib/modules/spotify.js';

	let { config, size, tile }: ModuleProps<{ recent?: boolean; textSize?: number }> = $props();
	/** 1 × 1 (owner, 2026-10-16): the cover, with play/pause on it. */
	const tiny = $derived(size.w <= 2 && size.h <= 2);

	type Status = { clientId: boolean; connected: boolean; redirect: string; paste: boolean };
	let status = $state<Status | null>(null);
	let now = $state<NowPlaying | null>(null);
	let recent = $state<Recent[]>([]);
	let problem = $state('');
	let busy = $state(false);
	let pasted = $state('');
	let copied = $state(false);
	/** When `now` was read, so the bar can move on between reads. */
	let readAt = $state(Date.now());
	let tick = $state(Date.now());

	const answer = async (res: Response) => (res.ok ? res.json() : Promise.reject(new Error((await res.json().catch(() => null))?.message ?? 'Spotify could not be reached.')));
	async function loadStatus() {
		status = await fetch(`/api/spotify?status&origin=${encodeURIComponent(location.origin)}`).then(answer).catch(() => null);
	}
	async function loadNow() {
		try {
			now = await fetch('/api/spotify?now').then(answer);
			readAt = Date.now();
			problem = '';
		} catch (e) {
			problem = (e as Error).message;
		}
	}
	async function loadRecent() {
		recent = await fetch('/api/spotify?recent').then(answer).catch(() => []);
	}
	$effect(() => void loadStatus());
	$effect(() => {
		if (!status?.connected) return;
		loadNow();
		if (config.recent !== false) loadRecent();
		const every = setInterval(() => !document.hidden && loadNow(), 5000);
		const bar = setInterval(() => (tick = Date.now()), 1000);
		const back = () => !document.hidden && loadNow();
		document.addEventListener('visibilitychange', back);
		return () => (clearInterval(every), clearInterval(bar), document.removeEventListener('visibilitychange', back));
	});

	const progress = $derived(now ? Math.min(now.duration, now.progress + (now.playing ? tick - readAt : 0)) : 0);

	async function act(body: Record<string, unknown>) {
		busy = true;
		try {
			await fetch('/api/spotify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(answer);
			problem = '';
			if (body.do === 'play' || body.do === 'pause') now = now && { ...now, playing: body.do === 'play', progress };
			readAt = Date.now();
			setTimeout(loadNow, 600); // Spotify takes a moment to change
			if (body.uri) setTimeout(loadRecent, 1500);
		} catch (e) {
			problem = (e as Error).message;
		}
		busy = false;
	}

	async function logIn() {
		try {
			const { url } = await fetch('/api/spotify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ login: true, origin: location.origin }) }).then(answer);
			window.open(url, '_blank', 'noopener');
			// Back from Spotify's tab: look again.
			const look = () => !document.hidden && (loadStatus(), document.removeEventListener('visibilitychange', look));
			document.addEventListener('visibilitychange', look);
		} catch (e) {
			problem = (e as Error).message;
		}
	}
	async function paste() {
		try {
			await fetch('/api/spotify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ paste: pasted }) }).then(answer);
			pasted = '';
			problem = '';
			loadStatus();
		} catch (e) {
			problem = (e as Error).message;
		}
	}
	async function copyRedirect() {
		copied = await copyText(status?.redirect ?? '');
		setTimeout(() => (copied = false), 1500);
	}
	/** A picture that does not come: the shade behind it shows instead of a broken picture. */
	const gone = (e: Event) => (e.currentTarget as HTMLElement).remove();
</script>

<div class="room" style:--size="{config.textSize ?? 13}px" style:--on-tile-accent={tile ? iconColourOn(tile.accent) : undefined}>
	{#if !status}
		<p class="note"><Icon name="play" />Spotify</p>
	{:else if !status.connected && tiny}
		<p class="note" title="Make the tile bigger to set Spotify up"><Icon name="play" />Set up</p>
	{:else if !status.connected}
		<!-- Setting up: one step at a time, the Redirect URI to copy, then the login. -->
		<div class="setup">
			<h4>Spotify</h4>
			{#if !status.clientId}
				<p>First make an app at Spotify for Developers and add its Client ID in Settings → Connections (the steps are in this tile's Edit). Give Spotify this Redirect URI:</p>
			{:else}
				<p>Your app's Redirect URI at Spotify must be exactly:</p>
			{/if}
			<div class="redirect">
				<code>{status.redirect}</code>
				<button class="small-btn" onclick={copyRedirect}>{copied ? 'Copied' : 'Copy'}</button>
			</div>
			{#if status.clientId}
				<button class="go" onclick={logIn}><Icon name="play" />Log in to Spotify</button>
				{#if status.paste}
					<p class="hint">gro is not at https or 127.0.0.1, so Spotify cannot send you back to it. After you Agree, Spotify shows a page that does not load: copy its whole address and paste it here.</p>
					<form class="paste" onsubmit={(e) => (e.preventDefault(), paste())}>
						<input class="input" aria-label="Address from Spotify" placeholder="http://127.0.0.1:8888/callback?code=…" bind:value={pasted} />
						<button class="small-btn" disabled={!pasted.trim()}>Done</button>
					</form>
				{/if}
			{/if}
			{#if problem}<p class="problem" role="alert">{problem}</p>{/if}
		</div>
	{:else if tiny}
		<div class="mini" title={now ? `${now.title} · ${now.artists}` : 'Nothing is playing'}>
			{#if now && coverUrl(now.cover)}<img onerror={gone} src={coverUrl(now.cover)} alt="" />{/if}
			<button class="ctl main" aria-label={now?.playing ? 'Pause' : 'Play'} title={problem || (now?.playing ? 'Pause' : 'Play')} disabled={busy} onclick={() => act({ do: now?.playing ? 'pause' : 'play' })}><Icon name={now?.playing ? 'pause' : 'play'} /></button>
		</div>
	{:else}
		<section class="player" aria-label="Now playing">
			{#if now}
				<a class="cover" href={now.url || undefined} target="_blank" rel="noreferrer" title="Open in Spotify">{#if coverUrl(now.cover)}<img onerror={gone} src={coverUrl(now.cover)} alt="" />{/if}</a>
				<div class="what">
					<b class="title">{now.title}</b>
					<span class="artists">{now.artists}</span>
					{#if now.device}<span class="device">{now.device}</span>{/if}
				</div>
				<div class="bar" role="progressbar" aria-label="How far into the song" aria-valuemin="0" aria-valuemax={now.duration} aria-valuenow={progress}>
					<span class="time">{clock(progress)}</span>
					<span class="track-line"><i style:width="{now.duration ? (progress / now.duration) * 100 : 0}%"></i></span>
					<span class="time">{clock(now.duration)}</span>
				</div>
				<div class="controls">
					<button class="ctl" aria-label="Previous" title="Previous" disabled={busy} onclick={() => act({ do: 'previous' })}><Icon name="previous" /></button>
					<button class="ctl main" aria-label={now.playing ? 'Pause' : 'Play'} title={now.playing ? 'Pause' : 'Play'} disabled={busy} onclick={() => act({ do: now?.playing ? 'pause' : 'play' })}><Icon name={now.playing ? 'pause' : 'play'} /></button>
					<button class="ctl" aria-label="Next" title="Next" disabled={busy} onclick={() => act({ do: 'next' })}><Icon name="next" /></button>
				</div>
				{#if now.volume !== null}
					<label class="volume"><span>Volume</span>
						<input type="range" min="0" max="100" step="5" aria-label="Volume" value={now.volume} onchange={(e) => act({ do: 'volume', volume: +e.currentTarget.value })} />
					</label>
				{/if}
			{:else}
				<p class="idle">Nothing is playing. Start Spotify on a device, or pick a playlist below.</p>
			{/if}
			{#if problem}<p class="problem" role="alert">{problem}</p>{/if}
		</section>
		{#if config.recent !== false && recent.length}
			<section class="recent" aria-label="Recently played">
				<h4>Recently played</h4>
				<ol class="cards">
					{#each recent as r (r.uri)}
						<li>
							<button class="card" title="Play {r.name}" aria-label="Play {r.name}" disabled={busy} onclick={() => act({ do: 'play', uri: r.uri })}>
								<span class="art">{#if coverUrl(r.image)}<img onerror={gone} src={coverUrl(r.image)} alt="" loading="lazy" />{/if}</span>
								<span class="name">{r.name}</span>
							</button>
						</li>
					{/each}
				</ol>
			</section>
		{/if}
	{/if}
</div>

<style>
	.room {
		height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
		display: grid;
		align-content: start;
		gap: 12px;
		font-size: calc(var(--size) * var(--text-scale, 1));
		container-type: inline-size;
	}

	h4 {
		margin: 0;
		font-size: 0.72em;
		font-weight: 500;
		text-transform: uppercase;
		letter-spacing: 0.09em;
		color: var(--tile-accent, currentColor);
	}

	.note {
		height: 100%;
		margin: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 6px;
		color: var(--muted);
	}

	.note :global(svg.i) {
		width: 22px;
		height: 22px;
	}

	/* Setting up. */
	.setup {
		display: grid;
		gap: 10px;
		line-height: 1.45;
	}

	.setup p {
		margin: 0;
	}

	.redirect {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 6px 6px 6px 10px;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 8%, transparent);
	}

	.redirect code {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
		font-size: 0.9em;
	}

	.go,
	.small-btn,
	.ctl,
	.card,
	.cover {
		all: unset;
		box-sizing: border-box;
		cursor: pointer;
	}

	.go {
		justify-self: start;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 8px 16px;
		border-radius: 999px;
		background: var(--tile-accent, currentColor);
		color: var(--on-tile-accent, inherit);
		font-weight: 700;
	}

	.small-btn {
		flex: none;
		padding: 4px 10px;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 12%, transparent);
		font-weight: 600;
		font-size: 0.9em;
	}

	.small-btn:disabled {
		opacity: 0.45;
		cursor: default;
	}

	.paste {
		display: flex;
		gap: 6px;
	}

	.paste .input {
		flex: 1;
		min-width: 0;
	}

	.hint,
	.idle {
		color: var(--muted);
		font-size: 0.92em;
	}

	.problem {
		margin: 0;
		font-size: 0.92em;
		color: var(--muted);
	}

	/* Now playing: the cover beside the song, then the bar, the controls and the volume. */
	.player {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 10px 12px;
	}

	.cover {
		width: clamp(3.5em, 30cqi, 7em);
		aspect-ratio: 1;
		border-radius: var(--radius-sm, 6px);
		overflow: hidden;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.cover img,
	.art img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.what {
		min-width: 0;
		display: grid;
		gap: 3px;
	}

	.title {
		font-size: 1.15em;
		line-height: 1.25;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.artists,
	.device {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.device {
		font-size: 0.85em;
		color: var(--muted);
	}

	.bar,
	.controls,
	.volume,
	.idle,
	.player .problem {
		grid-column: 1 / -1;
	}

	.bar {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 8px;
		font-size: 0.8em;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	.track-line {
		height: 4px;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 15%, transparent);
		overflow: hidden;
	}

	.track-line i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--tile-accent, currentColor);
		transition: width 1s linear;
	}

	.controls {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 14px;
	}

	.ctl {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 50%;
		background: color-mix(in srgb, currentColor 10%, transparent);
		transition: background 120ms ease-out, transform 120ms ease-out;
	}

	.ctl.main {
		width: 48px;
		height: 48px;
		background: var(--tile-accent, currentColor);
		color: var(--on-tile-accent, inherit);
	}

	.ctl :global(svg.i) {
		width: 18px;
		height: 18px;
		fill: currentColor;
	}

	.ctl:hover:not(:disabled) {
		transform: scale(1.06);
	}

	.ctl:disabled {
		opacity: 0.6;
		cursor: default;
	}

	.volume {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 10px;
		font-size: 0.85em;
		color: var(--muted);
	}

	.volume input {
		width: 100%;
		min-width: 0;
		margin: 0;
		accent-color: var(--tile-accent, currentColor);
	}

	/* The last playlists: small covers, as many to a row as fit at 6.5em each. */
	.recent {
		display: grid;
		gap: 8px;
	}

	.cards {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(6.5em, 100%), 1fr));
		gap: 8px;
	}

	.card {
		width: 100%;
		display: grid;
		gap: 6px;
		padding: 6px;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
		transition: background 120ms ease-out;
	}

	.card:hover:not(:disabled) {
		background: color-mix(in srgb, currentColor 13%, transparent);
	}

	.art {
		aspect-ratio: 1;
		border-radius: 4px;
		overflow: hidden;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.name {
		font-size: 0.9em;
		line-height: 1.3;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.go:focus-visible,
	.small-btn:focus-visible,
	.ctl:focus-visible,
	.card:focus-visible,
	.cover:focus-visible {
		outline: 2px solid var(--tile-accent, currentColor);
		outline-offset: 2px;
	}

	@media (prefers-reduced-motion: reduce) {
		.track-line i,
		.ctl,
		.card {
			transition: none;
		}
	}

	/* 1 × 1: the cover as the whole tile, play/pause in its middle. */
	.room:has(.mini) {
		align-content: stretch;
	}

	.mini {
		position: relative;
		height: 100%;
		display: grid;
		place-items: center;
		border-radius: var(--radius-sm, 6px);
		overflow: hidden;
		background: color-mix(in srgb, currentColor 8%, transparent);
	}

	.mini img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.mini .ctl.main {
		position: relative;
		width: 44%;
		height: auto;
		aspect-ratio: 1;
		max-width: 52px;
	}
</style>
