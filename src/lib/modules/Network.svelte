<script lang="ts">
	// Network Monitor, drawn directly (owner's calls, 2026-10-04/05): download and upload speed of the machine
	// gro runs on right now, big, and the last six minutes as a graph: down filled in the Accent, up a line, the
	// time along the bottom. (Spiral and Waves looks were built and removed, owner 2026-10-05: they looked good
	// but did not show the traffic usefully; git history has them, up to commit abe3418.)
	// All its own connections added up, or one by name; Docker's and VPN connections are left out.
	// Public IP (owner, 2026-11-16; was a kind of its own): the address the internet sees gro's machine as, in the
	// row of Down's and Up's words, between them (no "IP": people know one when they see it), its place and provider on pointing; a click copies it, Blur hides it until pointed at (publicip.ts).
	import { paint, readPaint } from '#lib/modules/paint.js';
	import { copyText } from '#lib/copy.js';
	import { LOOKUP, readIp, REFRESH, type PublicIp } from '#lib/modules/publicip.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { follow, type Machine } from '#lib/modules/machine.svelte.js';
	import { rate } from '#lib/modules/units.js';

	type NetworkConfig = { iface?: string; bits?: boolean; ip?: boolean; blur?: boolean; locale?: string; ringColour?: string };
	let { config, tile }: ModuleProps<NetworkConfig> = $props();

	const sv = $derived(config.locale === 'sv-SE');
	const loc = $derived(config.locale ?? 'en-GB');
	const colour = $derived(paint(config.ringColour, 'var(--tile-accent, currentColor)', tile?.roles));
	// Accent on Mixed (owner, 2026-11-18): Up in the second accent, while the colour is Auto; otherwise Up stays muted.
	const up = $derived(!readPaint(config.ringColour).pick && tile && tile.accent2 !== tile.accent ? 'var(--tile-accent-2)' : undefined);
	const KEEP = 120; // readings, 3 s apart: six minutes
	let history = $state<{ rx: number; tx: number }[]>([]);
	let problem = $state('');
	let readings = $state(0);
	follow(
		3000,
		(m: Machine) => {
			const want = (config.iface ?? '').trim();
			const nics = m.network.filter((n) => !want || n.name === want);
			if (want && !nics.length) return void (problem = sv ? `Ingen anslutning som heter ${want}.` : `No connection called ${want}.`);
			const now = nics.reduce((a, n) => ({ rx: a.rx + n.rx, tx: a.tx + n.tx }), { rx: 0, tx: 0 });
			[history, problem] = [[...history, now].slice(-KEEP), ''];
			readings++;
		},
		(why) => (problem = why)
	);
	let found = $state<PublicIp | null>(null);
	let copied = $state(false);
	$effect(() => {
		if (!config.ip) return;
		const load = async () => {
			const res = await fetch(`/api/data?url=${encodeURIComponent(LOOKUP)}&ttl=${REFRESH}`).catch(() => null);
			try {
				if (res?.ok) found = readIp(await res.json()); // an address found earlier stays up when a look fails
			} catch {}
		};
		load();
		const t = setInterval(load, REFRESH);
		return () => clearInterval(t);
	});
	async function copy() {
		if (found && (await copyText(found.ip))) (copied = true), setTimeout(() => (copied = false), 1500);
	}
	const now = $derived(history.at(-1));
	const top = $derived(Math.max(1, ...history.flatMap((h) => [h.rx, h.tx])));
	// The chart spans what has been read so far, a flat line at first, and the left label says how long that is
	// (UI review, Also #11: it was empty for minutes under "6 min ago").
	const pts = $derived(history.length === 1 ? [history[0]!, history[0]!] : history);
	const x = (i: number) => (i / Math.max(1, pts.length - 1)) * 100;
	const line = (key: 'rx' | 'tx') => pts.map((h, i) => `${x(i)},${40 - (h[key] / top) * 36}`).join(' ');
	const area = $derived(pts.length ? `0,40 ${line('rx')} 100,40` : '');
	const secs = $derived((history.length - 1) * 3);
	const since = $derived(secs < 60 ? `${secs} s` : `${Math.round(secs / 60)} min`);
</script>

<div class="net" style:--fill={colour} style:--up={up}>
	{#if now}
		<div class="speeds">
			<div><span class="label">↓ {sv ? 'Ner' : 'Down'}</span><span class="v down">{rate(now.rx, config.bits, loc)}</span></div>
			{#if config.ip && found}
				<button type="button" class="ip" class:blur={config.blur} onclick={copy} title={[found.place, found.provider].filter(Boolean).join(' · ')}>
					<span class="label" aria-live="polite">{copied ? (sv ? 'Kopierad' : 'Copied') : found.ip}</span>
				</button>
			{/if}
			<div><span class="label">↑ {sv ? 'Upp' : 'Up'}</span><span class="v up">{rate(now.tx, config.bits, loc)}</span></div>
		</div>
		<svg class="graph" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
			<polygon class="rx" points={area} />
			<polyline class="tx" points={line('tx')} />
		</svg>
		<div class="axis" aria-hidden="true"><span>{secs > 0 ? (sv ? `${since} sedan` : `${since} ago`) : ''}</span><span>{sv ? 'nu' : 'now'}</span></div>
	{:else if problem}
		<p class="none">{problem}</p>
	{/if}
</div>

<style>
	.net {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 6px;
		container-type: size;
		font-variant-numeric: tabular-nums;
	}

	.speeds {
		position: relative;
		z-index: 1;
		/* Two equal sides and the middle: the IP stays in the tile's middle, whatever the speeds' widths
		   (owner, 2026-11-16: it slid with Down's number). */
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		gap: 12px;
		font-size: max(11px, min(22px, 7cqw, 12cqh));
	}

	.speeds div {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.speeds > div:last-child {
		grid-column: 3;
		text-align: right;
	}

	/* The public address in the middle of the words' row, as Down and Up are written. */
	.ip {
		all: unset;
		grid-column: 2;
		display: flex;
		flex-direction: column; /* laid out as Down's and Up's, so its words sit on their line */
		align-self: flex-start;
		min-width: 0;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		cursor: copy;
	}

	.ip:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}

	.ip.blur .label {
		filter: blur(6px);
		transition: filter 0.2s;
	}

	.net:hover .ip.blur .label,
	.ip.blur:focus-visible .label {
		filter: none;
	}

	.label {
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.08em;
		font-size: max(10px, 0.55em); /* never under 10 px (UI review #8) */
	}

	.v {
		font-weight: 800;
		letter-spacing: -0.02em;
		white-space: nowrap;
	}

	.v.down {
		color: var(--fill);
	}

	.v.up {
		color: var(--up, inherit);
	}

	.graph {
		flex: 1;
		min-height: 0;
		width: 100%;
	}

	.rx {
		fill: color-mix(in srgb, var(--fill) 35%, transparent);
		stroke: var(--fill);
		stroke-width: 1.5;
		vector-effect: non-scaling-stroke;
	}

	.tx {
		fill: none;
		stroke: var(--up, var(--muted));
		stroke-width: 1.5;
		vector-effect: non-scaling-stroke;
	}

	/* The time along the bottom: six minutes ago on the left, now on the right. */
	.axis {
		display: flex;
		justify-content: space-between;
		color: var(--muted);
		font-size: calc(11px * var(--text-scale, 1));
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}

	.none {
		margin: auto;
		color: var(--muted);
	}
</style>
