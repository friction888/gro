<script lang="ts">
	// Design tools → Fonts (owner, 2026-10-07; weights 2026-10-08): two Google fonts side by side, each at a weight
	// it has, with a headline and body text you write yourself, to see whether they go together before using them
	// in a project. Shuffle picks a pairing with some contrast (a serif or display headline over a sans body, or
	// the other way round). Copy CSS gives the Google Fonts link and the font lines for your own project.
	import Icon from '#lib/Icon.svelte';
	import { FONT_KINDS, kindOf, nearest, stack, WEIGHTS, weightsIn } from '#lib/modules/fontlist.js';
	import { loadFont } from '#lib/modules/gfonts.js';
	const load = (name: string) => loadFont(name).then(weightsIn);

	let { copy, head: firstHead, body: firstBody, onfonts }: { copy: (text: string, what: string) => void; head: string; body: string; onfonts: (head: string, body: string) => void } = $props();
	// Read once: made fresh each time the window opens.
	const start = () => [firstHead, firstBody] as const;
	let head = $state(start()[0]);
	let body = $state(start()[1]);
	let headWeights = $state([400, 700]);
	let bodyWeights = $state([400, 700]);
	let headWeight = $state(700);
	let bodyWeight = $state(400);
	let headSize = $state(44);
	let bodySize = $state(16);
	let light = $state(true);
	let headline = $state('The quiet hours of the city');
	let text = $state('Good type is invisible: it carries the words without asking to be looked at. Try your own text here, with letters like å, ä and ö, numbers 0123456789, and a long enough line to judge the rhythm.');

	// The weights each font has; a weight it lacks moves to the nearest one it has.
	$effect(() => {
		const h = head;
		load(h).then((w) => h === head && ((headWeights = w), (headWeight = nearest(headWeight, w))));
	});
	$effect(() => {
		const b = body;
		load(b).then((w) => b === body && ((bodyWeights = w), (bodyWeight = nearest(bodyWeight, w))));
	});
	const pick = (h: string, b: string) => ((head = h), (body = b), onfonts(h, b));
	const any = (l: string[]) => l[Math.floor(Math.random() * l.length)]!;
	function shuffle() {
		const serifHead = Math.random() < 0.6;
		pick(any(serifHead ? [...FONT_KINDS.Serif!, ...FONT_KINDS.Display!] : FONT_KINDS.Sans!), any(serifHead ? FONT_KINDS.Sans! : FONT_KINDS.Serif!));
	}
	function swap() {
		const [w1, w2] = [headWeight, bodyWeight];
		pick(body, head);
		[headWeight, bodyWeight] = [w2, w1];
	}
	const family = (f: string, w: number[]) => `family=${f.replace(/ /g, '+')}:wght@${[...new Set(w)].sort((a, b) => a - b).join(';')}`;
	const css = $derived(
		head === body
			? `/* In <head>: */\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${family(head, [headWeight, bodyWeight])}&display=swap">\n\n/* In your CSS: */\nh1, h2, h3 { font-family: ${stack(head)}; font-weight: ${headWeight}; }\nbody { font-family: ${stack(body)}; font-weight: ${bodyWeight}; }`
			: `/* In <head>: */\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${family(head, [headWeight])}&${family(body, [bodyWeight])}&display=swap">\n\n/* In your CSS: */\nh1, h2, h3 { font-family: ${stack(head)}; font-weight: ${headWeight}; }\nbody { font-family: ${stack(body)}; font-weight: ${bodyWeight}; }`
	);
</script>

{#snippet font(label: string, value: string, weights: number[], weight: number, onfont: (f: string) => void, onweight: (w: number) => void)}
	<div class="line">
		<span class="caption">{label}</span>
		<span class="pickers">
			<select class="input" aria-label="{label} font" {value} onchange={(e) => onfont(e.currentTarget.value)}>
				{#each Object.entries(FONT_KINDS) as [kind, names] (kind)}<optgroup label={kind}>{#each names as n (n)}<option value={n}>{n}</option>{/each}</optgroup>{/each}
			</select>
			<select class="input weight" aria-label="{label} weight" value={weight} onchange={(e) => onweight(Number(e.currentTarget.value))}>
				{#each weights as w (w)}<option value={w}>{w} {WEIGHTS[w] ?? ''}</option>{/each}
			</select>
		</span>
	</div>
{/snippet}

<section class="card">
	<h3>Fonts</h3>
	{@render font('Headline', head, headWeights, headWeight, (f) => pick(f, body), (w) => (headWeight = w))}
	{@render font('Body', body, bodyWeights, bodyWeight, (f) => pick(head, f), (w) => (bodyWeight = w))}
	<label class="line"><span class="caption">Headline size <span class="value">{headSize}px</span></span><input class="slider" type="range" min="20" max="96" aria-label="Headline size" bind:value={headSize} /></label>
	<label class="line"><span class="caption">Body size <span class="value">{bodySize}px</span></span><input class="slider" type="range" min="11" max="24" aria-label="Body size" bind:value={bodySize} /></label>
	<div class="line">
		<span class="caption">Paper</span>
		<div class="seg" role="group" aria-label="Paper">
			<button aria-pressed={light} onclick={() => (light = true)}>Light</button>
			<button aria-pressed={!light} onclick={() => (light = false)}>Dark</button>
		</div>
	</div>

	<!-- The page to judge them on: black on white or white on black, as most projects are, not gro's colours. -->
	<div class="paper" class:dark={!light}>
		<input class="headline" aria-label="Headline text" style:font-family={stack(head)} style:font-weight={headWeight} style:font-size="{headSize}px" bind:value={headline} />
		<textarea class="text" aria-label="Body text" rows="5" style:font-family={stack(body)} style:font-weight={bodyWeight} style:font-size="{bodySize}px" bind:value={text}></textarea>
	</div>
	<div class="bar">
		<button class="btn small primary" onclick={shuffle}><Icon name="shuffle" />Shuffle</button>
		<button class="btn small" onclick={swap} title="Swap the two"><Icon name="repeat" />Swap</button>
		<span class="muted">{head} ({kindOf(head)}) over {body} ({kindOf(body)}) · loaded through gro, never from Google</span>
		<span class="gap"></span>
		<button class="btn small" onclick={() => copy(css, 'Font CSS')}><Icon name="copy" />Copy CSS</button>
	</div>
</section>

<style>
	.line {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	.pickers {
		display: flex;
		gap: 6px;
	}

	.pickers .input {
		width: 200px;
	}

	.pickers .weight {
		width: 150px;
	}

	/* One width for every slider, in the Accent colour (as in Settings). */
	.slider {
		flex: none;
		width: 170px;
		accent-color: var(--accent);
	}

	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.gap {
		flex: 1;
	}

	.muted {
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	.btn :global(svg.i) {
		width: 14px;
		height: 14px;
	}

	/* Black on white (or the other way): the test page, deliberately not gro's own colours. */
	.paper {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 24px 28px;
		border-radius: var(--radius);
		background: #fff;
		color: #111;
	}

	.paper.dark {
		background: #111;
		color: #f2f2f2;
	}

	.headline,
	.text {
		width: 100%;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		resize: vertical;
	}

	.headline {
		line-height: 1.1;
	}

	.text {
		line-height: 1.55;
	}

	.headline:focus,
	.text:focus {
		outline: none;
	}
</style>
