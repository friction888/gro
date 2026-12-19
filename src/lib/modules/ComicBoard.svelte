<script lang="ts">
	// story's Comic (owner, 2026-10-30; rules in story.ts): one page at a time, big, in its layout of panels (Layout;
	// pages added, moved, duplicated, deleted); a panel's click opens it in draw's Free, in the panel's shape; speech,
	// thought and caption bubbles on top, dragged where they go, their words, kind, tail and width in the row above
	// (always there, so the page never jumps). Export: a PDF, one A4 page each. The page's paper and ink are draw's
	// (PAPER, PICO-8's black), as in its panels.
	import Icon, { type IconName } from '#lib/Icon.svelte';
	import { ask } from '#lib/ask.svelte.js';
	import { PICO8 } from '#lib/modules/draw.js';
	import { freeSvg, PAPER } from '#lib/modules/free.js';
	import FreeTool from '#lib/modules/FreeTool.svelte';
	import { wrap } from '#lib/modules/poster.js';
	import { BUBBLE_LINE, BUBBLE_TEXT, BUBBLES, bubbleH, bubblePaths, bubbleRoom, duplicate, LAYOUTS, newBubble, newPage, PAGE_H, PAGE_W, panelBoxes, relayout, shift, type Bubble, type BubbleKind, type Layout, type Page, type Story, type Tail } from '#lib/modules/story.js';
	import { A4, canvasPage, downloadPdf, drawingImage, drawingIn, pageFont } from '#lib/modules/storyfile.js';
	import Studio from '#lib/modules/Studio.svelte';
	const BUBBLE_ICONS: Record<BubbleKind, IconName> = { speech: 'chat', thought: 'cloud', caption: 'type' };

	let { s, change, values, set, inside = $bindable(false) }: { s: Story; change: (next: Story) => void; values: Record<string, unknown>; set: (key: string, value: string) => void; inside?: boolean } = $props();
	const INK = PICO8[0]!;

	let at = $state(0);
	const page = $derived(s.pages[Math.min(at, s.pages.length - 1)]!);
	const boxes = $derived(panelBoxes(page.layout));
	const pages = (next: Page[]) => change({ ...s, pages: next });
	const patchPage = (fields: Partial<Page>) => pages(s.pages.map((p, k) => (k === at ? { ...p, ...fields } : p)));
	const addPage = () => (pages([...s.pages, newPage(page.layout)]), (at = s.pages.length - 1));
	async function removePage() {
		if (!(await ask(`Delete page ${at + 1}?`, s.pages.length > 1 ? 'Its panels and bubbles go with it.' : 'A blank page takes its place.', 'Delete'))) return;
		const left = s.pages.filter((_, k) => k !== at);
		pages(left.length ? left : [newPage()]);
		at = Math.min(at, s.pages.length - 1);
	}
	const move = (by: -1 | 1) => (pages(shift(s.pages, at, by)), (at = Math.max(0, Math.min(s.pages.length - 1, at + by))));

	// ---- Bubbles ----
	let picked = $state<string | null>(null);
	const bubble = $derived(page.bubbles.find((b) => b.id === picked));
	const patchBubble = (fields: Partial<Bubble>) => patchPage({ bubbles: page.bubbles.map((b) => (b.id === picked ? { ...b, ...fields } : b)) });
	function addBubble(kind: BubbleKind) {
		const b = newBubble(kind);
		patchPage({ bubbles: [...page.bubbles, b] });
		picked = b.id;
	}
	const lines = (b: Bubble) => wrap(b.text, BUBBLE_TEXT, bubbleRoom(b));

	// Dragging a bubble: where it is worked out from where the drag began, so it follows the pointer exactly.
	let svg = $state<SVGSVGElement>();
	let drag = $state<{ id: string; sx: number; sy: number; x: number; y: number; k: number; moved: boolean } | null>(null);
	let spot = $state<{ x: number; y: number } | null>(null);
	function grab(e: PointerEvent, b: Bubble) {
		e.stopPropagation();
		picked = b.id;
		(e.currentTarget as Element).setPointerCapture(e.pointerId);
		drag = { id: b.id, sx: e.clientX, sy: e.clientY, x: b.x, y: b.y, k: PAGE_W / svg!.getBoundingClientRect().width, moved: false };
	}
	function pull(e: PointerEvent) {
		if (!drag) return;
		const [dx, dy] = [(e.clientX - drag.sx) * drag.k, (e.clientY - drag.sy) * drag.k];
		if (Math.hypot(dx, dy) > 3) drag.moved = true;
		spot = { x: Math.round(Math.max(0, Math.min(PAGE_W, drag.x + dx))), y: Math.round(Math.max(0, Math.min(PAGE_H, drag.y + dy))) };
	}
	function drop() {
		if (drag?.moved && spot) patchBubble(spot);
		drag = null;
		spot = null;
	}
	const placed = (b: Bubble) => (drag?.id === b.id && spot ? { ...b, ...spot } : b);

	// ---- A panel open in draw ----
	let panel = $state<number | null>(null);
	$effect(() => {
		inside = panel !== null;
	});
	const patchPanel = (i: number, drawing: Page['panels'][number]['drawing']) => patchPage({ panels: page.panels.map((p, k) => (k === i ? { ...p, drawing } : p)) });

	// ---- The PDF: a page each, A4 standing ----
	let exporting = $state(false);
	let note = $state('');
	async function exportPdf() {
		note = 'Making it…';
		const font = pageFont();
		const k = A4[0] / PAGE_W;
		const out = [];
		for (const p of s.pages)
			out.push(
				await canvasPage(A4, async (g) => {
					g.scale(k, k);
					for (const [i, b] of panelBoxes(p.layout).entries()) {
						g.drawImage(await drawingImage(p.panels[i]!.drawing, 1000), b.x, b.y, b.w, b.h);
						g.lineWidth = 5;
						g.strokeRect(b.x, b.y, b.w, b.h);
					}
					for (const b of p.bubbles) {
						g.font = `${b.kind === 'caption' ? 'italic ' : ''}400 ${BUBBLE_TEXT}px ${font}`;
						const words = wrap(b.text, BUBBLE_TEXT, bubbleRoom(b), false, (line) => g.measureText(line).width);
						const shapes = bubblePaths(b, words.length).map((d) => new Path2D(d));
						g.lineWidth = 6;
						shapes.forEach((d) => g.stroke(d));
						g.fillStyle = '#ffffff';
						shapes.forEach((d) => g.fill(d));
						g.fillStyle = '#111111';
						g.textAlign = 'center';
						g.textBaseline = 'middle';
						words.forEach((line, n) => g.fillText(line, b.x, b.y - ((words.length - 1) * BUBBLE_LINE) / 2 + n * BUBBLE_LINE));
					}
				})
			);
		downloadPdf(out, A4, s.title || 'comic');
		note = '';
	}
</script>

<Studio>
	{#snippet top()}
		{#if panel === null}<button class="btn opens" aria-expanded={exporting} onclick={() => (exporting = !exporting)}>Export<Icon name="down" /></button>{/if}
	{/snippet}
	{#snippet rail()}
		{#if panel === null}
			{#each BUBBLES as [kind, name] (kind)}<button class="tool" aria-label="Add {name.toLowerCase()}" title="Add a {name.toLowerCase()} bubble" onclick={() => addBubble(kind)}><Icon name={BUBBLE_ICONS[kind]} />{name}</button>{/each}
		{/if}
	{/snippet}
	{#snippet side()}
		{#if panel === null}
			<div class="part">
				<span class="row"><span class="caption">Page</span><span class="quiet">{at + 1} of {s.pages.length}</span></span>
				<div class="bar">
					<button class="btn small ghost" aria-label="Page before" disabled={at === 0} onclick={() => (at -= 1)}><Icon name="back" /></button>
					<button class="btn small ghost later" aria-label="Page after" disabled={at === s.pages.length - 1} onclick={() => (at += 1)}><Icon name="back" /></button>
					<button class="btn small" onclick={addPage}><Icon name="plus" />Add page</button>
				</div>
				<span class="caption">This page</span>
				<div class="bar">
					<button class="btn small ghost" aria-label="Page earlier" title="Earlier" disabled={at === 0} onclick={() => move(-1)}><Icon name="back" /></button>
					<button class="btn small ghost later" aria-label="Page later" title="Later" disabled={at === s.pages.length - 1} onclick={() => move(1)}><Icon name="back" /></button>
					<button class="btn small ghost" aria-label="Duplicate page" title="Duplicate page" onclick={() => (pages(duplicate($state.snapshot(s.pages) as Page[], at)), (at += 1))}><Icon name="copy" /></button>
					<button class="btn small ghost" aria-label="Delete page" title="Delete page" onclick={removePage}><Icon name="trash" /></button>
				</div>
			</div>
			<label class="part"><span class="caption">Layout</span>
				<select class="input" aria-label="Layout" value={page.layout} onchange={(e) => patchPage(relayout(page, e.currentTarget.value as Layout))}>
					{#each LAYOUTS as [l, name] (l)}<option value={l}>{name}</option>{/each}
				</select>
			</label>
			{#if bubble}
				<div class="part">
					<span class="caption">Bubble</span>
					<input class="input" aria-label="Words" value={bubble.text} oninput={(e) => patchBubble({ text: e.currentTarget.value })} />
					<div class="seg" role="group" aria-label="Bubble">
						{#each BUBBLES as [k, name] (k)}<button aria-pressed={bubble.kind === k} onclick={() => patchBubble({ kind: k })}>{name}</button>{/each}
					</div>
					<span class="caption">Tail</span>
					<div class="seg" role="group" aria-label="Tail">
						{#each [['none', 'None'], ['left', 'Left'], ['right', 'Right']] as [t, name] (t)}<button aria-pressed={bubble.tail === t} disabled={bubble.kind === 'caption'} onclick={() => patchBubble({ tail: t as Tail })}>{name}</button>{/each}
					</div>
					<label class="part"><span class="row"><span class="caption">Width</span><span class="quiet">{bubble.w}</span></span><input type="range" min="140" max="900" step="10" aria-label="Width" value={bubble.w} onchange={(e) => patchBubble({ w: Number(e.currentTarget.value) })} /></label>
					<button class="btn small ghost" onclick={() => ((picked = null), patchPage({ bubbles: page.bubbles.filter((b) => b !== bubble) }))}><Icon name="trash" />Delete bubble</button>
				</div>
			{:else}
				<span class="quiet">A panel opens to draw in. A bubble is dragged where it goes; a click picks it, to change its words.</span>
			{/if}
		{:else}
			<div class="bar">
				<button class="btn" onclick={() => (panel = null)}><Icon name="back" />Page {at + 1}</button>
				<button class="btn small ghost" aria-label="Panel before" disabled={panel === 0} onclick={() => (panel = panel! - 1)}><Icon name="back" /></button>
				<span class="caption">Panel {panel + 1} of {boxes.length}</span>
				<button class="btn small ghost later" aria-label="Panel after" disabled={panel === boxes.length - 1} onclick={() => (panel = panel! + 1)}><Icon name="back" /></button>
			</div>
		{/if}
	{/snippet}
	{#if panel === null}
		{#if exporting}
			<div class="pane" aria-label="Export">
				<span class="group">Download as</span>
				<button class="btn small" onclick={exportPdf}><Icon name="download" />PDF (a page each, A4)</button>
				<span class="quiet" aria-live="polite">{note}</span>
			</div>
		{/if}
		<div class="stage">
			<svg bind:this={svg} class="page" viewBox="0 0 {PAGE_W} {PAGE_H}" role="img" aria-label="Page {at + 1}">
				<rect width={PAGE_W} height={PAGE_H} fill={PAPER} />
				{#each boxes as b, i (i)}
					{@const d = page.panels[i]!.drawing}
					<g class="panel" role="button" tabindex="0" aria-label="Open panel {i + 1}" onclick={() => (panel = i)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (panel = i)}>
						<svg x={b.x} y={b.y} width={b.w} height={b.h} viewBox="0 0 {d.w} {d.h}" preserveAspectRatio="xMidYMid slice">{@html freeSvg(d, d.photo, `p${at}-${i}-`)}</svg>
						<rect x={b.x} y={b.y} width={b.w} height={b.h} fill="none" stroke={INK} stroke-width="5" />
					</g>
				{/each}
				{#each page.bubbles.map(placed) as b (b.id)}
					{@const words = lines(b)}
					{@const shapes = bubblePaths(b, words.length)}
					<g class="bubble" role="button" tabindex="0" aria-label="Bubble: {b.text}" aria-pressed={picked === b.id} onpointerdown={(e) => grab(e, b)} onpointermove={pull} onpointerup={drop} onpointercancel={drop} onkeydown={(e) => e.key === 'Enter' && (picked = b.id)}>
						{#each shapes as d (d)}<path {d} fill="none" stroke={INK} stroke-width="6" />{/each}
						{#each shapes as d (d)}<path {d} fill={PAPER} />{/each}
						{#each words as line, n (n)}<text x={b.x} y={b.y - ((words.length - 1) * BUBBLE_LINE) / 2 + n * BUBBLE_LINE} font-size={BUBBLE_TEXT} font-style={b.kind === 'caption' ? 'italic' : 'normal'} fill={INK}>{line}</text>{/each}
						{#if picked === b.id}<rect class="ring" x={b.x - b.w / 2 - 10} y={b.y - bubbleH(words.length) / 2 - 10} width={b.w + 20} height={bubbleH(words.length) + 20} rx="10" />{/if}
					</g>
				{/each}
			</svg>
		</div>
	{:else}
		{@const p = page.panels[panel]!}
		{#key p.id}{@const own = drawingIn(p.drawing, values, set, (d) => patchPanel(panel!, d))}<FreeTool values={own.values} set={own.set} single />{/key}
	{/if}
</Studio>

<style>
	.bar {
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

	/* The settings column's parts, as draw's: a small caption over each. */
	.part {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.part .row {
		display: flex;
		justify-content: space-between;
	}

	.part input[type='range'] {
		accent-color: var(--accent);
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

	/* The page as big as the room allows, A4's shape. */
	.stage {
		flex: 1;
		min-height: 0;
		display: flex;
		justify-content: center;
		padding: 12px;
		border-radius: var(--radius);
		background: var(--well);
	}

	.page {
		height: 100%;
		max-width: 100%;
		aspect-ratio: 1000 / 1414;
		box-shadow: 0 2px 10px rgb(0 0 0 / 0.25);
	}

	.panel {
		cursor: pointer;
		outline: none;
	}

	.panel:hover > rect,
	.panel:focus-visible > rect {
		stroke: var(--focus);
	}

	.bubble {
		cursor: grab;
		outline: none;
		touch-action: none;
	}

	.bubble text {
		text-anchor: middle;
		dominant-baseline: central;
		font-family: inherit;
		user-select: none;
	}

	.ring {
		fill: none;
		stroke: var(--focus);
		stroke-width: 4;
		stroke-dasharray: 12 8;
	}
</style>
