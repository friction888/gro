<script lang="ts">
	// Timer, drawn directly (owner's calls, 2026-10-03; rules in countdown.ts; Countdown is its own module).
	// The length is typed on the tile (click the numbers: 10, 1:30 or 1:00:00), then Start; the time left
	// counts down inside a ring that slowly fills; at the end one soft chime (made here, no sound file) and the
	// ring breathes until Stop. The end is saved, so every open gro tab shows the same timer; only one of them
	// chimes: the tab that started it, or, if that one was closed, the first to get there.
	// Everything is sized from the tile's inner space (container units), so the ring never reaches past it.
	// Shape (owner's call, 2026-10-04): Circle, or Square, a rounded frame along the inner space, whatever its
	// shape; both fill clockwise from the top middle.
	import { paint } from '#lib/modules/paint.js';
	import Icon from '#lib/Icon.svelte';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { clockText, parseLength } from '#lib/modules/countdown.js';

	type TimerConfig = {
		title?: string;
		seconds?: number;
		/** Before 2026-10-03: the length in minutes, set with a slider in Edit. */
		minutes?: number;
		shape?: string;
		sound?: boolean;
		locale?: string;
		ringColour?: string;
		endsAt?: number;
	};
	let { config, setValue, tile }: ModuleProps<TimerConfig> = $props();

	const sv = $derived(config.locale === 'sv-SE');
	const colour = $derived(paint(config.ringColour, 'var(--tile-accent, currentColor)', tile?.roles));

	// ---- Timer ----
	// The length typed here wins at once (the saved one comes back a moment later).
	let chosen = $state<number | null>(null);
	const length = $derived(Math.max(1, chosen ?? config.seconds ?? (config.minutes ?? 10) * 60) * 1000);
	// Stop in one tab stops it in every gro tab at once (2026-10-27), sound and all: a message to the others, who treat
	// that end as stopped until the saved dashboard catches up.
	let silenced = $state(0);
	const endsAt = $derived(config.endsAt && config.endsAt !== silenced ? config.endsAt : 0);
	let others: BroadcastChannel | undefined;
	$effect(() => {
		if (typeof BroadcastChannel === 'undefined') return;
		others = new BroadcastChannel('gro-timer');
		others.onmessage = (e) => {
			if (typeof e.data?.stopped !== 'number') return;
			silenced = e.data.stopped;
			playing?.close().catch(() => {});
			playing = undefined;
		};
		return () => others?.close();
	});
	let now = $state(Date.now());
	const running = $derived(endsAt > now);
	const done = $derived(endsAt > 0 && endsAt <= now);
	const left = $derived(running ? endsAt - now : done ? 0 : length);
	const filled = $derived(running ? Math.min(100, Math.max(0, (1 - left / length) * 100)) : done ? 100 : 0);

	// Square: a frame along the inner space, measured; its corners follow the tile's, a little tighter.
	let w = $state(0);
	let h = $state(0);
	const square = $derived(config.shape === 'square');
	const sw = $derived(Math.max(3, Math.min(w, h) * 0.045));
	const rx = $derived(Math.max(2, Math.min((tile?.radii[0] ?? 12) * 0.7, Math.min(w, h) / 2 - sw)));
	// The frame's path starts at its top-left corner; the fill starts at the top middle instead.
	const perimeter = $derived(2 * (w - sw) + 2 * (h - sw) - (8 - 2 * Math.PI) * rx);
	const startAt = $derived(perimeter > 0 ? ((w / 2 - sw / 2 - rx) / perimeter) * 100 : 0);

	// Ticks while it runs; the end itself is one timer of its own, which a hidden tab still keeps on time.
	$effect(() => {
		if (!endsAt) return;
		now = Date.now();
		const tick = setInterval(() => (now = Date.now()), 250);
		const end = setTimeout(() => (now = Date.now()), Math.max(0, endsAt - Date.now()));
		return () => (clearInterval(tick), clearTimeout(end));
	});

	// The length, typed on the tile. Anything that is not a length puts back what was there.
	let typed = $state('');
	function setLength(text: string) {
		const secs = parseLength(text);
		if (secs && secs * 1000 !== length) ((chosen = secs), setValue?.('seconds', secs));
		typed = '';
	}

	let startedHere = false;
	let release: (() => void) | undefined;
	const lockName = (at: number) => `gro-timer-${at}`;
	function start() {
		if (typed) setLength(typed);
		const at = Date.now() + length;
		startedHere = true;
		// Held while this tab looks after the timer, so other tabs know it will chime here.
		navigator.locks?.request(lockName(at), () => new Promise<void>((r) => (release = r)));
		setValue?.('endsAt', at);
	}
	function stop() {
		if (endsAt) others?.postMessage({ stopped: endsAt });
		playing?.close().catch(() => {});
		playing = undefined;
		release?.();
		release = undefined;
		startedHere = false;
		setValue?.('endsAt', 0);
	}

	let chimedFor = 0; // the end this tab has chimed for: never twice
	// A soft two-note chime, once, when time is up (owner's call, 2026-10-04: it used to repeat for a minute).
	let playing: AudioContext | undefined;
	function chime() {
		const ctx = new AudioContext();
		playing = ctx;
		const t = ctx.currentTime;
		for (const [hz, at] of [[880, 0], [1318.5, 0.2]] as const) {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = 'sine';
			osc.frequency.value = hz;
			gain.gain.setValueAtTime(0, t + at);
			gain.gain.linearRampToValueAtTime(0.22, t + at + 0.02);
			gain.gain.exponentialRampToValueAtTime(0.001, t + at + 1.4);
			osc.connect(gain).connect(ctx.destination);
			osc.start(t + at);
			osc.stop(t + at + 1.5);
		}
		setTimeout(() => (ctx.state !== 'closed' && ctx.close(), playing === ctx && (playing = undefined)), 2000);
	}
	$effect(() => {
		// Only at the moment it ends: a tab opened later stays quiet.
		if (!done || config.sound === false || Date.now() - endsAt > 10_000) return;
		let stopped = false;
		const at = endsAt;
		const go = () => {
			if (stopped || chimedFor === at) return;
			chimedFor = at;
			chime();
		};
		if (startedHere) go();
		else
			navigator.locks?.query().then((s) => {
				if (!s.held?.some((l) => l.name === lockName(endsAt))) navigator.locks.request(lockName(endsAt), { ifAvailable: true }, (l) => (l ? go() : undefined));
			});
		return () => void (stopped = true);
	});

</script>

<div class="timer" class:done style:--fill={colour} bind:clientWidth={w} bind:clientHeight={h}>
	{#if square}
		<svg class="box" viewBox="0 0 {w} {h}" preserveAspectRatio="none" aria-hidden="true">
			<rect class="track" x={sw / 2} y={sw / 2} width={Math.max(0, w - sw)} height={Math.max(0, h - sw)} {rx} stroke-width={sw} />
			<rect class="arc" class:empty={!filled} x={sw / 2} y={sw / 2} width={Math.max(0, w - sw)} height={Math.max(0, h - sw)} {rx} stroke-width={sw} pathLength="100" stroke-dasharray="{filled} {100 - filled}" stroke-dashoffset={-startAt} />
		</svg>
	{:else}
		<svg class="ring" viewBox="0 0 100 100" aria-hidden="true">
			<circle class="track" cx="50" cy="50" r="46" />
			<circle class="arc" class:empty={!filled} cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="{filled} 100" />
		</svg>
	{/if}
	<div class="middle">
		{#if running || done}
			<div class="left" class:long={left >= 3_600_000} role="timer" aria-label={done ? (sv ? 'Klar' : 'Time is up') : clockText(left)}>{done ? (sv ? 'Klar' : 'Done') : clockText(left)}</div>
		{:else}
			<!-- The length: click and type (10, 1:30, 1:00:00); Enter starts. -->
			<input
				class="left"
				class:long={length >= 3_600_000}
				aria-label={sv ? 'Timerns längd' : 'Timer length'}
				inputmode="numeric"
				autocomplete="off"
				spellcheck="false"
				value={typed || clockText(length)}
				onfocus={(e) => e.currentTarget.select()}
				oninput={(e) => (typed = e.currentTarget.value)}
				onblur={(e) => setLength(e.currentTarget.value)}
				onkeydown={(e) => {
					if (e.key === 'Enter') start();
					if (e.key === 'Escape') ((typed = ''), (e.currentTarget.value = clockText(length)), e.currentTarget.blur());
				}}
			/>
		{/if}
		{#if running || done}
			<button class="ctl" onclick={stop} aria-label="Stop"><Icon name="stop" /></button>
		{:else}
			<button class="ctl" onclick={start} aria-label="Start"><Icon name="play" /></button>
		{/if}
	</div>
</div>

<style>
	/* ---- Timer ---- */
	.timer {
		position: relative;
		height: 100%;
		display: grid;
		place-items: center;
		container-type: size;
	}

	/* As big as the inner space allows, under the time and the button: clicks go through it. */
	.ring {
		grid-area: 1 / 1;
		width: min(100cqw, 100cqh);
		height: min(100cqw, 100cqh);
		transform: rotate(-90deg);
		pointer-events: none;
	}

	/* Square: along the whole inner space, never bigger than it (it is laid over it, not in the flow). */
	.box {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	circle,
	rect {
		fill: none;
		stroke-linecap: round;
	}

	circle {
		stroke-width: 5;
	}

	/* Nothing filled yet: no dot where the fill will start. */
	.arc.empty {
		opacity: 0;
	}

	.track {
		stroke: color-mix(in srgb, currentColor 12%, transparent);
	}

	.arc {
		stroke: var(--fill);
		transition: stroke-dasharray 0.3s linear;
	}

	.middle {
		grid-area: 1 / 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: calc(min(100cqw, 100cqh) * 0.03);
	}

	.left {
		/* As wide as what it shows (10:00, 1:30:00), so nothing is cut off. */
		field-sizing: content;
		min-width: 2ch;
		margin: 0;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		font: inherit;
		font-size: calc(min(100cqw, 100cqh) * 0.22);
		font-weight: 800;
		letter-spacing: -0.04em;
		line-height: 1;
		text-align: center;
		font-variant-numeric: tabular-nums;
		color: inherit;
		background: none;
	}

	.left.long {
		font-size: calc(min(100cqw, 100cqh) * 0.15);
	}

	/* The length can be typed: a faint well while pointed at or typing. */
	input.left {
		cursor: text;
		outline: none;
	}

	input.left:hover,
	input.left:focus {
		background: color-mix(in srgb, currentColor 10%, transparent);
	}


	.ctl {
		all: unset;
		box-sizing: border-box;
		display: grid;
		place-items: center;
		width: calc(min(100cqw, 100cqh) * 0.18);
		height: calc(min(100cqw, 100cqh) * 0.18);
		min-width: 24px;
		min-height: 24px;
		border-radius: 50%;
		color: var(--fill);
		background: color-mix(in srgb, currentColor 14%, transparent);
		cursor: pointer;
	}

	.ctl:hover,
	.ctl:focus-visible {
		background: color-mix(in srgb, currentColor 24%, transparent);
	}

	.ctl :global(svg) {
		width: 45%;
		height: 45%;
		fill: currentColor;
		stroke: none;
	}

	/* Time is up: the ring breathes until Stop. */
	.done .arc {
		animation: breathe 1.6s ease-in-out infinite;
	}

	.done .left {
		color: var(--fill);
	}

	@keyframes breathe {
		50% {
			opacity: 0.35;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.done .arc {
			animation: none;
		}
	}
</style>
