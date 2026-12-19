<script lang="ts">
	// Weather preset, drawn directly. It asks gro's server for the data (/api/data), never the internet
	// itself. The answer is cached on the server, so several weather modules cost one request.
	// Its own settings (owner's calls, 2026-10-01): details, days ahead, hours, language, wind unit, look.
	import { paint } from '#lib/modules/paint.js';
	import { FONTS } from '#lib/theme.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { details, placeUrl, readPlace, readWeather, weatherUrl, type Weather, type Wind } from '#lib/modules/weather.js';

	type WeatherConfig = {
		place?: string;
		unit?: string;
		windUnit?: Wind;
		locale?: string;
		/** Before 2026-10-01: the next days on or off. */
		days?: boolean;
		daysAhead?: number;
		hours?: number;
		feels?: boolean;
		wind?: boolean;
		rain?: boolean;
		humidity?: boolean;
		sun?: boolean;
		iconSize?: number;
		align?: string;
		textColour?: string;
		font?: string;
	};
	let { config, size, tile }: ModuleProps<WeatherConfig> = $props();

	const REFRESH = 15 * 60 * 1000; // ms; the server keeps the answer this long too
	let weather = $state<Weather | null>(null);
	let error = $state('');

	const get = async (url: string) => {
		const res = await fetch(`/api/data?url=${encodeURIComponent(url)}&ttl=${REFRESH}`);
		const body = await res.json();
		if (!res.ok) throw new Error(body?.error ?? 'Could not get the weather.');
		return body;
	};

	async function load(place: string, unit: 'c' | 'f', wind: Wind, locale: string) {
		try {
			const found = readPlace(await get(placeUrl(place)));
			weather = readWeather(found.name || place, await get(weatherUrl(found.lat, found.lon, unit, wind)), locale);
			error = '';
		} catch (e) {
			error = e instanceof Error ? e.message : 'Could not get the weather.';
		}
	}

	// Reload when the place, a unit or the language changes, and every 15 minutes.
	const locale = $derived(config.locale ?? 'en-GB');
	$effect(() => {
		const place = (config.place ?? '').trim();
		const unit = config.unit === 'f' ? 'f' : 'c';
		const wind = config.windUnit ?? 'ms';
		const lang = locale;
		if (!place) return void (error = 'Enter a place in Modules (Edit).');
		load(place, unit, wind, lang);
		const timer = setInterval(() => load(place, unit, wind, lang), REFRESH);
		return () => clearInterval(timer);
	});

	const degrees = $derived(config.unit === 'f' ? '°F' : '°C');
	const small = $derived(size.w < 4 || size.h < 3);
	/** 1 × 1 (owner, 2026-10-16): the temperature, its weather drawn small above it; a click grows the days out (ModuleView). */
	const tiny = $derived(size.w <= 2 && size.h <= 2);
	const fit = $derived(Math.min(size.width, size.height));
	// Days ahead (0 to 7; on/off before) and the next hours, as many as the tile has room for.
	const daysWanted = $derived(config.daysAhead ?? (config.days === false ? 0 : 4));
	// By the room really there (sizes check, 2026-10-27: a short tile cut the days in half): days from 132 px tall,
	// hours too from 200 px.
	const nDays = $derived(size.h >= 4 && size.w >= 4 && size.height >= 132 ? Math.min(daysWanted, Math.floor(size.width / 44)) : 0);
	const nHours = $derived(size.h >= 4 && size.w >= 4 && size.height >= (nDays ? 200 : 132) ? Math.min(config.hours ?? 0, Math.floor(size.width / 38)) : 0);
	const lines = $derived(weather ? details(weather.now, { ...config, windUnit: config.windUnit ?? 'ms', locale }) : []);
	const JUSTIFY: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' };
</script>

{#snippet icon(name: string)}
	<!-- Simple weather drawings: sun, cloud, rain, snow, fog, storm. -->
	<svg viewBox="0 0 24 24" aria-hidden="true">
		{#if name === 'sun'}
			<circle cx="12" cy="12" r="4.5" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
		{:else if name === 'partly'}
			<circle cx="8.5" cy="8" r="3.2" /><path d="M8.5 1.6v1.4M2.1 8h1.4M4 3.5l1 1M13 3.5l-1 1" /><path d="M17.5 20a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.4 1.7A3.6 3.6 0 0 0 8 20z" />
		{:else if name === 'fog'}
			<path d="M17 16a4 4 0 0 0 .4-8A5.5 5.5 0 0 0 7 9.7 3.6 3.6 0 0 0 7.5 16M3 19h18M6 22h12" />
		{:else if name === 'rain'}
			<path d="M17.5 16a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.4 1.7A3.6 3.6 0 0 0 8 16M8.5 19l-1 2.5M13 19l-1 2.5M17.5 19l-1 2.5" />
		{:else if name === 'snow'}
			<path d="M17.5 16a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.4 1.7A3.6 3.6 0 0 0 8 16M8 19.5h.01M12 21h.01M16 19.5h.01" />
		{:else if name === 'storm'}
			<path d="M17.5 15a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.4 1.7A3.6 3.6 0 0 0 8 15M13 13l-3 5h4l-3 5" />
		{:else}
			<path d="M17.5 18a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.4 1.7A3.6 3.6 0 0 0 8 18z" />
		{/if}
	</svg>
{/snippet}

<div
	class="weather"
	class:small
	style:text-align={config.align ?? 'center'}
	style:--justify={JUSTIFY[config.align ?? 'center']}
	style:color={config.textColour ? paint(config.textColour, 'currentColor', tile?.roles) : undefined}
	style:font-family={config.font && FONTS[config.font] ? FONTS[config.font] : undefined}
>
	{#if error}
		<p class="problem">{error}</p>
	{:else if !weather}
		<p class="problem">Getting the weather…</p>
	{:else if tiny}
		<div class="tiny">
			<span class="tiny-mark">{@render icon(weather.now.icon)}</span>
			<span class="tiny-temp">{weather.now.temp}<small>{degrees}</small></span>
		</div>
	{:else}
		<div class="now">
			<span class="mark" style:width="{(fit * (config.iconSize ?? 28)) / 100}px">{@render icon(weather.now.icon)}</span>
			<span class="temp" style:font-size="{fit * 0.26}px">{weather.now.temp}<small>{degrees}</small></span>
		</div>
		{#if !small}<div class="where">{weather.place} · {weather.now.text}</div>{/if}
		{#if !small && lines.length}<div class="details">{#each lines as l (l)}<span>{l}</span>{/each}</div>{/if}
		{#if nHours}
			<div class="days hours">
				{#each weather.hours.slice(0, nHours) as h, i (i)}
					<div class="day" title={h.text}>
						<span class="name">{h.hour}</span>
						<span class="mark small-mark">{@render icon(h.icon)}</span>
						<span class="range">{h.temp}°</span>
					</div>
				{/each}
			</div>
		{/if}
		{#if nDays}
			<div class="days">
				{#each weather.days.slice(1, 1 + nDays) as d, i (i)}
					<div class="day" title={d.text}>
						<span class="name">{d.day}</span>
						<span class="mark small-mark">{@render icon(d.icon)}</span>
						<span class="range">{d.high}° <i>{d.low}°</i></span>
					</div>
				{/each}
			</div>
		{/if}
	{/if}
</div>

<style>
	.weather {
		height: 100%;
		box-sizing: border-box;
		padding: 0;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 6px;
		overflow: hidden;
	}

	.now {
		display: flex;
		align-items: center;
		justify-content: var(--justify, center);
		gap: 10px;
	}

	.temp {
		font-weight: 800;
		letter-spacing: -0.04em;
		line-height: 1;
	}

	.temp small {
		font-size: 0.45em;
		font-weight: 500;
		vertical-align: super;
	}

	.mark {
		display: block;
		color: var(--tile-accent, currentColor);
	}

	.mark svg,
	.tiny-mark svg {
		width: 100%;
		height: auto;
		display: block;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.where {
		text-align: center;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	/* The details that are switched on: small, wrapping, in the faded colour. */
	.details {
		display: flex;
		flex-wrap: wrap;
		justify-content: var(--justify, center);
		gap: 2px 10px;
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--muted);
	}

	.hours {
		margin-top: 0;
	}

	.days {
		display: flex;
		justify-content: space-between;
		gap: 4px;
		margin-top: auto;
		padding-top: 8px;
	}

	.day {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 3px;
		font-size: calc(11px * var(--text-scale, 1));
	}

	.small-mark {
		width: 18px;
	}

	.range i {
		font-style: normal;
		color: var(--muted);
	}

	.problem {
		margin: 0;
		text-align: center;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--muted);
	}

	/* 1 × 1: the temperature as big as the tile lets it be, the weather drawn small above it. */
	.tiny {
		height: 100%;
		display: grid;
		place-content: center;
		justify-items: center;
		container-type: size;
	}

	/* One cell fills the tile (UI review #2, 2026-11-23: the icon was a speck). */
	.tiny-mark {
		width: 44cqmin;
		height: 44cqmin;
	}

	.tiny-temp {
		font-size: 40cqmin;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}

	.tiny-temp small {
		font-size: 0.5em;
		font-weight: 500;
	}
</style>
