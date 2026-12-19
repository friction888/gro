<script lang="ts">
	// Disk Monitor, drawn directly (owner's call, 2026-10-04): each disk of the machine gro runs on, how full,
	// as Bars or Rings. A drive mounted in several places counts once; /boot and pretend file systems are left
	// out (src/lib/server/system.ts). Each disk can have a name of its own and be switched off in Edit
	// (DisksField.svelte); the old "Only these disks" text still works until Edit turns it into switches.
	import { paint, paintBase, readPaint } from '#lib/modules/paint.js';
	import { iconColourOn } from '#lib/theme.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import Dial from '#lib/modules/Dial.svelte';
	import Meters from '#lib/modules/Meters.svelte';
	import { diskName, follow, readDiskNames, readHidden, type Machine } from '#lib/modules/machine.svelte.js';
	import { bytes } from '#lib/modules/units.js';

	type DisksConfig = { style?: string; only?: string; names?: string; hidden?: string; locale?: string; ringColour?: string; face?: string };
	let { config, size, tile }: ModuleProps<DisksConfig> = $props();
	/** 1 × 1 (owner, 2026-10-16): one ring, the disk picked in Edit (`face`, a mount; else the first shown); a click
	 * grows the whole monitor out (ModuleView). */
	const tiny = $derived(size.w <= 2 && size.h <= 2);

	const sv = $derived(config.locale === 'sv-SE');
	const loc = $derived(config.locale ?? 'en-GB');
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
	follow(60_000, (r) => ([m, problem] = [r, '']), (why) => (problem = why));

	const only = $derived((config.only ?? '').split('\n').map((s) => s.trim().toLowerCase()).filter(Boolean));
	const names = $derived(readDiskNames(config.names));
	const hidden = $derived(readHidden(config.hidden));
	const meters = $derived(
		(m?.disks ?? [])
			.filter((d) => !hidden.includes(d.mount))
			.filter((d) => !only.length || only.includes(d.mount.toLowerCase()) || only.includes(diskName(d.mount).toLowerCase()))
			.map((d) => ({ label: names[d.mount] || diskName(d.mount), pct: d.total ? (d.used / d.total) * 100 : 0, value: `${bytes(d.used, loc)} / ${bytes(d.total, loc)}` }))
	);
	const faceDisk = $derived.by(() => {
		const d = m?.disks.find((x) => x.mount === config.face) ?? m?.disks.find((x) => !hidden.includes(x.mount));
		return d && { label: names[d.mount] || diskName(d.mount), pct: d.total ? (d.used / d.total) * 100 : 0 };
	});
</script>

{#if tiny && faceDisk}
	<Dial pct={faceDisk.pct} label={faceDisk.label} {colour} />
{:else if meters.length}
	<Meters {meters} look={config.style ? look : 'bars'} {colour} {onAccent} {colour2} {onAccent2} />
{:else if m || problem}
	<p class="none">{problem || (sv ? 'Inga diskar hittades.' : 'No disks found.')}</p>
{/if}

<style>
	.none {
		margin: 0;
		height: 100%;
		display: grid;
		place-items: center;
		color: var(--muted);
	}
</style>
