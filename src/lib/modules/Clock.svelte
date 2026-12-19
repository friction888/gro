<script lang="ts">
	// Clock preset, drawn directly. Digital or Analogue, in a time zone, with the date in one of three formats;
	// the look Text has (owner's calls, 2026-10-01; rules in clocktime.ts).
	import { paint } from '#lib/modules/paint.js';
	import { FONTS } from '#lib/theme.js';
	import { dateText, partsIn, placeOf, timeText } from '#lib/modules/clocktime.js';
	import type { ModuleProps } from '#lib/modules/contract.js';

	type ClockConfig = {
		showAs?: string;
		h24?: boolean;
		seconds?: boolean;
		tz?: string;
		date?: boolean;
		dateFormat?: string;
		locale?: string;
		sizeMode?: string;
		textSize?: number;
		align?: string;
		weight?: string;
		textColour?: string;
		font?: string;
	};
	let { config, size, tile }: ModuleProps<ClockConfig> = $props();
	let now = $state(new Date());
	$effect(() => {
		const t = setInterval(() => (now = new Date()), 1000);
		return () => clearInterval(t);
	});
	const tz = $derived(config.tz ?? '');
	const locale = $derived(config.locale ?? 'en-GB');
	const time = $derived(timeText(now, { locale, tz, h24: config.h24 !== false, seconds: !!config.seconds }));
	// One cell (UI review #2, 2026-11-23): only the time, as wide as the tile allows; the line under it was 6 px there.
	const one = $derived(size.w <= 2 && size.h <= 2 && config.sizeMode !== 'fixed');
	const under = $derived(
		one ? '' : [config.date !== false ? dateText(now, { locale, tz, format: config.dateFormat ?? 'long' }) : '', tz ? placeOf(tz) : '']
			.filter(Boolean)
			.join(' · ')
	);
	const analogue = $derived(config.showAs === 'analogue');
	// Auto fills the tile, as before; Fixed is a px size (the line under it keeps its proportion).
	const timeSize = $derived(config.sizeMode === 'fixed' ? (config.textSize ?? 48) : one ? (size.width * 0.9) / (time.length * 0.62) : Math.min(size.width * 0.2, size.height * 0.4));
	// The line under the time shrinks to fit the tile's width rather than be cut off (each letter, with its
	// spacing, is about 0.72 of the size wide).
	const underSize = $derived(
		Math.min(config.sizeMode === 'fixed' ? Math.max(10, timeSize * 0.32) : Math.min(size.width * 0.07, size.height * 0.14), (size.width * 0.94) / Math.max(1, under.length * 0.72))
	);
	const WEIGHT: Record<string, number> = { regular: 400, bold: 700, black: 800 };
	const ALIGN: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' };

	// Analogue: hands as angles, a face as big as the room left over the line under it.
	const p = $derived(partsIn(now, tz));
	const face = $derived(Math.max(10, Math.min(size.width, size.height - (under ? underSize * 1.8 : 0)) * 0.92));
	const hand = (deg: number, length: number) => ({ x: 50 + length * Math.sin((deg * Math.PI) / 180), y: 50 - length * Math.cos((deg * Math.PI) / 180) });
</script>

<div
	class="clock"
	style:align-items={ALIGN[config.align ?? 'center']}
	style:text-align={config.align ?? 'center'}
	style:color={config.textColour ? paint(config.textColour, 'currentColor', tile?.roles) : undefined}
	style:font-family={config.font && FONTS[config.font] ? FONTS[config.font] : undefined}
>
	{#if analogue}
		{@const hr = hand((p.h % 12) * 30 + p.m / 2, 26)}
		{@const mn = hand(p.m * 6 + p.s / 10, 38)}
		{@const sc = hand(p.s * 6, 40)}
		<svg class="face" viewBox="0 0 100 100" width={face} height={face} role="img" aria-label={time}>
			{#each Array.from({ length: 12 }, (_, i) => i) as i (i)}
				{@const a = hand(i * 30, 46)}
				{@const b = hand(i * 30, i % 3 ? 42 : 38)}
				<line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="currentColor" stroke-width={i % 3 ? 1.5 : 3} stroke-linecap="round" opacity={i % 3 ? 0.5 : 1} />
			{/each}
			<line x1="50" y1="50" x2={hr.x} y2={hr.y} stroke="currentColor" stroke-width="5" stroke-linecap="round" />
			<line x1="50" y1="50" x2={mn.x} y2={mn.y} stroke="currentColor" stroke-width="3" stroke-linecap="round" />
			{#if config.seconds}<line x1="50" y1="50" x2={sc.x} y2={sc.y} stroke="var(--tile-accent, currentColor)" stroke-width="1.5" stroke-linecap="round" />{/if}
			<circle cx="50" cy="50" r="3.5" fill={config.seconds ? 'var(--tile-accent, currentColor)' : 'currentColor'} />
		</svg>
	{:else}
		<div class="time" style:font-size="{timeSize}px" style:font-weight={WEIGHT[config.weight ?? 'black'] ?? 800}>{time}</div>
	{/if}
	{#if under}<div class="under" style:font-size="{underSize}px">{under}</div>{/if}
</div>

<style>
	.clock {
		height: 100%;
		display: flex;
		flex-direction: column;
		justify-content: center;
	}

	.face {
		flex: none;
		overflow: visible;
	}

	.time {
		letter-spacing: -0.04em;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}

	.under {
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.08em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 100%;
	}
</style>
