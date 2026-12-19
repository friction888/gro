<script lang="ts">
	// story's Plot (owner, 2026-10-30; rules in story.ts): the story's acts or chapters (Acts / Chapters) side by side,
	// each a column of scene cards: a title, where, who, what happens, and a small sketch spot (owner: pictures "not as
	// prominent, just in case"), which opens draw's Free in 4:3. Scenes numbered right through, moved earlier or later
	// (on into the next act at the ends), deleted; acts added, named, deleted. Export: the plot as a PDF, A4 standing.
	import Icon from '#lib/Icon.svelte';
	import { ask } from '#lib/ask.svelte.js';
	import { freeSvg, WIDTH, type FreeDrawing } from '#lib/modules/free.js';
	import FreeTool from '#lib/modules/FreeTool.svelte';
	import { wrap } from '#lib/modules/poster.js';
	import { moveCard, newCard, newPart, partName, SKETCH_H, type Card, type Part, type PartName, type Story } from '#lib/modules/story.js';
	import { A4, canvasPage, downloadPdf, drawingImage, drawingIn, INK, pageFont } from '#lib/modules/storyfile.js';
	import Studio from '#lib/modules/Studio.svelte';

	let { s, change, values, set, inside = $bindable(false) }: { s: Story; change: (next: Story) => void; values: Record<string, unknown>; set: (key: string, value: string) => void; inside?: boolean } = $props();

	const parts = (next: Part[]) => change({ ...s, parts: next });
	const patchPart = (pi: number, fields: Partial<Part>) => parts(s.parts.map((p, k) => (k === pi ? { ...p, ...fields } : p)));
	const patchCard = (pi: number, ci: number, fields: Partial<Card>) => patchPart(pi, { cards: s.parts[pi]!.cards.map((c, k) => (k === ci ? { ...c, ...fields } : c)) });
	const word = $derived(s.named === 'chapter' ? 'chapter' : 'act');
	/** Scene numbers run right through the story. */
	const first = $derived(s.parts.map((_, pi) => s.parts.slice(0, pi).reduce((n, p) => n + p.cards.length, 0)));
	const drawn = (d?: FreeDrawing): d is FreeDrawing => !!d && (d.strokes.length > 0 || !!d.photo);

	async function removePart(pi: number) {
		const p = s.parts[pi]!;
		const empty = p.cards.every((c) => !c.title && !c.where && !c.who && !c.what && !drawn(c.drawing));
		if (!empty && !(await ask(`Delete ${partName(s.named, pi, p.title)}?`, 'Its scenes go with it.', 'Delete'))) return;
		const left = s.parts.filter((_, k) => k !== pi);
		parts(left.length ? left : [newPart()]);
	}
	async function removeCard(pi: number, ci: number) {
		const n = first[pi]! + ci + 1;
		if (!(await ask(`Delete scene ${n}?`, 'The others close up.', 'Delete'))) return;
		patchPart(pi, { cards: s.parts[pi]!.cards.filter((_, k) => k !== ci) });
	}

	// ---- A scene's sketch open in draw ----
	let open = $state<[number, number] | null>(null);
	$effect(() => {
		inside = open !== null;
	});

	// ---- The PDF: the plot as text, A4 standing, a scene's sketch small beside it ----
	let exporting = $state(false);
	let note = $state('');
	async function exportPdf() {
		note = 'Making it…';
		const font = pageFont();
		const [M, W, H] = [50, A4[0] - 100, A4[1] - 100];
		const m = document.createElement('canvas').getContext('2d')!;
		const lines = (text: string, size: number, width: number, weight = 400) => ((m.font = `${weight} ${size}px ${font}`), wrap(text, size, width, weight > 400, (l) => m.measureText(l).width));
		type Block = { h: number; paint: (g: CanvasRenderingContext2D, y: number) => Promise<void> | void };
		const text = (g: CanvasRenderingContext2D, all: string[], size: number, weight: number, x: number, y: number, colour = INK) => {
			g.font = `${weight} ${size}px ${font}`;
			g.fillStyle = colour;
			all.forEach((l, i) => g.fillText(l, x, y + size + i * size * 1.3));
		};
		const blocks: Block[] = [];
		const title = lines(s.title || 'Plot', 20, W, 700);
		blocks.push({ h: title.length * 26 + 14, paint: (g, y) => text(g, title, 20, 700, M, y) });
		for (const [pi, p] of s.parts.entries()) {
			const head = partName(s.named, pi, p.title);
			blocks.push({ h: 34, paint: (g, y) => text(g, [head], 14, 700, M, y + 10) });
			for (const [ci, c] of p.cards.entries()) {
				const pic = drawn(c.drawing) ? c.drawing : null;
				const tw = pic ? W - 112 : W;
				const name = lines(`${first[pi]! + ci + 1}. ${c.title || 'Scene'}`, 11, tw, 700);
				const place = [c.where, c.who].filter(Boolean).join(' · ');
				const sub = place ? lines(place, 9, tw) : [];
				const what = c.what ? lines(c.what, 10, tw) : [];
				const h = Math.max(name.length * 14.3 + sub.length * 11.7 + what.length * 13 + 12, pic ? 84 : 0);
				blocks.push({
					h,
					paint: async (g, y) => {
						text(g, name, 11, 700, M, y);
						text(g, sub, 9, 400, M, y + name.length * 14.3, '#666666');
						text(g, what, 10, 400, M, y + name.length * 14.3 + sub.length * 11.7 + 2);
						if (pic) {
							g.drawImage(await drawingImage(pic, 600), M + W - 96, y + 4, 96, 72);
							g.strokeStyle = '#cccccc';
							g.strokeRect(M + W - 96, y + 4, 96, 72);
						}
					}
				});
			}
		}
		// Onto pages: a block that does not fit starts the next.
		const sheets: Block[][] = [[]];
		let used = 0;
		for (const b of blocks) {
			if (used + b.h > H && sheets.at(-1)!.length) (sheets.push([]), (used = 0));
			sheets.at(-1)!.push(b);
			used += b.h;
		}
		const out = [];
		for (const sheet of sheets)
			out.push(
				await canvasPage(A4, async (g) => {
					let y = M;
					for (const b of sheet) (await b.paint(g, y), (y += b.h));
				})
			);
		downloadPdf(out, A4, s.title || 'plot');
		note = '';
	}
</script>

<Studio>
	{#snippet top()}
		{#if open === null}<button class="btn opens" aria-expanded={exporting} onclick={() => (exporting = !exporting)}>Export<Icon name="down" /></button>{/if}
	{/snippet}
	{#snippet side()}
		{#if open === null}
			<div class="set">
				<span class="row"><span class="caption">Parts</span><span class="quiet">{first.at(-1)! + s.parts.at(-1)!.cards.length} scenes</span></span>
				<div class="seg" role="group" aria-label="Parts">
					{#each [['act', 'Acts'], ['chapter', 'Chapters']] as [k, name] (k)}<button aria-pressed={s.named === k} onclick={() => change({ ...s, named: k as PartName })}>{name}</button>{/each}
				</div>
				<button class="btn" onclick={() => parts([...s.parts, newPart()])}><Icon name="plus" />Add {word}</button>
			</div>
		{:else}
			{@const [pi, ci] = open}
			{@const c = s.parts[pi]!.cards[ci]!}
			<div class="bar">
				<button class="btn" onclick={() => (open = null)}><Icon name="back" />All scenes</button>
				<span class="caption">Scene {first[pi]! + ci + 1}{c.title ? ` · ${c.title}` : ''}</span>
			</div>
		{/if}
	{/snippet}
	{#if open === null}
		{#if exporting}
			<div class="pane" aria-label="Export">
				<span class="group">Download as</span>
				<button class="btn small" onclick={exportPdf}><Icon name="download" />PDF (the plot, A4)</button>
				<span class="quiet" aria-live="polite">{note}</span>
			</div>
		{/if}
		<div class="parts">
			{#each s.parts as p, pi (p.id)}
				<section class="part" aria-label={partName(s.named, pi, p.title)}>
					<div class="head">
						<input class="input name" aria-label="Name of {word} {pi + 1}" placeholder={partName(s.named, pi)} value={p.title} onchange={(e) => patchPart(pi, { title: e.currentTarget.value })} />
						<button class="btn small ghost" aria-label="Delete {word} {pi + 1}" title="Delete {word}" onclick={() => removePart(pi)}><Icon name="trash" /></button>
					</div>
					<ol class="cards">
						{#each p.cards as c, ci (c.id)}
							{@const n = first[pi]! + ci + 1}
							<li class="card">
								<div class="top">
									<span class="num">{n}</span>
									<input class="input strong" aria-label="Title of scene {n}" placeholder="Scene" value={c.title} onchange={(e) => patchCard(pi, ci, { title: e.currentTarget.value })} />
									<button class="sketch" aria-label="Sketch for scene {n}" title="Sketch or photo" onclick={() => (open = [pi, ci])}>
										{#if drawn(c.drawing)}<svg viewBox="0 0 {c.drawing.w} {c.drawing.h}" aria-hidden="true">{@html freeSvg(c.drawing, c.drawing.photo, `c${n}-`)}</svg>{:else}<Icon name="pencil" />{/if}
									</button>
								</div>
								<div class="two">
									<input class="input" aria-label="Where scene {n} happens" placeholder="Where" value={c.where} onchange={(e) => patchCard(pi, ci, { where: e.currentTarget.value })} />
									<input class="input" aria-label="Who is in scene {n}" placeholder="Who" value={c.who} onchange={(e) => patchCard(pi, ci, { who: e.currentTarget.value })} />
								</div>
								<textarea class="input what" rows="3" aria-label="What happens in scene {n}" placeholder="What happens" value={c.what} onchange={(e) => patchCard(pi, ci, { what: e.currentTarget.value })}></textarea>
								<div class="acts">
									<button class="btn small ghost" aria-label="Scene {n} earlier" title="Earlier" disabled={n === 1} onclick={() => parts(moveCard(s.parts, pi, ci, -1))}><Icon name="back" /></button>
									<button class="btn small ghost later" aria-label="Scene {n} later" title="Later" disabled={pi === s.parts.length - 1 && ci === p.cards.length - 1} onclick={() => parts(moveCard(s.parts, pi, ci, 1))}><Icon name="back" /></button>
									<span class="gap"></span>
									<button class="btn small ghost" aria-label="Delete scene {n}" title="Delete" onclick={() => removeCard(pi, ci)}><Icon name="trash" /></button>
								</div>
							</li>
						{/each}
					</ol>
					<button class="btn ghost add" onclick={() => patchPart(pi, { cards: [...p.cards, newCard()] })}><Icon name="plus" />Add scene</button>
				</section>
			{/each}
		</div>
	{:else}
		{@const [pi, ci] = open}
		{@const c = s.parts[pi]!.cards[ci]!}
		{#key c.id}{@const own = drawingIn(c.drawing ?? { w: WIDTH, h: SKETCH_H, strokes: [] }, values, set, (d) => patchCard(pi, ci, { drawing: d }))}<FreeTool values={own.values} set={own.set} single />{/key}
	{/if}
</Studio>

<style>
	/* The settings column's parts, as draw's: a small caption over each. */
	.set {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.set .row {
		display: flex;
		justify-content: space-between;
	}

	.set :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	.bar,
	.head,
	.top,
	.acts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 10px;
	}

	.bar :global(svg.i),
	.part :global(svg.i),
	.pane :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	.gap {
		flex: 1;
	}

	.quiet {
		color: var(--page-muted);
		font-size: calc(12px * var(--text-scale, 1));
	}

	.later :global(svg.i) {
		transform: scaleX(-1);
	}

	.opens {
		gap: 6px;
	}

	.opens[aria-expanded='true'] {
		background: var(--section);
	}

	.opens[aria-expanded='true'] :global(svg.i) {
		transform: rotate(180deg);
	}

	.pane {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 10px 12px;
		border-radius: var(--radius);
		background: var(--section);
	}

	/* The acts side by side, each a column of scenes; more than fit scroll sideways. */
	.parts {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: minmax(270px, 1fr);
		gap: 12px;
		overflow: auto;
		align-items: start;
	}

	.part {
		display: grid;
		gap: 8px;
		padding: 10px;
		border-radius: var(--radius);
		background: var(--well);
	}

	.head,
	.top {
		flex-wrap: nowrap;
	}

	.name,
	.strong {
		flex: 1;
		min-width: 0;
		font-weight: 700;
	}

	.cards {
		display: grid;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.card {
		display: grid;
		gap: 6px;
		padding: 8px;
		border-radius: var(--radius-sm);
		background: var(--section);
	}

	.num {
		min-width: 1.6em;
		padding: 1px 6px;
		border-radius: 999px;
		background: var(--panel);
		font-weight: 700;
		font-size: calc(12px * var(--text-scale, 1));
		text-align: center;
	}

	/* The sketch: small, beside the title. */
	.sketch {
		all: unset;
		flex: none;
		width: 64px;
		height: 48px;
		display: grid;
		place-items: center;
		border-radius: var(--radius-sm);
		overflow: hidden;
		background: var(--well);
		color: var(--page-muted);
		cursor: pointer;
	}

	.sketch svg {
		width: 100%;
		height: 100%;
	}

	.sketch:focus-visible {
		outline: 2px solid var(--focus);
	}

	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
	}

	.what {
		resize: vertical;
	}

	.acts {
		gap: 4px;
	}

	.add {
		justify-self: start;
	}
</style>
