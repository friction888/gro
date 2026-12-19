<script lang="ts">
	// Text (id 'header', once called Header): its Name, big, on as many lines as it was written on (Enter in Edit; owner,
	// 2026-10-21). Auto size fills the tile's height, shared by the lines; or a fixed size. Words in braces fill themselves
	// in ({greeting}, {date}, {time}) and are kept up to date; **bold**, *italic* and ==highlight== (in the tile's Accent)
	// change a few words (owner, 2026-10-23; `marks`, shared with Note). No background: that belongs to the shape layer.
	// Appearance (owner, 2026-11-30; textlooks.ts): Plain, LED sign (Led.svelte, once a kind of its own), Split-flap
	// (SplitFlap.svelte), Neon sign and Typewriter (letters one by one, `perLetter`, in a Google font of their own).
	// Scrolling: the words run past from the right in one line (one line at a time on a flap board or LED sign when
	// off); Speed sets how fast. Words from services ({joke}, {weather}…) fill in in every appearance (livewords).
	import Led from '#lib/modules/Led.svelte';
	import SplitFlap from '#lib/modules/SplitFlap.svelte';
	import { liveWords } from '#lib/modules/livewords.svelte.js';
	import { fillSources, sourcesIn } from '#lib/modules/led.js';
	import { LOOK_FONTS, PAGED, perLetter, toPages, typingGaps } from '#lib/modules/textlooks.js';
	import { loadFont } from '#lib/modules/gfonts.js';
	import { stack } from '#lib/modules/fontlist.js';
	import { paint } from '#lib/modules/paint.js';
	import { FONTS } from '#lib/theme.js';
	import { fillLive, isLive } from '#lib/livetext.js';
	import { marks } from '#lib/modules/notetext.js';
	import { getApp } from '#lib/app.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import type { HeaderConfig } from '#lib/modules/index.js';

	let { config, size, tile }: ModuleProps<HeaderConfig> = $props();
	let now = $state(new Date());
	$effect(() => {
		if (!isLive(config.text ?? '')) return;
		const t = setInterval(() => (now = new Date()), 15_000);
		return () => clearInterval(t);
	});
	const app = getApp();
	const look = $derived(config.appearance ?? 'plain');
	const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const scroll = $derived(!!config.scroll && !reduced && look !== 'flap');
	const known = liveWords(() => ({ lines: look === 'led' ? '' : (config.text ?? ''), random: false, place: config.place ?? '' }));
	// Service words line by line, only where there are some: filling them squeezes spaces, which must not take the
	// line breaks (pages) or a line's own spaces with it.
	const filled = $derived(fillLive(config.text ?? '', now, 'en-GB', app?.yourName() ?? '').split('\n').map((l) => (sourcesIn(l).length ? fillSources(l, known) : l)).join('\n'));
	const CASED: Record<string, (t: string) => string> = { upper: (t) => t.toUpperCase(), lower: (t) => t.toLowerCase() };
	// Scrolling: every line in one, a dot between them and after the last (the start comes round again).
	// Pages (owner, 2026-11-30): on a flap board, a neon sign or a typewriter, an empty line starts the next page,
	// shown after Next page after (5 s); the board stays the size of the biggest page. Scrolling runs them all past.
	const pages = $derived(PAGED.includes(look) && !scroll ? toPages(filled) : [filled]);
	let page = $state(0);
	const shown = $derived(pages[page % pages.length] ?? '');
	// Typed out (owner, 2026-11-30; a Typewriter not scrolling): the page's letters struck one by one (`typingGaps`),
	// all there at once with less motion; each page typed anew, and the next one Next page after it is done.
	const typing = $derived(look === 'typewriter' && !!config.typing && !scroll && !reduced);
	let typedOut = $state(Infinity);
	let typingTime = $state(0);
	$effect(() => {
		const gaps = typing ? typingGaps(marks(shown).replace(/<[^>]+>/g, '')) : [];
		typingTime = gaps.reduce((a, b) => a + b, 0);
		if (!typing) return void (typedOut = Infinity);
		typedOut = 0;
		let t: ReturnType<typeof setTimeout>;
		const strike = (i: number) => {
			if (i >= gaps.length) return;
			t = setTimeout(() => ((typedOut = i + 1), strike(i + 1)), gaps[i]);
		};
		strike(0);
		return () => clearTimeout(t);
	});
	$effect(() => {
		if (pages.length < 2) return;
		void page;
		const t = setTimeout(() => (page = (page + 1) % pages.length), typingTime + (Number(config.pageTime) || 5) * 1000);
		return () => clearTimeout(t);
	});
	const cased = (t: string) => (CASED[config.case ?? ''] ?? ((x: string) => x))(t.trim());
	const text = $derived(scroll ? filled.split('\n').filter((l) => l.trim()).join('   ·   ') : shown);
	// Neon and Typewriter in their own fonts, once gro has them (`fonted` measures again then).
	let fonted = $state(0);
	$effect(() => {
		const f = LOOK_FONTS[look];
		if (f) loadFont(f).then(() => document.fonts?.ready).then(() => fonted++);
	});
	const lookFont = $derived(LOOK_FONTS[look] ? stack(LOOK_FONTS[look]!) : undefined);
	const html = $derived(look === 'neon' || look === 'typewriter' ? perLetter(marks(text), look) : marks(text));
	// The tube's colour: the Text colour, or the tile's Accent.
	const tube = $derived(look === 'neon' ? (config.textColour ? paint(config.textColour, 'currentColor', tile?.roles) : 'var(--tile-accent, currentColor)') : undefined);
	const VALIGN: Record<string, string> = { top: 'flex-start', middle: 'center', bottom: 'flex-end' };
	const CASE: Record<string, string> = { upper: 'uppercase', lower: 'lowercase' };
	const lines = $derived(scroll ? 1 : Math.max(1, text.split('\n').length));
	const auto = $derived(config.sizeMode !== 'fixed');
	// Big letters (owner, 2026-11-30: "LED sign's letters are big and good", the other styles the same size): every
	// style but a still Plain one (kept as it was) fills the tile's height, its letters' real height measured in its
	// font (a capital's top to a descender's bottom, `glyph`), the lines 1.15 of that apart, then centred (`shift`).
	const fills = $derived(look !== 'plain' || scroll);
	let glyph = $state({ a: 0.75, d: 0.22, fa: 0.95, fd: 0.25 });
	$effect(() => {
		void [fonted, lookFont, config.font, config.weight, look, fills];
		if (!box || !fills) return;
		const cs = getComputedStyle(box);
		const ctx = document.createElement('canvas').getContext('2d');
		if (!ctx) return;
		ctx.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
		const m = ctx.measureText('Hdgjy');
		if (m.actualBoundingBoxAscent > 0) glyph = { a: m.actualBoundingBoxAscent / 100, d: m.actualBoundingBoxDescent / 100, fa: m.fontBoundingBoxAscent / 100, fd: m.fontBoundingBoxDescent / 100 };
	});
	const lineGap = $derived(lines > 1 ? 1.15 : 1);
	const tall = $derived(
		fills
			? Math.max(12, ((size.height - 10) * 0.94) / (lines * lineGap * (glyph.a + glyph.d)))
			: Math.max(12, Math.min(size.height * 0.45, (size.height * 0.8) / (lines * 1.1)))
	);
	const shift = $derived((glyph.fd - glyph.fa + glyph.a - glyph.d) / 2);
	// Auto also fits the widest line across (sizes check, 2026-10-27: a big tile showed "He…"): measured as drawn, then
	// scaled down to the room, never below 12 px. Again once the fonts have loaded.
	let box = $state<HTMLElement>();
	let words = $state<HTMLElement>();
	let across = $state(Infinity);
	$effect(() => {
		void [text, tall, size.width, size.height, config.font, config.weight, config.spacing, config.case, config.wrap, look, fonted];
		across = Infinity;
		if (!auto || scroll) return;
		const fit = () => {
			if (!box || !words) return;
			// Wrap on (owner, 2026-11-24: Auto filled the width and cut the wrapped lines off at the top and bottom): the
			// biggest size whose wrapped lines all fit the tile's height, found by halving; never above `tall`.
			if (config.wrap) {
				const room = box.clientHeight - 10;
				const was = box.style.fontSize;
				let [lo, hi] = [12, tall];
				for (let i = 0; i < 12; i++) {
					const mid = (lo + hi) / 2;
					box.style.fontSize = `${mid}px`;
					if (words.getBoundingClientRect().height <= room) lo = mid;
					else hi = mid;
				}
				box.style.fontSize = was;
				across = lo >= tall - 0.5 ? Infinity : Math.floor(lo);
				return;
			}
			const room = (box.clientWidth - 10) * 0.97; // a little to spare: an exact fit rounds into "…"
			const need = words.scrollWidth;
			if (!need) return;
			const now = parseFloat(getComputedStyle(box).fontSize); // measured at the size drawn now, whatever it is
			const next = (now * room) / need;
			across = next >= tall ? Infinity : next;
		};
		const t = setTimeout(fit); // after this size is drawn (not a frame: a background tab holds frames back)
		document.fonts?.ready.then(() => setTimeout(fit));
		return () => clearTimeout(t);
	});
	// Scrolling: as fast as the LED sign at the same Speed, about three letters a second at 5.
	let trackW = $state(0);
	let px = $state(16);
	$effect(() => {
		void [trackW, tall, across, config.textSize];
		if (box) px = parseFloat(getComputedStyle(box).fontSize) || 16;
	});
	const duration = $derived(trackW / Math.max(1, (px * (4 + (Number(config.speed) || 5) * 3)) / 10));
	const fontSize = $derived(auto ? `${Math.max(12, Math.min(tall, across))}px` : `calc(${config.textSize ?? 32}px * var(--text-scale, 1))`);
	const JUSTIFY: Record<string, string> = { left: 'flex-start', center: 'center', right: 'flex-end' };
	const WEIGHT: Record<string, number> = { regular: 400, bold: 700, black: 800 };
</script>

{#if config.showName === false}
	<!-- Show off: nothing on the tile. -->
{:else if look === 'led'}
	<Led config={{ lines: config.text ?? '', random: config.random, place: config.place, colour: config.textColour, markColour: config.markColour, clear: config.clear, speed: config.speed, caps: config.case === 'upper', ends: config.ends, mark: config.mark, ownMark: config.ownMark, scroll: !!config.scroll }} />
{:else if look === 'flap'}
	<div class="flaps" style:color={config.textColour ? paint(config.textColour, 'currentColor', tile?.roles) : undefined} style:font-family={config.font && FONTS[config.font] ? FONTS[config.font] : undefined}>
		<SplitFlap lines={shown.split('\n').map(cased)} cols={Math.max(1, ...filled.split('\n').map((l) => [...cased(l)].length))} rows={Math.max(...pages.map((p) => p.split('\n').length))} align={config.align ?? 'left'} still={reduced} />
	</div>
{:else}
	<div
		bind:this={box}
		class="header {look}"
		class:scrolling={scroll}
		style:font-size={fontSize}
		style:line-height={fills ? lineGap * (glyph.a + glyph.d) : undefined}
		style:--shift={fills ? `${shift}em` : undefined}
		style:justify-content={scroll ? 'flex-start' : JUSTIFY[config.align ?? 'left']}
		style:font-weight={look === 'neon' || look === 'typewriter' ? 400 : (WEIGHT[config.weight ?? 'black'] ?? 800)}
		style:color={tube ?? (config.textColour ? paint(config.textColour, 'currentColor', tile?.roles) : undefined)}
		style:--tube={tube}
		style:font-family={lookFont ?? (config.font && FONTS[config.font] ? FONTS[config.font] : undefined)}
		style:align-items={VALIGN[config.valign ?? 'middle']}
		style:text-align={config.align ?? 'left'}
		style:text-transform={CASE[config.case ?? '']}
		style:letter-spacing="{(look === 'typewriter' ? 0 : (config.spacing ?? -3)) / 100}em"
		class:wrap={config.wrap && !scroll}
		style:--typed={typedOut === Infinity ? undefined : typedOut}
	>
		{#if scroll}
			<div class="ticker" style:animation-duration="{duration}s">
				<span class="words" bind:clientWidth={trackW}>{@html html}</span><span class="words" aria-hidden="true">{@html html}</span>
			</div>
		{:else}
			<span class="words" bind:this={words}>{@html html}</span>
		{/if}
	</div>
{/if}

<style>
	/* Its own line breaks kept; no others unless Wrap is on. */
	/* 5 px more room to the tile's edge than the Inner space alone (owner, 2026-10-21). */
	.header {
		height: 100%;
		box-sizing: border-box;
		padding: 5px;
		display: flex;
		white-space: pre;
		line-height: 1.1;
		overflow: hidden;
	}

	/* Wrap: onto more lines, as many as fit, instead of one line ending in "…". */
	.header.wrap {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		line-height: 1.1;
	}

	/* Bold one step past the Text's own weight: Regular to Bold, Bold and Black to the heaviest. */
	.header :global(strong) {
		font-weight: bolder;
	}

	.header :global(em) {
		font-style: italic;
	}

	.header :global(mark) {
		background: none;
		color: var(--tile-accent, currentColor);
	}

	.words {
		transform: translateY(var(--shift, 0));
		/* Cut off sideways only (the "…"): the letters reach past a line as low as they are tall (big letters), and
		   were cut at the top (owner's screenshot, 2026-12-17). The tile cuts what passes its own edge. */
		min-width: 0;
		overflow-x: clip;
		overflow-y: visible;
		text-overflow: ellipsis;
	}

	.flaps {
		height: 100%;
		box-sizing: border-box;
		padding: 5px;
	}

	/* Scrolling: two of the same in a row, moved left by one, round and round. */
	.scrolling {
		overflow: hidden;
	}

	.ticker {
		display: flex;
		flex: none;
		animation: run linear infinite;
	}

	.ticker .words {
		overflow: visible;
		padding-right: 1.6em;
	}

	@keyframes run {
		to {
			transform: translateX(-50%);
		}
	}

	/* Neon sign: a tube of light (a pale core, the colour glowing round it and on the wall behind), one letter
	   that flickers now and then, and a slight hum through the whole sign. */
	.neon {
		position: relative;
		padding: 0 0.3em;
		color: color-mix(in srgb, var(--tube) 30%, white) !important;
		text-shadow:
			0 0 0.02em color-mix(in srgb, var(--tube) 60%, white),
			0 0 0.06em var(--tube),
			0 0 0.14em var(--tube),
			0 0 0.32em var(--tube),
			0 0 0.6em color-mix(in srgb, var(--tube) 70%, transparent),
			0 0 1.1em color-mix(in srgb, var(--tube) 45%, transparent);
		animation: hum 7s infinite;
	}

	/* The glow reaches past the letters: not cut off at their box. */
	.neon .words {
		overflow: visible;
	}

	.neon::before {
		content: '';
		position: absolute;
		inset: 0;
		background: radial-gradient(ellipse at center, color-mix(in srgb, var(--tube) 28%, transparent), transparent 70%);
		pointer-events: none;
	}

	.neon :global(mark) {
		color: inherit;
	}

	.neon :global(.flick) {
		animation: flick 5.3s infinite;
	}

	@keyframes hum {
		0%,
		96%,
		100% {
			opacity: 1;
		}
		97% {
			opacity: 0.93;
		}
	}

	@keyframes flick {
		0%,
		78%,
		84%,
		90%,
		100% {
			opacity: 1;
		}
		80% {
			opacity: 0.25;
			text-shadow: none;
		}
		87% {
			opacity: 0.45;
			text-shadow: none;
		}
	}

	/* Typewriter: each letter struck a little differently (typed() in textlooks.ts); some half faint. */
	/* --typed: how many letters are typed so far (Typed out); the rest not on the paper yet. */
	.typewriter :global(.l) {
		display: inline-block;
		opacity: calc(var(--ink, 1) * clamp(0, var(--typed, 100000) - var(--i, 0), 1));
		/* Room for the whole letter: the mask cuts at the letter's box, as low as the line. Takes no more space. */
		padding-block: 0.35em;
		margin-block: -0.35em;
		mask-image: linear-gradient(var(--fade, to bottom), #000 38%, var(--faint, #000));
	}

	@media (prefers-reduced-motion: reduce) {
		.neon,
		.neon :global(.flick) {
			animation: none;
		}
	}
</style>
