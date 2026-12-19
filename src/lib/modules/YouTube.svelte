<script lang="ts">
	// YouTube, drawn directly (owner's calls, 2026-10-14; rules in youtube.ts): the newest videos from the channels
	// set in Edit, newest first, as cards (thumbnail, title, channel and time) in as many columns as the tile is
	// wide. A click plays the video in a gro window; Play small plays it in a small player in the bottom right corner,
	// over the dashboard, which stays usable (owner, 2026-10-14); either carries on where the other was. ↗ opens it
	// on YouTube; × hides it for good (`hidden`). Shorts and live streams are left out. Scrolls inside the tile.
	import Empty from '#lib/modules/Empty.svelte';
	import { cardColumns } from '#lib/modules/cards.js';
	import ToBoard from '#lib/modules/ToBoard.svelte';
	import Icon from '#lib/Icon.svelte';
	import { untrack } from 'svelte';
	import Modal from '#lib/Modal.svelte';
	import { toBody } from '#lib/portal.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { short, viaGro } from '#lib/modules/feeds.js';
	import { embedUrl, feedUrl, hide, lengthText, merge, readChannels, readHidden, readVideos, REFRESH, watchUrl, type Video } from '#lib/modules/youtube.js';

	let { config, setValue, size }: ModuleProps<{ channels?: string; hidden?: string; textSize?: number }> = $props();
	const channels = $derived(readChannels(config.channels));
	const hidden = $derived(readHidden(config.hidden));
	let lists = $state<Video[][] | null>(null);
	let problem = $state('');
	let now = $state(Date.now());
	const videos = $derived(lists ? merge(lists, hidden) : null);
	// Each video's length on its thumbnail (owner, 2026-10-27), as gro's server finds them (slowly, then kept): asked
	// again every 30 seconds, five times at most, for the ones still on their way.
	let lens = $state<Record<string, number>>({});
	$effect(() => {
		const ids = videos?.map((v) => v.id) ?? [];
		if (!ids.length) return;
		let tries = 0;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const ask = async () => {
			const missing = ids.filter((id) => !(id in untrack(() => lens))); // its own answers do not start it again
			if (!missing.length) return;
			const got = await fetch(`/api/youtube?lengths=${missing.join(',')}`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
			lens = { ...untrack(() => lens), ...got };
			if (++tries < 5 && missing.some((id) => !(id in got))) timer = setTimeout(ask, 30_000);
		};
		ask();
		return () => clearTimeout(timer);
	});
	let playing = $state<{ video: Video; small: boolean; start: number } | null>(null);
	let modal = $state<Modal>();
	let from: HTMLElement | undefined;
	/** Where the player is, in seconds, how long the video is, its sound, and whether it plays (1), as it reports it
	 * (YouTube's player messages); gro's bar under the video shows and sets them. */
	let at = $state(0);
	let length = $state(0);
	let volume = $state(100);
	let muted = $state(false);
	let playerState = $state(-1);
	let full = $state(false);
	$effect(() => {
		const heard = (e: MessageEvent) => {
			if (!e.origin.endsWith('youtube-nocookie.com') || typeof e.data !== 'string') return;
			try {
				const info = JSON.parse(e.data)?.info;
				if (typeof info?.currentTime === 'number') at = info.currentTime;
				if (typeof info?.playerState === 'number') playerState = info.playerState;
				if (typeof info?.duration === 'number' && info.duration > 0) length = info.duration;
				if (typeof info?.volume === 'number') volume = info.volume;
				if (typeof info?.muted === 'boolean') muted = info.muted;
			} catch {
				// not the player's
			}
		};
		addEventListener('message', heard);
		return () => removeEventListener('message', heard);
	});
	/** A command to the player whose bar `el` is in. */
	const tell = (el: Element, func: string, args: unknown[] = []) =>
		el.closest('.yt')?.querySelector('iframe')?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
	function playPause(el: Element) {
		tell(el, playerState === 1 ? 'pauseVideo' : 'playVideo');
		playerState = playerState === 1 ? 2 : 1; // until the player says otherwise
	}
	function setVolume(el: Element, v: number) {
		volume = v;
		if (muted && v > 0) (tell(el, 'unMute'), (muted = false));
		tell(el, 'setVolume', [v]);
	}
	function toggleMute(el: Element) {
		tell(el, muted ? 'unMute' : 'mute');
		muted = !muted;
	}
	function seek(el: Element, s: number) {
		at = s;
		tell(el, 'seekTo', [s, true]);
	}
	function fullscreen(el: Element) {
		if (document.fullscreenElement) void document.exitFullscreen();
		else void el.closest('.yt')?.requestFullscreen();
	}
	/** Ask the player to report where it is. */
	const listen = (e: Event) => (e.currentTarget as HTMLIFrameElement).contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1 }), '*');

	$effect(() => {
		const list = channels;
		[lists, problem] = [null, ''];
		if (!list.length) return;
		const load = async () => {
			const got = await Promise.allSettled(list.map(async (c) => readVideos(await viaGro(feedUrl(c.id)), c.name)));
			lists = got.map((g) => (g.status === 'fulfilled' ? g.value : []));
			const failed = got.find((g): g is PromiseRejectedResult => g.status === 'rejected');
			problem = failed && !lists.flat().length ? String(failed.reason?.message ?? failed.reason) : '';
			now = Date.now();
		};
		load();
		const timer = setInterval(load, REFRESH);
		const clock = setInterval(() => (now = Date.now()), 60_000);
		return () => (clearInterval(timer), clearInterval(clock));
	});

	// The small player is dragged by its title bar (owner, 2026-10-14) and stays where it was let go, in this browser.
	// Kept as distances from the right and bottom edges, so it stays by its corner when the window changes size.
	const SPOT = 'gro-small-player';
	let spot = $state<{ right: number; bottom: number }>(
		(() => {
			try {
				return { right: 16, bottom: 16, ...JSON.parse(localStorage.getItem(SPOT) ?? '{}') };
			} catch {
				return { right: 16, bottom: 16 };
			}
		})()
	);
	let dragging = $state(false);
	let vw = $state(innerWidth);
	let vh = $state(innerHeight);
	function drag(e: PointerEvent) {
		if ((e.target as Element).closest('button, a') || e.button !== 0) return;
		const bar = e.currentTarget as HTMLElement;
		const box = bar.parentElement!.getBoundingClientRect();
		const [x, y, from] = [e.clientX, e.clientY, { ...spot }];
		const clamp = (n: number, max: number) => Math.max(8, Math.min(n, max - 8));
		const move = (m: PointerEvent) => (spot = { right: clamp(from.right - (m.clientX - x), innerWidth - box.width), bottom: clamp(from.bottom - (m.clientY - y), innerHeight - box.height) });
		const up = () => {
			dragging = false;
			bar.removeEventListener('pointermove', move);
			try {
				localStorage.setItem(SPOT, JSON.stringify(spot));
			} catch {
				// a private window: it starts in the corner next time
			}
		};
		bar.setPointerCapture(e.pointerId);
		dragging = true;
		bar.addEventListener('pointermove', move);
		bar.addEventListener('lostpointercapture', up, { once: true });
	}

	// Space in the big player pauses and plays (owner, 2026-10-27): it pressed the window's focused close button before.
	// Kept from the window's buttons and sent to the player; inside the player itself, YouTube's own Space works.
	function space(e: KeyboardEvent) {
		if (e.key !== ' ' || !playing || playing.small) return;
		if ((e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]')) return;
		const frame = modal?.element()?.querySelector('iframe');
		if (!frame) return;
		e.preventDefault();
		e.stopPropagation();
		if (e.type !== 'keydown' || e.repeat) return;
		frame.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: playerState === 1 ? 'pauseVideo' : 'playVideo', args: [] }), '*');
		playerState = playerState === 1 ? 2 : 1; // until the player says otherwise
	}

	function play(video: Video, e: MouseEvent) {
		from = e.currentTarget as HTMLElement;
		at = 0;
		playerState = 1; // it starts playing by itself
		playing = { video, small: false, start: 0 };
		modal?.open();
	}
	function playSmall(video: Video) {
		at = 0;
		playing = { video, small: true, start: 0 };
		modal?.close();
	}
	/** Big to small or back, from where it was. */
	function swap(small: boolean) {
		if (!playing) return;
		playing = { ...playing, small, start: at };
		if (small) modal?.close();
		else modal?.open();
	}
</script>

<div class="room" style:--size="{config.textSize ?? 13}px" style:--cols={cardColumns(size.w)}>
	{#if !channels.length}
		<Empty icon="video" text="Add a channel in Edit." />
	{:else if videos && !videos.length}
		<p class="note">{problem || 'No new videos.'}</p>
	{:else if videos}
		<ol class="videos" aria-label="Videos">
			{#each videos as v (v.id)}
				<li class="video">
					<button class="thumb" aria-label="Play {v.title}" title={v.title} onclick={(e) => play(v, e)}>
						<img src="/api/youtube?video={v.id}" alt="" loading="lazy" onerror={(e) => e.currentTarget.remove()} />
						<span class="play"><Icon name="play" /></span>
						{#if lengthText(lens[v.id])}<span class="length" aria-label="{lengthText(lens[v.id])} long">{lengthText(lens[v.id])}</span>{/if}
					</button>
					<span class="tools">
						<ToBoard round url={watchUrl(v.id)} title={v.title} picture="/api/youtube?video={v.id}" about={v.channel} />
						<button class="tool" aria-label="Play {v.title} small" title="Play small" onclick={() => playSmall(v)}><Icon name="pip" /></button>
						<a class="tool" href={watchUrl(v.id)} target="_blank" rel="noreferrer" aria-label="Open {v.title} on YouTube" title="Open on YouTube"><Icon name="external" /></a>
						<button class="tool" aria-label="Hide {v.title}" title="Hide this video" onclick={() => setValue?.('hidden', JSON.stringify(hide(hidden, v.id)))}><Icon name="x" /></button>
					</span>
					<span class="title">{v.title}</span>
					<span class="meta"><span class="channel">{v.channel}</span>{#if v.time}<time datetime={new Date(v.time).toISOString()}>{short(v.time, now)}</time>{/if}</span>
				</li>
			{/each}
		</ol>
	{/if}
</div>

<div use:toBody>
	<Modal bind:this={modal} title={playing?.video.title ?? 'YouTube'} tile={() => from?.getBoundingClientRect()} onclosed={() => playing && !playing.small && (playing = null)}>
		{#snippet actions()}
			{#if playing}
				<ToBoard url={watchUrl(playing.video.id)} title={playing.video.title} picture="/api/youtube?video={playing.video.id}" about={playing.video.channel} />
				<button class="btn small ghost" onclick={() => swap(true)}><Icon name="pip" />Play small</button>
				<a class="btn small ghost" href={watchUrl(playing.video.id)} target="_blank" rel="noreferrer" onclick={() => modal?.close()}><Icon name="external" />Open on YouTube</a>
			{/if}
		{/snippet}
		{#if playing && !playing.small}
			<div class="player">{@render frame(playing.video, playing.start)}</div>
		{/if}
	</Modal>
</div>

{#snippet frame(v: Video, start: number)}
	<!-- The video, then gro's bar laid out as youtube.com's: the line to seek on top; play, sound and time on the left,
	     fullscreen on the right (owner, 2026-11-24). -->
	<div class="yt">
		<iframe src={embedUrl(v.id, start, location.origin)} title={v.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" onload={listen}></iframe>
		<div class="controls">
			<input class="seek" type="range" min="0" max={Math.max(1, length)} step="0.1" value={at} aria-label="Where in the video" style:--done="{length ? (at / length) * 100 : 0}%" oninput={(e) => seek(e.currentTarget, +e.currentTarget.value)} />
			<div class="buttons">
				<button class="ctl" aria-label={playerState === 1 ? 'Pause' : 'Play'} title={playerState === 1 ? 'Pause (Space)' : 'Play (Space)'} onclick={(e) => playPause(e.currentTarget)}><Icon name={playerState === 1 ? 'pause' : 'play'} /></button>
				<span class="sound">
					<button class="ctl" aria-label={muted ? 'Sound on' : 'Mute'} title={muted ? 'Sound on' : 'Mute'} onclick={(e) => toggleMute(e.currentTarget)}><Icon name={muted || !volume ? 'muted' : 'volume'} /></button>
					<input class="level" type="range" min="0" max="100" step="1" value={muted ? 0 : volume} aria-label="Volume" style:--done="{muted ? 0 : volume}%" oninput={(e) => setVolume(e.currentTarget, +e.currentTarget.value)} />
				</span>
				<span class="time">{lengthText(Math.floor(at)) || '0:00'} / {lengthText(Math.floor(length)) || '0:00'}</span>
				<button class="ctl end" aria-label={full ? 'Leave fullscreen' : 'Fullscreen'} title={full ? 'Leave fullscreen' : 'Fullscreen'} onclick={(e) => fullscreen(e.currentTarget)}><Icon name={full ? 'minimize' : 'maximize'} /></button>
			</div>
		</div>
	</div>
{/snippet}

<svelte:document onfullscreenchange={() => (full = !!document.fullscreenElement?.classList.contains('yt'))} />

<svelte:window bind:innerWidth={vw} bind:innerHeight={vh} onkeydowncapture={space} onkeyupcapture={space} />

<!-- Play small: a small player in the bottom right corner, not a window, so the dashboard stays usable. -->
{#if playing?.small}
	<div use:toBody class="mini panel" class:dragging role="region" aria-label="Small player" style:right="{Math.min(spot.right, vw - 120)}px" style:bottom="{Math.min(spot.bottom, vh - 80)}px">
		<!-- svelte-ignore a11y_no_static_element_interactions (dragging only moves it; its buttons work by keyboard) -->
		<div class="bar" onpointerdown={drag} title="Drag to move">
			<span class="name" title={playing.video.title}>{playing.video.title}</span>
			<button class="btn small ghost icon" aria-label="Play big" title="Play big" onclick={() => swap(false)}><Icon name="maximize" /></button>
			<a class="btn small ghost icon" href={watchUrl(playing.video.id)} target="_blank" rel="noreferrer" aria-label="Open on YouTube" title="Open on YouTube" onclick={() => (playing = null)}><Icon name="external" /></a>
			<button class="btn small ghost icon" aria-label="Close the small player" title="Close" onclick={() => (playing = null)}><Icon name="x" /></button>
		</div>
		<div class="screen">{@render frame(playing.video, playing.start)}</div>
	</div>
{/if}

<style>
	.room {
		height: 100%;
		overflow-y: auto;
		scrollbar-width: thin;
		font-size: calc(var(--size) * var(--text-scale, 1));
	}

	/* As many columns as fit at 12em each, at least one. */
	.videos {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(max(min(10em, 100%), calc((100% - (var(--cols) - 1) * 0.6em) / var(--cols) - 0.5px)), 1fr)); /* cards.ts */
		gap: 0.8em 0.6em;
	}

	.video {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.35em;
		min-width: 0;
	}

	/* The thumbnail; a shade a step off the tile until (or if never) the picture comes. */
	.thumb {
		all: unset;
		position: relative;
		aspect-ratio: 16 / 9;
		border-radius: var(--radius-sm, 6px);
		overflow: hidden;
		background: color-mix(in srgb, currentColor 9%, transparent);
		cursor: pointer;
	}

	.thumb:focus-visible {
		outline: 2px solid var(--tile-accent, currentColor);
		outline-offset: 2px;
	}

	.thumb img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.play {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		opacity: 0;
		transition: opacity 120ms ease-out;
	}

	.play :global(.i) {
		width: 2.4em;
		height: 2.4em;
		padding: 0.5em;
		box-sizing: border-box;
		border-radius: 50%;
		color: var(--on-accent, var(--base));
		background: color-mix(in srgb, var(--tile-accent, var(--accent)) 85%, transparent);
		fill: currentColor;
	}

	.thumb:hover .play,
	.thumb:focus-visible .play,
	.thumb:not(:has(img)) .play {
		opacity: 1;
	}

	/* Open on YouTube and Hide, on the thumbnail's corner: shown on hover or keyboard focus. */
	/* The length, in the thumbnail's bottom right corner, as on YouTube. */
	.length {
		position: absolute;
		right: 0.35em;
		bottom: 0.35em;
		padding: 0.05em 0.4em;
		border-radius: 4px;
		font-size: 0.8em;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--text);
		background: color-mix(in srgb, var(--base) 80%, transparent);
	}

	.tools {
		position: absolute;
		top: 0.35em;
		right: 0.35em;
		display: flex;
		gap: 0.3em;
		opacity: 0;
		transition: opacity 120ms ease-out;
	}

	.video:hover .tools,
	.video:focus-within .tools {
		opacity: 1;
	}

	@media (hover: none) {
		.tools {
			opacity: 1;
		}
	}

	.tool {
		all: unset;
		display: grid;
		place-items: center;
		width: 1.9em;
		height: 1.9em;
		border-radius: 50%;
		color: var(--text);
		background: color-mix(in srgb, var(--base) 75%, transparent);
		cursor: pointer;
	}

	.tool :global(.i) {
		width: 1.05em;
		height: 1.05em;
	}

	.tool:hover,
	.tool:focus-visible {
		background: var(--base);
		outline: 2px solid var(--tile-accent, currentColor);
	}

	.title {
		font-weight: 500;
		line-height: 1.3;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}

	.meta {
		display: flex;
		gap: 0.5em;
		font-size: 0.8em;
		color: var(--muted);
	}

	.channel {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.meta time {
		margin-left: auto;
		flex: none;
		font-variant-numeric: tabular-nums;
	}

	/* The player: as wide as the window, 16:9, never taller than the screen allows. */
	.player {
		width: min(100%, calc((80dvh - 160px) * 16 / 9)); /* the video and its bar inside the window */
		margin: 0 auto;
		border-radius: var(--radius-sm);
		overflow: hidden;
	}

	/* The video and gro's bar under it. */
	.yt {
		height: 100%;
		display: flex;
		flex-direction: column;
	}

	.yt iframe {
		flex: none;
		aspect-ratio: 16 / 9;
		width: 100%;
		border: 0;
		display: block;
	}

	.controls {
		flex: none;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 4px 10px 6px;
		background: var(--panel);
		color: var(--text);
		font-size: calc(13px * var(--text-scale, 1));
	}

	/* The two lines: what has played in the Accent, the rest faint, a dot to drag (as youtube.com's). */
	.seek,
	.level {
		appearance: none;
		height: 14px;
		margin: 0;
		background: transparent;
		cursor: pointer;
	}

	.seek {
		width: 100%;
	}

	.level {
		width: 0;
		opacity: 0;
		transition:
			width 0.15s,
			opacity 0.15s;
	}

	/* The volume line slides out when the sound button or the line is pointed at, as on youtube.com. */
	.sound:hover .level,
	.sound:focus-within .level {
		width: 70px;
		opacity: 1;
	}

	.seek::-webkit-slider-runnable-track,
	.level::-webkit-slider-runnable-track {
		height: 4px;
		border-radius: 2px;
		background: linear-gradient(to right, var(--accent) var(--done), color-mix(in srgb, currentColor 25%, transparent) var(--done));
	}

	.seek::-moz-range-track,
	.level::-moz-range-track {
		height: 4px;
		border-radius: 2px;
		background: linear-gradient(to right, var(--accent) var(--done), color-mix(in srgb, currentColor 25%, transparent) var(--done));
	}

	.seek::-webkit-slider-thumb,
	.level::-webkit-slider-thumb {
		appearance: none;
		width: 12px;
		height: 12px;
		margin-top: -4px;
		border-radius: 50%;
		background: var(--accent);
	}

	.seek::-moz-range-thumb,
	.level::-moz-range-thumb {
		width: 12px;
		height: 12px;
		border: 0;
		border-radius: 50%;
		background: var(--accent);
	}

	.buttons {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.ctl {
		all: unset;
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}

	.ctl:hover,
	.ctl:focus-visible {
		background: color-mix(in srgb, currentColor 12%, transparent);
	}

	.ctl :global(svg.i) {
		width: 20px;
		height: 20px;
	}

	.sound {
		display: flex;
		align-items: center;
	}

	.time {
		margin-left: 8px;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.end {
		margin-left: auto;
	}

	/* Fullscreen: the video fills the screen, the bar along its bottom. */
	.yt:fullscreen iframe {
		flex: 1;
		min-height: 0;
		aspect-ratio: auto;
	}

	.mini {
		position: fixed;
		z-index: 50;
		width: min(380px, calc(100vw - 32px));
		padding: 6px;
		box-sizing: border-box;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 4px;
		font-size: calc(13px * var(--text-scale, 1));
	}

	.bar {
		display: flex;
		align-items: center;
		gap: 2px;
		padding-left: 6px;
		cursor: grab;
		touch-action: none;
		user-select: none;
	}

	.dragging .bar {
		cursor: grabbing;
	}

	/* While dragging, the player must not catch the pointer. */
	.dragging iframe {
		pointer-events: none;
	}

	.bar .name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 600;
	}

	.screen {
		border-radius: var(--radius-sm);
		overflow: hidden;
	}



	.note {
		height: 100%;
		margin: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.5em;
		text-align: center;
		color: var(--muted);
	}

	.note :global(.i) {
		width: 22px;
		height: 22px;
	}

	@media (prefers-reduced-motion: reduce) {
		.play,
		.tools {
			transition: none;
		}
	}
</style>
