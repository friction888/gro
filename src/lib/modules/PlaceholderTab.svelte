<script lang="ts">
	// style → Placeholders (owner, 2026-10-29): dummy text for a layout (words, sentences or paragraphs, Lorem ipsum
	// first if wanted, New for other words) to copy, and placeholder pictures in any size (ready sizes as quick
	// buttons), the size written on them, in the dashboard's colours, downloaded as PNG or SVG.
	import { download } from '#lib/download.js';
	import Icon from '#lib/Icon.svelte';
	import { getApp } from '#lib/app.js';
	import { DEFAULT_LOOK, paletteOf } from '#lib/theme.js';
	import { lorem, PICTURE_SIZES, placeholderSvg, type Lorem } from '#lib/modules/designtools.js';

	let { copy }: { copy: (text: string, what: string) => void } = $props();
	const app = getApp();

	const KINDS: [Lorem, string][] = [['words', 'Words'], ['sentences', 'Sentences'], ['paragraphs', 'Paragraphs']];
	let kind = $state<Lorem>('paragraphs');
	let count = $state(2);
	let seed = $state(1);
	let classic = $state(true);
	const text = $derived(lorem(kind, Math.max(1, Math.min(kind === 'words' ? 500 : kind === 'sentences' ? 50 : 20, count)), seed, classic));

	let w = $state(1200);
	let h = $state(630);
	let label = $state('');
	const [ground, ink] = (([, surface, , , text]) => [surface, text])(paletteOf(app?.look() ?? DEFAULT_LOOK));
	const svg = $derived(placeholderSvg(Math.max(1, Math.min(8000, w)), Math.max(1, Math.min(8000, h)), ground!, ink!, label));
	const exportSvg = () => download(new Blob([svg], { type: 'image/svg+xml' }), `placeholder-${w}x${h}.svg`);
	async function exportPng() {
		const img = new Image();
		img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
		await img.decode();
		const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
		c.getContext('2d')!.drawImage(img, 0, 0);
		URL.revokeObjectURL(img.src);
		c.toBlob((b) => b && download(b, `placeholder-${w}x${h}.png`), 'image/png');
	}
</script>

<section class="card" aria-label="Placeholder text">
	<h3>Text</h3>
	<div class="row">
		<div class="seg" role="group" aria-label="How it is counted">
			{#each KINDS as [k, label] (k)}<button aria-pressed={kind === k} onclick={() => ((kind = k), (count = k === 'words' ? 50 : k === 'sentences' ? 5 : 2))}>{label}</button>{/each}
		</div>
		<label class="pair"><span class="caption">How many</span><input class="input n" type="number" min="1" aria-label="How many" bind:value={count} /></label>
	</div>
	<div class="row">
		<label class="switch"><input type="checkbox" bind:checked={classic} /><span class="track"></span>Start with Lorem ipsum</label>
		<span class="gap"></span>
		<button class="btn small" onclick={() => (seed = Math.floor(Math.random() * 1_000_000))}><Icon name="shuffle" />New</button>
		<button class="btn small primary" onclick={() => copy(text, 'Text')}><Icon name="copy" />Copy</button>
	</div>
	<p class="lorem" aria-label="The text">{text}</p>
</section>

<section class="card" aria-label="Placeholder pictures">
	<h3>Pictures</h3>
	<div class="chips" role="group" aria-label="Ready sizes">
		{#each PICTURE_SIZES as [sw, sh, what] (what)}<button class="chip" aria-pressed={w === sw && h === sh} title={what} onclick={() => ((w = sw), (h = sh))}>{sw} × {sh}</button>{/each}
	</div>
	<div class="row">
		<label class="pair"><span class="caption">Width</span><input class="input n" type="number" min="1" max="8000" aria-label="Picture width" bind:value={w} /></label>
		<span class="x">×</span>
		<label class="pair"><span class="caption">Height</span><input class="input n" type="number" min="1" max="8000" aria-label="Picture height" bind:value={h} /></label>
		<input class="input words" aria-label="Words on it" placeholder="Words on it (its size if empty)" bind:value={label} />
	</div>
	<div class="stage"><img src="data:image/svg+xml,{encodeURIComponent(svg)}" alt="Placeholder, {w} by {h}" /></div>
	<div class="row">
		<span class="gap"></span>
		<button class="btn small" onclick={exportSvg}><Icon name="download" />SVG</button>
		<button class="btn small primary" onclick={exportPng}><Icon name="download" />PNG</button>
	</div>
</section>

<style>
	.card {
		display: grid;
		align-content: start;
		gap: 12px;
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
	}

	.gap {
		flex: 1;
	}

	.pair {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.n {
		width: 6.5em;
	}

	.words {
		flex: 1;
		min-width: 12em;
	}

	.x {
		color: var(--page-muted);
	}

	.lorem {
		margin: 0;
		max-height: 220px;
		overflow: auto;
		padding: 12px 14px;
		border-radius: var(--radius-sm);
		background: var(--well);
		white-space: pre-wrap;
		line-height: 1.55;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.chip {
		all: unset;
		padding: 4px 10px;
		border-radius: 999px;
		background: var(--well);
		color: var(--page-muted);
		font-size: calc(12px * var(--text-scale, 1));
		cursor: pointer;
	}

	.chip[aria-pressed='true'] {
		background: var(--text);
		color: var(--base);
		font-weight: 700;
	}

	.chip:focus-visible {
		outline: 2px solid var(--focus);
	}

	/* The picture, as big as the card allows, in its own shape. */
	.stage {
		display: grid;
		place-items: center;
		height: 220px;
		padding: 10px;
		border-radius: var(--radius-sm);
		background: var(--well);
		overflow: hidden;
	}

	.stage img {
		display: block;
		width: auto;
		height: auto;
		max-width: 100%;
		max-height: 200px;
	}
</style>
