<script lang="ts">
	// Theme switch (owner, 2026-10-16): one cell; a tap wears the next saved theme (Settings → Themes), round and
	// round. It asks first only when the look worn now is not a saved theme (it would be lost), as Settings does.
	// The face (owner, 2026-10-20, after Time past's rings): one worm, a thick round-ended arc 70 % of the way round (no
	// track behind it), in the tile's Accent (Primary when it reads), sparkling a little in the palette's other colours. Hovered, it
	// crawls (owner, same day): slowly round, stretching and drawing in like an inchworm, swelling a little. A tap: it shrinks to under half and races round a spiral, out and back, with a fading
	// trail like a snake chasing its tail (a few solid copies, not a blur), while the colours quickly turn to the new.
	// Its name under it, or not (Edit).
	import { getApp } from '#lib/app.js';
	import { send } from '#lib/send.js';
	import { ask } from '#lib/ask.svelte.js';
	import { paletteOf, type Look } from '#lib/theme.js';
	import { isWorn, wearing, type ThemeInfo } from '#lib/themes.js';
	import type { ModuleProps } from '#lib/modules/contract.js';

	// Theme name (Edit; owner, 2026-10-19): the name under the circle, or the circle alone, bigger.
	let { config, tile }: ModuleProps<{ themeName?: boolean }> = $props();
	const named = $derived(config.themeName !== false);
	const app = getApp();
	const look = $derived(app?.look());
	let themes = $state<ThemeInfo[]>([]);
	let problem = $state('');
	$effect(() => {
		fetch('/api/themes')
			.then((r) => (r.ok ? r.json() : []))
			.then((l: ThemeInfo[]) => (themes = l))
			.catch(() => {});
	});
	const worn = $derived(look ? themes.findIndex((t) => isWorn(look, t)) : -1);
	const next = $derived(themes.length ? themes[(worn + 1) % themes.length] : undefined);
	/** The worm's colour (the tile's Accent) and its sparkles' (the palette's other colours). */
	type Paint = { worm: string; sparks: string[] };
	const paint = $derived.by((): Paint => {
		const cs = look ? paletteOf(look) : [];
		const worm = tile?.accent ?? cs[2] ?? 'currentColor';
		return { worm, sparks: cs.filter((c) => c.toLowerCase() !== worm.toLowerCase()) };
	});
	// The colours shown before the last change, fading out over the new ones (keyed so each change fades anew).
	let before = $state<(Paint & { key: number }) | null>(null);
	let shown: Paint | null = null;
	$effect(() => {
		const now = paint;
		if (shown && JSON.stringify(now) !== JSON.stringify(shown)) before = { ...shown, key: Date.now() };
		shown = now;
	});
	let whirl = $state<HTMLElement>();
	let trail = $state<HTMLElement[]>([]);
	/** The worm: a circle of radius R in a 100 × 100 box, LENGTH of it drawn, starting at the top. */
	const R = 38, WIDTH = 15, LENGTH = 0.7;
	/** How far round it reaches when drawn in and stretched out, crawling. */
	const SHORT = 0.58, LONG = 0.76;
	const ROUND = 2 * Math.PI * R;
	/** Sparkles along the worm, evenly, each a light of one of the other colours, in sizes of their own (owner, same day). */
	const SIZES = [1.8, 3.6, 2.4, 4.2, 2, 3.2, 2.7];
	const SPARKS = Array.from({ length: 7 }, (_, k) => {
		// Only along the part that is always there, so none is left outside when the worm draws in (crawling).
		const a = ((-90 + ((k + 0.5) / 7) * SHORT * 360) * Math.PI) / 180;
		return { x: 50 + R * Math.cos(a), y: 50 + R * Math.sin(a), r: SIZES[k]!, k };
	});
	const SPIN = 1300;
	const TRAIL = 5;
	/** The path: shrink fast to SMALL, two turns round a spiral that opens out and closes in again (as far as REACH
	 * times the circle's own size from the middle), then back to full size where it started. */
	const SMALL = 0.38;
	// As far across the tile whatever the worm's size: REACH of the tile from the middle (the worm is SIZE of it).
	const REACH = 26;
	const reach = $derived(REACH / (named ? 58 : 82));
	const path: Keyframe[] = $derived(Array.from({ length: 41 }, (_, i) => {
		const t = i / 40;
		const turn = 2 * t;
		const r = reach * Math.sin(Math.PI * t) * 100;
		const s = t < 0.12 ? 1 - (1 - SMALL) * (t / 0.12) : t > 0.88 ? SMALL + (1 - SMALL) * ((t - 0.88) / 0.12) : SMALL;
		const a = turn * 2 * Math.PI;
		return { offset: t, transform: `translate(${(Math.cos(a) * r).toFixed(1)}%, ${(Math.sin(a) * r).toFixed(1)}%) rotate(${(turn * 2).toFixed(2)}turn) scale(${s.toFixed(3)})` };
	}));
	function spin() {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const easing = 'cubic-bezier(0.45, 0.05, 0.35, 1)';
		whirl?.animate(path, { duration: SPIN, easing });
		// The body: copies following the head a little later each, smaller and fainter, seen only while it moves.
		trail.forEach((el, k) =>
			el.animate(
				path.map((f) => ({ ...f, transform: `${f.transform} scale(${1 - (k + 1) * 0.12})`, opacity: f.offset === 0 || f.offset === 1 ? 0 : 0.9 - k * 0.15 })),
				{ duration: SPIN, easing, delay: (k + 1) * 55 }
			)
		);
	}

	async function step() {
		if (!next || !look) return;
		if (worn < 0 && !(await ask(`Use the theme “${next.name}”?`, 'The look you have now is not saved as a theme, so it would be lost. Save it as a theme in Settings first to keep it.', 'Use'))) return;
		spin(); // with the colours fading to the new ones
		const res = await send(`/api/themes/${next.id}?d=${encodeURIComponent(app?.dashboard() ?? 'home')}`, 'POST').catch(() => null);
		if (!res?.ok) return void (problem = 'The theme could not be used.');
		const used: { look: ThemeInfo['look']; picture?: string } = await res.json();
		app?.setLook(wearing(used.look, used.picture));
		problem = '';
	}
</script>

{#snippet worm(p: Paint, sparks = true)}
	<svg viewBox="0 0 100 100" aria-hidden="true">
		<circle class="body" cx="50" cy="50" r={R} stroke-width={WIDTH} stroke={p.worm} stroke-dasharray="{ROUND * LENGTH} {ROUND}" transform="rotate(-90 50 50)" style:--short="{ROUND * SHORT}px" style:--long="{ROUND * LONG}px" style:--round="{ROUND}px" />
		{#if sparks && p.sparks.length}
			{#each SPARKS as sp (sp.k)}<circle class="spark" cx={sp.x} cy={sp.y} r={sp.r} fill={p.sparks[sp.k % p.sparks.length]} style:animation-delay="{sp.k * -0.37}s" />{/each}
		{/if}
	</svg>
{/snippet}

<button class="switch-theme" class:alone={!named} disabled={!next} title={problem || (next ? `Next theme: ${next.name}` : 'No themes yet: save one in Settings → Themes')} aria-label={next ? `Next theme: ${next.name}` : 'No themes yet'} onclick={step}>
	<span class="ring"
		><span class="turn"
			>{#each { length: TRAIL } as _, k (k)}<span class="tail" bind:this={trail[k]}>{@render worm(paint, false)}</span>{/each}<span class="whirl" bind:this={whirl}
				><span class="pulse">{@render worm(paint)}</span>{#if before}{#key before.key}<span class="old">{@render worm(before)}</span>{/key}{/if}</span
			></span
		></span
	>
	{#if named}<span class="name">{worn >= 0 ? themes[worn]!.name : themes.length ? 'Not saved' : 'No themes'}</span>{/if}
</button>

<style>
	.switch-theme {
		all: unset;
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 6px;
		container-type: size;
		cursor: pointer;
	}

	.switch-theme:disabled {
		cursor: default;
	}

	/* Layers, so the moves never fight: `turn` circulates while hovered, `whirl` races round the spiral on a tap,
	   `pulse` breathes while hovered; each worm (and the old one fading, and the trail) fills the ring. */
	.ring,
	.turn,
	.whirl,
	.pulse,
	.old,
	.tail {
		display: block;
	}

	.ring {
		position: relative;
		width: 58cqmin;
		height: 58cqmin;
	}

	/* No name under it: the worm takes the room. */
	.alone .ring {
		width: 82cqmin;
		height: 82cqmin;
	}

	.turn,
	.whirl,
	.pulse,
	.old,
	.tail {
		position: absolute;
		inset: 0;
	}

	svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.body {
		fill: none;
		stroke-linecap: round;
	}

	/* The worm's sparkle: little lights that come and go, out of step with each other. */
	.spark {
		transform-box: fill-box;
		transform-origin: center;
		animation: twinkle 2.6s ease-in-out infinite;
	}

	/* The snake's body: hidden until a tap moves it. */
	.tail {
		opacity: 0;
		pointer-events: none;
	}

	.old {
		animation: fade-away 350ms ease-out 150ms forwards;
	}

	/* Hovered: it crawls round, slowly, its head reaching ahead and its body drawing in after (an inchworm), a
	   little thicker as it stretches. */
	.switch-theme:hover:not(:disabled) .turn {
		animation: circulate 7s linear infinite;
	}

	.switch-theme:hover:not(:disabled) .body {
		animation: crawl 0.9s ease-in-out infinite alternate;
	}

	.switch-theme:hover:not(:disabled) .pulse {
		animation: pulse 1.8s ease-in-out infinite alternate;
	}

	.switch-theme:hover:not(:disabled) .spark {
		animation-duration: 1.3s;
	}

	.switch-theme:focus-visible {
		outline: 2px solid var(--tile-accent, var(--accent));
		outline-offset: -4px;
		border-radius: var(--radius-sm);
	}

	@keyframes circulate {
		to {
			transform: rotate(1turn);
		}
	}

	/* The circle breathes: smaller, then larger (owner, 2026-10-20). */
	@keyframes pulse {
		from {
			transform: scale(0.86);
		}
		to {
			transform: scale(1.06);
		}
	}

	@keyframes crawl {
		from {
			stroke-dasharray: var(--short) var(--round);
			stroke-width: 14;
		}
		to {
			stroke-dasharray: var(--long) var(--round);
			stroke-width: 17;
		}
	}

	@keyframes twinkle {
		0%,
		100% {
			opacity: 0;
			transform: scale(0.4);
		}
		50% {
			opacity: 0.95;
			transform: scale(1);
		}
	}

	@keyframes fade-away {
		to {
			opacity: 0;
		}
	}

	.name {
		max-width: 86cqmin;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 13cqmin;
		font-weight: 600;
	}

	@media (prefers-reduced-motion: reduce) {
		.switch-theme:hover:not(:disabled) .turn,
		.switch-theme:hover:not(:disabled) .pulse,
		.switch-theme:hover:not(:disabled) .body,
		.spark {
			animation: none;
		}
	}
</style>
