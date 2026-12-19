<script lang="ts">
	// Countdown, drawn directly (owner's calls, 2026-10-03; rules in countdown.ts): the days to one date, big,
	// "days" with them; its Name is the band every module has (Show in Edit; owner, 2026-10-21). Every year for
	// birthdays and Christmas. Sized from the tile's inner space, and laid out by its shape (owner's call): square or
	// tall, stacked (a tall one grown into its height); wide, "days" beside the number; a long low strip, one line.
	import Empty from '#lib/modules/Empty.svelte';
	import { paint, readPaint } from '#lib/modules/paint.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { upcoming } from '#lib/modules/countdown.js';

	type CountdownConfig = { title?: string; date?: string; yearly?: boolean; locale?: string; ringColour?: string };
	let { config, tile }: ModuleProps<CountdownConfig> = $props();

	const sv = $derived(config.locale === 'sv-SE');
	const colour = $derived(paint(config.ringColour, 'var(--tile-accent, currentColor)', tile?.roles));
	// Accent on Mixed (owner, 2026-11-18): the word under the number in the second accent, while the colour is Auto.
	const unit = $derived(!readPaint(config.ringColour).pick && tile && tile.accent2 !== tile.accent ? 'var(--tile-accent-2)' : undefined);

	let now = $state(new Date());
	$effect(() => {
		const t = setInterval(() => (now = new Date()), 60_000);
		return () => clearInterval(t);
	});
	const target = $derived.by(() => {
		const d = config.date ?? '';
		return /^\d{4}-\d{2}-\d{2}$/.test(d) ? upcoming(config.yearly ? d.slice(5) : d, now)[0] : undefined;
	});
	const dayWord = (n: number) => (sv ? (n === 1 ? 'dag' : 'dagar') : n === 1 ? 'day' : 'days');
</script>

<div class="room">
	{#if target}
		<div class="one" style:--fill={colour} style:--unit={unit}>
			<div class="big" class:today={target.days === 0}>{target.days === 0 ? (sv ? 'Idag' : 'Today') : target.days}</div>
			{#if target.days}<div class="unit">{dayWord(target.days)}</div>{/if}
		</div>
	{:else}
		<Empty icon="hourglass" text={sv ? 'Välj ett datum i Edit.' : 'Pick a date in Edit.'} />
	{/if}
</div>

<style>
	/* The tile's inner space, measured, so the layout below can follow its shape. */
	.room {
		height: 100%;
		container-type: size;
	}

	/* Square or tall: stacked, sized by the narrower side. */
	.one {
		--s: min(100cqw, 100cqh);
		height: 100%;
		display: grid;
		grid-template-areas: 'big' 'unit';
		place-content: center;
		justify-items: center;
		text-align: center;
	}

	.big {
		grid-area: big;
		font-size: calc(var(--s) * 0.4);
		font-weight: 800;
		letter-spacing: -0.04em;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		color: var(--fill);
	}

	.big.today {
		font-size: calc(var(--s) * 0.24);
	}

	.unit {
		grid-area: unit;
		font-size: calc(var(--s) * 0.08);
		color: var(--unit, var(--muted));
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}


	/* Tall and narrow: still stacked, but grown into the height (three digits still fit the width). */
	@container (aspect-ratio < 0.75) {
		.one {
			--s: min(60cqh, 130cqw);
		}
	}

	/* Wide: the number on the left, "days" and the Name beside it, sized by the height. */
	@container (aspect-ratio > 1.6) {
		.one {
			--s: min(100cqh, 60cqw);
			grid-template-areas: 'big unit';
			grid-template-columns: auto minmax(0, auto);
			align-items: center;
			column-gap: calc(var(--s) * 0.12);
			text-align: left;
			justify-items: start;
		}

		.big {
			font-size: calc(var(--s) * 0.72);
		}

		.big.today {
			font-size: calc(var(--s) * 0.42);
		}

		.unit {
			align-self: center;
			font-size: calc(var(--s) * 0.13);
		}
	}

	/* A long, low strip: all on one line. */
	@container (aspect-ratio > 4) {
		.one {
			--s: min(100cqh, 25cqw);
			grid-template-areas: 'big unit';
			grid-template-columns: auto auto;
			align-items: baseline;
		}

		.big {
			font-size: calc(var(--s) * 0.8);
		}

		.unit {
			align-self: baseline;
			margin: 0;
			font-size: calc(var(--s) * 0.26);
		}
	}

</style>
