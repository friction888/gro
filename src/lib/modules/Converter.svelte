<script lang="ts">
	// Converter, drawn directly (owner's calls, 2026-10-07; rules in convert.ts): Currency or Units, picked on the
	// tile; an amount and what it is in, then what it comes to, big; ⇅ swaps the two. Currencies at the ECB's
	// daily rates, read by gro's server (/api/data). Percent (2026-10-11): an amount and a %, four answers, each
	// copied with a click. Everything set on the tile is kept (owner, 2026-10-11): each mode its own amount, the
	// three last used currencies first in their lists, each kind of unit its last pair, the last %.
	import Icon from '#lib/Icon.svelte';
	import { copyText } from '#lib/copy.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { convert, exchange, KINDS, lastUsed, percentOf, readJson, short, RATES_EVERY, RATES_URL, readRates, show, type Rates } from '#lib/modules/convert.js';

	type ConverterConfig = { mode?: string; amount?: string; cfrom?: string; cto?: string; kind?: string; ufrom?: string; uto?: string; locale?: string; pct?: string; uamount?: string; pamount?: string; lastCurrencies?: string; unitPairs?: string };
	let { config, setValue }: ModuleProps<ConverterConfig> = $props();

	const mode = $derived(config.mode === 'units' || config.mode === 'pct' ? config.mode : 'currency');
	const locale = $derived(config.locale || 'en-GB');
	// Each mode its own amount: Currency keeps the old `amount`.
	const amountKey = $derived(mode === 'currency' ? 'amount' : mode === 'units' ? 'uamount' : 'pamount');
	const amount = $derived(String(config[amountKey] ?? (mode === 'currency' ? '100' : mode === 'units' ? '1' : '')));
	const value = $derived(Number(amount.replace(/\s/g, '').replace(',', '.')));
	const kind = $derived(KINDS[config.kind ?? ''] ? config.kind! : 'length');
	const units = $derived(KINDS[kind]!.units);
	const ufrom = $derived(units.some((u) => u.id === config.ufrom) ? config.ufrom! : KINDS[kind]!.pair[0]);
	const uto = $derived(units.some((u) => u.id === config.uto) ? config.uto! : KINDS[kind]!.pair[1]);
	// The last pair of units for each kind, so going back to Length brings back in → cm.
	const pairs = $derived(readJson<Record<string, [string, string]>>(config.unitPairs, {}, (v) => !!v && typeof v === 'object' && !Array.isArray(v)));
	function setUnits(from: string, to: string) {
		setValue?.('ufrom', from);
		setValue?.('uto', to);
		setValue?.('unitPairs', JSON.stringify({ ...pairs, [kind]: [from, to] }));
	}
	const cfrom = $derived(config.cfrom || 'EUR');
	const cto = $derived(config.cto || 'SEK');

	let rates = $state<Rates | null>(null);
	let problem = $state('');
	$effect(() => {
		if (mode !== 'currency') return;
		const load = async () => {
			try {
				const res = await fetch(`/api/data?url=${encodeURIComponent(RATES_URL)}&ttl=${RATES_EVERY}`);
				const body = await res.json();
				if (!res.ok) throw new Error(body?.error);
				[rates, problem] = [readRates(body), ''];
			} catch (e) {
				problem = e instanceof Error && e.message ? e.message : 'The rates could not be read.';
			}
		};
		load();
		const t = setInterval(load, RATES_EVERY);
		return () => clearInterval(t);
	});
	const currencies = $derived(rates ? Object.keys(rates.rates).sort() : [...new Set([cfrom, cto])]);
	// The three last picked, first in both lists (before any are picked: the two in use).
	const last = $derived(readJson<string[]>(config.lastCurrencies, [], Array.isArray).filter((c) => currencies.includes(c)));
	const first = $derived(last.length ? last : [...new Set([cfrom, cto])]);
	function setCurrency(key: 'cfrom' | 'cto', c: string) {
		const next = lastUsed(first, c); // read before the pick changes `first`
		setValue?.(key, c);
		setValue?.('lastCurrencies', JSON.stringify(next));
	}

	const result = $derived.by(() => {
		if (!amount.trim() || !Number.isFinite(value)) return null;
		return mode === 'currency' ? (rates ? exchange(rates, value, cfrom, cto) : null) : convert(kind, value, ufrom, uto);
	});
	const rateLine = $derived(
		mode === 'currency' && rates && exchange(rates, 1, cfrom, cto) != null
			? `1 ${cfrom} = ${show(exchange(rates, 1, cfrom, cto)!, locale)} ${cto} · ECB, ${new Date(rates.date).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}`
			: ''
	);

	function swap() {
		// Both read before either is written: the first write changes what the second would read.
		const [a, b] = mode === 'currency' ? [cfrom, cto] : [ufrom, uto];
		if (mode === 'units') return setUnits(b, a);
		setValue?.('cfrom', b);
		setValue?.('cto', a);
	}
	function pickKind(k: string) {
		const ids = KINDS[k]!.units.map((u) => u.id);
		const [from, to] = pairs[k]?.every((id) => ids.includes(id)) ? pairs[k]! : KINDS[k]!.pair;
		setValue?.('kind', k);
		setValue?.('ufrom', from);
		setValue?.('uto', to);
	}
	// Percent: the % as typed (a decimal comma allowed), the four answers, and "Copied" for a moment.
	const p = $derived(Number(String(config.pct ?? '').replace(/\s/g, '').replace(',', '.')));
	const sums = $derived(amount.trim() && Number.isFinite(value) && String(config.pct ?? '').trim() && Number.isFinite(p) ? percentOf(value, p) : null);
	const pctText = $derived(`${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(p)} %`);
	let copied = $state('');
	async function copy(n: number) {
		const text = show(n, locale, true);
		if (!(await copyText(text))) return;
		copied = text;
		setTimeout(() => copied === text && (copied = ''), 1500);
	}
	const label = (id: string) => units.find((u) => u.id === id)?.name ?? id;
</script>

{#snippet currencyOptions()}
	<optgroup label="Last used">{#each first as c (c)}<option value={c}>{c}</option>{/each}</optgroup>
	<optgroup label="All">{#each currencies.filter((c) => !first.includes(c)) as c (c)}<option value={c}>{c}</option>{/each}</optgroup>
{/snippet}

<div class="room">
	<div class="top">
		<div class="seg" role="group" aria-label="Convert">
			<button aria-pressed={mode === 'currency'} onclick={() => setValue?.('mode', 'currency')}>Currency</button>
			<button aria-pressed={mode === 'units'} onclick={() => setValue?.('mode', 'units')}>Units</button>
			<button aria-pressed={mode === 'pct'} onclick={() => setValue?.('mode', 'pct')}>%</button>
		</div>
		{#if mode === 'units'}
			<select class="pick kind" aria-label="Kind of unit" value={kind} onchange={(e) => pickKind(e.currentTarget.value)}>
				{#each Object.entries(KINDS) as [k, v] (k)}<option value={k}>{v.name}</option>{/each}
			</select>
		{/if}
		{#if mode !== 'pct'}<button class="swap" aria-label="Swap" title="Swap the two" onclick={swap}><Icon name="repeat" /></button>{/if}
	</div>
	{#if mode === 'pct'}
		<div class="row">
			<input class="amount" aria-label="Amount" inputmode="decimal" value={amount} oninput={(e) => setValue?.(amountKey, e.currentTarget.value)} onfocus={(e) => e.currentTarget.select()} />
			<input class="amount pct" aria-label="Percent" placeholder="%" inputmode="decimal" value={String(config.pct ?? '')} oninput={(e) => setValue?.('pct', e.currentTarget.value)} onfocus={(e) => e.currentTarget.select()} />
			<span class="unit">%</span>
		</div>
		{#if sums}
			<div class="sums" aria-live="polite">
				{#each [[`+ ${pctText}`, sums.plus], [`− ${pctText}`, sums.less], [`${pctText} taken out`, sums.out], [`${pctText} of it`, sums.part]] as [what, n] (what)}
					<button class="sum" title="Copy" onclick={() => copy(n as number)}><span class="what">{what}</span><span class="n">{show(n as number, locale, true)}</span></button>
				{/each}
			</div>
		{/if}
		<p class="note" aria-live="polite">{copied ? `Copied ${copied}` : 'Taken out: from a price that includes it, as VAT.'}</p>
	{:else}

	<div class="row">
		<input class="amount" aria-label="Amount" inputmode="decimal" value={amount} oninput={(e) => setValue?.(amountKey, e.currentTarget.value)} onfocus={(e) => e.currentTarget.select()} />
		{#if mode === 'currency'}
			<select class="pick" aria-label="From currency" value={cfrom} onchange={(e) => setCurrency('cfrom', e.currentTarget.value)}>
				{@render currencyOptions()}
			</select>
		{:else}
			<select class="pick" aria-label="From unit" value={ufrom} onchange={(e) => setUnits(e.currentTarget.value, uto)} title={label(ufrom)}>
				{#each units as u (u.id)}<option value={u.id} title={u.name}>{short(u.id)}</option>{/each}
			</select>
		{/if}
	</div>
	<div class="row">
		<output class="result" aria-label="Result" aria-live="polite">{result == null ? '–' : show(result, locale, mode === 'currency')}</output>
		{#if mode === 'currency'}
			<select class="pick" aria-label="To currency" value={cto} onchange={(e) => setCurrency('cto', e.currentTarget.value)}>
				{@render currencyOptions()}
			</select>
		{:else}
			<select class="pick" aria-label="To unit" value={uto} onchange={(e) => setUnits(ufrom, e.currentTarget.value)} title={label(uto)}>
				{#each units as u (u.id)}<option value={u.id} title={u.name}>{short(u.id)}</option>{/each}
			</select>
		{/if}
	</div>
	{#if mode === 'currency'}<p class="note">{problem && !rates ? problem : rateLine}</p>{/if}
	{/if}
</div>

<style>
	.room {
		height: 100%;
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		justify-content: flex-start;
		gap: 6px;
		min-width: 0;
	}

	.top {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}

	/* The tile's own small segmented picker, in its text colour. */
	.seg {
		display: inline-flex;
		padding: 2px;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.seg button {
		all: unset;
		padding: 3px 10px;
		border-radius: 999px;
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--muted);
		cursor: pointer;
	}

	.seg button[aria-pressed='true'] {
		background: color-mix(in srgb, currentColor 18%, transparent);
		color: inherit;
		font-weight: 700;
	}

	.seg button:focus-visible,
	.swap:focus-visible {
		outline: 2px solid var(--focus);
	}

	.row {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}

	.amount,
	.result {
		flex: 1;
		min-width: 0;
		padding: 4px 8px;
		border: 0;
		border-radius: 8px;
		color: inherit;
		font: inherit;
		font-variant-numeric: tabular-nums;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.amount {
		font-size: calc(16px * var(--text-scale, 1));
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.amount:focus {
		outline: 2px solid var(--tile-accent, currentColor);
	}

	.result {
		/* Smaller in a narrow tile, so the number shows rather than "1…" (sizes check, 2026-10-27). */
		font-size: min(calc(22px * var(--text-scale, 1)), 9cqi);
		font-weight: 800;
		letter-spacing: -0.01em;
	}

	.pick {
		flex: none;
		max-width: 9em;
		padding: 4px 6px;
		border: 0;
		border-radius: 8px;
		background: color-mix(in srgb, currentColor 10%, transparent);
		color: inherit;
		font: inherit;
		font-size: calc(12px * var(--text-scale, 1));
		cursor: pointer;
	}

	.kind {
		max-width: none;
		flex: 1;
		min-width: 0;
	}

	.swap {
		all: unset;
		flex: none;
		margin-left: auto;
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		color: var(--muted);
		cursor: pointer;
	}

	.swap:hover {
		color: inherit;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.swap :global(svg.i) {
		width: 14px;
		height: 14px;
		transform: rotate(90deg);
	}

	.amount.pct {
		flex: none;
		width: 3.5em;
	}

	.unit {
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--muted);
	}

	.sums {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9em, 1fr));
		gap: 2px 8px;
	}

	/* One answer: what it is over the sum; click to copy. */
	.sum {
		all: unset;
		display: grid;
		padding: 2px 6px;
		border-radius: 6px;
		min-width: 0;
		cursor: copy;
	}

	.sum:hover,
	.sum:focus-visible {
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.what {
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--muted);
	}

	.n {
		font-size: calc(18px * var(--text-scale, 1));
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.note {
		margin: 0;
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
