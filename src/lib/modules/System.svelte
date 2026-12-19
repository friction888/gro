<script lang="ts">
	// System Monitor, drawn directly (owner's call, 2026-10-04): the machine gro runs on (the server, once gro
	// runs there). Processor, memory and temperature as Rings or Bars, and the machine's name and uptime.
	import { paint, paintBase, readPaint } from '#lib/modules/paint.js';
	import { iconColourOn } from '#lib/theme.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import Dial from '#lib/modules/Dial.svelte';
	import Meters from '#lib/modules/Meters.svelte';
	import { follow, type Machine } from '#lib/modules/machine.svelte.js';
	import { bytes, uptime } from '#lib/modules/units.js';

	type SystemConfig = { style?: string; cpu?: boolean; memory?: boolean; temp?: boolean; about?: boolean; locale?: string; ringColour?: string; face?: string };
	let { config, size, tile }: ModuleProps<SystemConfig> = $props();
	/** 1 × 1 (owner, 2026-10-16): one ring, the one picked in Edit (`face`); a click grows the whole monitor out (ModuleView). */
	const tiny = $derived(size.w <= 2 && size.h <= 2);

	const sv = $derived(config.locale === 'sv-SE');
	const colour = $derived(paint(config.ringColour, 'var(--tile-accent, currentColor)', tile?.roles));
	const onAccent = $derived(tile ? iconColourOn(paintBase(config.ringColour, tile.accent, tile.roles) || tile.accent) : '#fff');
	// Accent on Mixed (owner, 2026-11-18): every other ring or bar in the second accent, while the colour is Auto.
	const auto2 = $derived(!readPaint(config.ringColour).pick);
	const colour2 = $derived(auto2 ? 'var(--tile-accent-2, var(--tile-accent, currentColor))' : colour);
	const onAccent2 = $derived(auto2 && tile ? iconColourOn(tile.accent2) : onAccent);
	// Circles, Bars or Rings ('nested'); 'rings' meant Circles before 2026-10-05.
	const look = $derived(config.style === 'bars' ? 'bars' : config.style === 'nested' ? 'rings' : 'circles');
	let m = $state<Machine | null>(null);
	let problem = $state('');
	follow(3000, (r) => ([m, problem] = [r, '']), (why) => (problem = why));

	const loc = $derived(config.locale ?? 'en-GB');
	const meters = $derived(
		m
			? [
					config.cpu !== false && { label: sv ? 'Processor' : 'CPU', pct: m.cpu.percent, value: `${m.cpu.cores} ${sv ? 'kärnor' : 'cores'}` },
					config.memory !== false && { label: sv ? 'Minne' : 'Memory', pct: m.memory.total ? (m.memory.used / m.memory.total) * 100 : 0, value: `${bytes(m.memory.used, loc)} / ${bytes(m.memory.total, loc)}` },
					config.temp !== false && m.cpu.temp !== null && { label: sv ? 'Temperatur' : 'Temp', pct: m.cpu.temp, value: `${m.cpu.temp.toLocaleString(loc)} °C` }
				].filter((x) => !!x)
			: []
	);
</script>

<div class="sys">
	{#if m && tiny}
		{@const f = config.face === 'memory' ? { label: sv ? 'Minne' : 'Memory', pct: m.memory.total ? (m.memory.used / m.memory.total) * 100 : 0 } : config.face === 'temp' && m.cpu.temp !== null ? { label: '°C', pct: m.cpu.temp } : { label: sv ? 'Processor' : 'CPU', pct: m.cpu.percent }}
		<Dial pct={f.pct} label={f.label} {colour} />
	{:else if m}
		<div class="meters"><Meters {meters} {look} {colour} {onAccent} {colour2} {onAccent2} /></div>
		{#if config.about !== false}<p class="about">{m.host} · {sv ? 'uppe' : 'up'} {uptime(m.uptime, sv)}</p>{/if}
	{:else if problem}
		<p class="about">{problem}</p>
	{/if}
</div>

<style>
	.sys {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.meters {
		flex: 1;
		min-height: 0;
	}

	.about {
		margin: 0;
		color: var(--muted);
		font-size: calc(11px * var(--text-scale, 1));
		text-align: center;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
