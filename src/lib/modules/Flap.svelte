<script lang="ts">
	// One split-flap cell (owner, 2026-11-30: "should actually flip down in the middle"): a top and a bottom half with
	// the hinge between. Going to a new character it comes round the drum (`flapPath`): each flap's top half falls
	// down over the hinge and the next one's bottom half lands, about 14 a second. Less motion: straight there.
	import { untrack } from 'svelte';
	import { flapPath } from '#lib/modules/textlooks.js';

	let { ch, delay = 0, still = false }: { ch: string; delay?: number; still?: boolean } = $props();
	const STEP = 70;
	let cur = $state(' ');
	let next = $state(' ');
	let flipping = $state(false);
	const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
	$effect(() => {
		const to = ch;
		let stop = false;
		untrack(() => {
			if (still) return void ([cur, next, flipping] = [to, to, false]);
			const path = flapPath(cur, to);
			if (!path.length) return;
			(async () => {
				await wait(delay);
				for (const c of path) {
					if (stop) return;
					[next, flipping] = [c, true];
					await wait(STEP);
					if (stop) return;
					cur = c;
				}
				flipping = false;
			})();
		});
		return () => (stop = true);
	});
</script>

<div class="flap" style:--step="{STEP}ms">
	<div class="half top"><span>{next}</span></div>
	<div class="half bottom"><span>{cur}</span></div>
	{#if flipping}
		{#key next}
			<div class="half top fold"><span>{cur}</span></div>
			<div class="half bottom land"><span>{next}</span></div>
		{/key}
	{/if}
</div>

<style>
	/* The flaps' own dark grey, whatever the theme (an exception to the palette, as the LED board). */
	.flap {
		position: relative;
		width: 100%;
		height: 100%;
		perspective: 5em;
	}

	.half {
		position: absolute;
		left: 0;
		right: 0;
		height: 48.5%;
		overflow: hidden;
		background: #222226;
		backface-visibility: hidden;
	}

	.top {
		top: 0;
		border-radius: 0.09em 0.09em 0.03em 0.03em;
		transform-origin: 50% 103%;
	}

	.bottom {
		bottom: 0;
		background: #1b1b1e;
		border-radius: 0.03em 0.03em 0.09em 0.09em;
		transform-origin: 50% -3%;
	}

	span {
		position: absolute;
		left: 0;
		right: 0;
		height: 206%;
		display: flex;
		align-items: center;
		justify-content: center;
		line-height: 1;
	}

	.top span {
		top: 0;
	}

	.bottom span {
		bottom: 0;
	}

	.fold {
		animation: fold var(--step) ease-in both;
	}

	.land {
		animation: land var(--step) ease-out both;
	}

	@keyframes fold {
		from {
			transform: rotateX(0);
			filter: brightness(1);
		}
		50%,
		to {
			transform: rotateX(-90deg);
			filter: brightness(1.5);
		}
	}

	@keyframes land {
		from,
		50% {
			transform: rotateX(90deg);
			filter: brightness(0.5);
		}
		to {
			transform: rotateX(0);
			filter: brightness(1);
		}
	}
</style>
