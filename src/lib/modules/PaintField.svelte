<script lang="ts">
	// One module colour in Modules (owner, 2026-10-19; rules in paint.ts): Auto, every colour of the palette (owner,
	// 2026-11-18: Tile, Primary, Secondary, Pairs 2 and 3 when it has them, Background, Text), None and Own as colour circles, the three colours picked last (this browser), and Solid, how see-through it is.
	import { picker, recent } from '#lib/ColourPicker.svelte';
	import { readPaint, writePaint, type Roles } from '#lib/modules/paint.js';
	import { namedRoles } from '#lib/theme.js';

	let { label, value, auto, roles, onchange }: { label: string; value: unknown; auto: string; roles: Roles; onchange: (v: string) => void } = $props();

	const PICKS = $derived<[string, string][]>([['', 'Auto'], ...namedRoles(roles as Record<string, string>), ['none', 'None']]);
	const p = $derived(readPaint(value));
	const own = $derived(p.pick.startsWith('#'));
	const chosen = $derived(own ? 'Own' : (PICKS.find(([v]) => v === p.pick)?.[1] ?? 'Auto'));
	// Read when Modules opens; an own colour picked here joins them at once.
	let lately = $state(recent().slice(0, 3));
	const shown = (pick: string) => (pick ? (roles[pick as keyof Roles] ?? auto) : auto);
	const set = (pick: string, solid = p.solid) => onchange(writePaint({ pick, solid }));
	function pickOwn(hex: string) {
		lately = [hex, ...lately.filter((c) => c !== hex)].slice(0, 3);
		set(hex);
	}
</script>

<!-- One row (owner, 2026-11-25): the name and the chosen colour's word, Solid beside it; the circles below without words
	(each named on hover and to screen readers), then the three picked last. -->
<div class="head">
	<span class="caption">{label} <span class="value">{chosen}</span></span>
	<fieldset class="solid" disabled={p.pick === 'none'}>
		<label class="line"><span class="caption">Solid <span class="value">{p.solid}%</span></span>
			<input class="slider" type="range" min="0" max="100" step="5" aria-label="{label} solid" value={p.solid} oninput={(e) => set(p.pick, +e.currentTarget.value)} />
		</label>
	</fieldset>
</div>
<div class="swatches row" role="group" aria-label={label}>
	{#each PICKS as [v, l] (v)}
		<button class="sw" aria-pressed={p.pick === v} title={l} onclick={() => set(v)}><i class:none={v === 'none'} style:background={v === 'none' ? undefined : shown(v)}></i><span>{l}</span></button>
	{/each}
	<label class="sw" class:on={own} title="Own"><input type="color" use:picker aria-label="Own {label.toLowerCase()}" value={own ? p.pick : '#ff2a1a'} onchange={(e) => pickOwn(e.currentTarget.value)} /><span>Own</span></label>
	{#each lately as c, i (c)}
		<button class="sw small" class:gap={i === 0} aria-pressed={p.pick === c} aria-label="Recent colour {c}" title={c} onclick={() => set(c)}><i style:background={c}></i></button>
	{/each}
</div>

<style>
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 6px 16px;
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		--swatch: 22px;
	}

	.row .sw {
		position: relative;
		padding: 3px;
	}

	/* The colour's word, for screen readers and tests only: the row shows the circles. */
	.row .sw span {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.sw.small {
		--swatch: 16px;
		align-self: center;
	}

	.sw.gap {
		margin-left: 10px;
	}

	.solid {
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}

	.solid:disabled {
		opacity: 0.4;
	}

	/* Solid on the name's row: its name, then the slider, as every slider. */
	.line {
		display: flex;
		align-items: center;
		gap: 10px;
	}
</style>
