<script lang="ts">
	// story's window (owner, 2026-10-30; rules in story.ts): several stories, picked from a list (New story, Delete
	// story), each a Movie, a Comic or a Plot (Kind; each kind keeps its own, so switching loses nothing). Comic is
	// ComicBoard.svelte, Plot PlotBoard.svelte; Movie is here: the board, every frame as a card in order (its picture,
	// number, Shot, Move, seconds and notes; moved earlier or later, duplicated, deleted), the frame Shape, Add frame,
	// how long it all runs, and Export as a PDF of sheets. A frame's picture opens it: draw's Free (brushes, the 16
	// colours, Draw on a photo) in the frame's shape, with its shot and notes above. Kept in the module's values
	// (`stories`, `storyAt`).
	import { getContext, untrack } from 'svelte';
	import { into } from '#lib/portal.js';
	import Icon from '#lib/Icon.svelte';
	import { ask } from '#lib/ask.svelte.js';
	import ComicBoard from '#lib/modules/ComicBoard.svelte';
	import { freeSvg } from '#lib/modules/free.js';
	import FreeTool from '#lib/modules/FreeTool.svelte';
	import PlotBoard from '#lib/modules/PlotBoard.svelte';
	import { wrap } from '#lib/modules/poster.js';
	import { ASPECTS, blankStory, caption, duplicate, length, MOVES, newFrame, newStory, readStories, reshape, storyName, sheets, shift, SHOTS, type Aspect, type Frame, type Story } from '#lib/modules/story.js';
	import { A4_WIDE, canvasPage, downloadPdf, drawingImage, drawingIn, pageFont } from '#lib/modules/storyfile.js';
	import Studio from '#lib/modules/Studio.svelte';
	import ModeMenu from '#lib/modules/ModeMenu.svelte';
	import StartScreen from '#lib/modules/StartScreen.svelte';
	import { RAINBOW } from '#lib/modules/draw.js';

	let { values, set }: { values: Record<string, unknown>; set: (key: string, value: string) => void } = $props();
	// Several stories (owner, 2026-10-30): the one open is `s`; the list and which is open are kept (`stories`, `storyAt`).
	let stories = $state(readStories(untrack(() => values.stories), untrack(() => values.story)));
	let at = $state(untrack(() => Math.min(Number(values.storyAt) || 0, stories.length - 1)));
	const s = $derived(stories[at]!);
	const keep = () => (set('stories', JSON.stringify(stories)), set('storyAt', String(at)));
	const change = (next: Story) => ((stories[at] = next), keep());
	const pick = (i: number) => ((at = i), (open = null), keep());
	// In draw's layout (owner, 2026-11-22): the kind is the mode menu beside the title, New opens the start screen
	// (a kind to start, or a story made before), the story's title and Delete in the settings column.
	const middle = getContext<(() => HTMLElement | undefined) | undefined>('modal-middle');
	let start = $state(untrack(() => stories.every(blankStory)));
	const [TURQUOISE, , YELLOW, , PINK, PURPLE] = RAINBOW as [string, string, string, string, string, string];
	const MODES = [
		{ id: 'movie', name: 'Movie', about: 'A storyboard: frames with shots and notes', icon: 'film' as const },
		{ id: 'comic', name: 'Comic', about: 'Pages of panels and bubbles', icon: 'book' as const },
		{ id: 'plot', name: 'Plot', about: 'Acts or chapters of scene cards', icon: 'layers' as const }
	];
	const START = [{ name: 'Make', kinds: MODES.map((m, i) => ({ ...m, colours: [[PINK, YELLOW], [TURQUOISE], [PURPLE]][i]! })) }];
	/** A kind picked on the start screen: a blank story kept to start on, else a new one. */
	function begin(kind: string) {
		const k = kind as Story['kind'];
		const blank = stories.findIndex(blankStory);
		if (blank >= 0) ((stories[blank] = { ...stories[blank]!, kind: k }), pick(blank));
		else ((stories = [...stories, newStory(k)]), pick(stories.length - 1));
		start = false;
	}
	const kindName = (k: Story['kind']) => MODES.find((m) => m.id === k)!.name;
	async function removeStory() {
		if (!(await ask(`Delete “${storyName(s, at)}”?`, stories.length > 1 ? 'All of it goes. The other stories stay.' : 'A blank story takes its place.', 'Delete'))) return;
		stories = stories.length > 1 ? stories.filter((_, k) => k !== at) : [newStory()];
		pick(Math.min(at, stories.length - 1));
	}
	const patch = (i: number, fields: Partial<Frame>) => change({ ...s, frames: s.frames.map((f, k) => (k === i ? { ...f, ...fields } : f)) });

	/** The frame open, or null for the board; `inside`: Comic's or Plot's drawing open (no story row then). */
	let open = $state<number | null>(null);
	let inside = $state(false);
	async function remove(i: number) {
		if (!(await ask(`Delete frame ${i + 1}?`, s.frames.length > 1 ? 'The others close up.' : 'A blank one takes its place.', 'Delete'))) return;
		const frames = s.frames.filter((_, k) => k !== i);
		change({ ...s, frames: frames.length ? frames : [newFrame(s.aspect)] });
		if (open !== null) open = Math.min(open, s.frames.length - 1);
	}
	const add = () => change({ ...s, frames: [...s.frames, newFrame(s.aspect)] });


	// ---- The PDF: sheets of six, an A4 page lying down ----
	let exporting = $state(false);
	let note = $state('');
	async function exportPdf() {
		note = 'Making it…';
		const font = pageFont();
		const PT = A4_WIDE;
		const all = sheets(s.frames);
		const pages = [];
		for (const [n, sheet] of all.entries())
			pages.push(
				await canvasPage(PT, async (g) => {
					g.font = `700 16px ${font}`;
					g.fillText(s.title || 'Storyboard', 36, 44);
					g.font = `400 10px ${font}`;
					g.textAlign = 'right';
					g.fillText(`${n + 1} / ${all.length} · ${length(s.frames)}`, PT[0] - 36, 44);
					g.textAlign = 'left';
					const [cw, chAll] = [(PT[0] - 72 - 2 * 18) / 3, (PT[1] - 70 - 36 - 18) / 2];
					const ratio = ASPECTS.find(([k]) => k === s.aspect)![1];
					for (const [k, f] of sheet.entries()) {
						const [col, row] = [k % 3, Math.floor(k / 3)];
						const [x, y] = [36 + col * (cw + 18), 70 + row * (chAll + 18)];
						// The picture: as wide as the cell, or less when the shape is tall, leaving room for three lines of notes.
						const ph = Math.min(cw / ratio, chAll - 50);
						const pw = ph * ratio;
						g.drawImage(await drawingImage(f.drawing), x, y, pw, ph);
						g.strokeStyle = '#cccccc';
						g.strokeRect(x, y, pw, ph);
						g.font = `700 9px ${font}`;
						g.fillText(caption(f, n * 6 + k + 1), x, y + ph + 13);
						g.font = `400 9px ${font}`;
						const measure = (line: string) => g.measureText(line).width;
						wrap(f.notes, 9, cw, false, measure).slice(0, 3).forEach((line, i) => g.fillText(line, x, y + ph + 26 + i * 11));
					}
				})
			);
		downloadPdf(pages, PT, s.title || 'storyboard');
		note = '';
	}
</script>

{#snippet details(f: Frame, i: number)}
	<select class="input fit" aria-label="Shot of frame {i + 1}" value={f.shot} onchange={(e) => patch(i, { shot: e.currentTarget.value })}>
		{#each SHOTS as shot (shot)}<option value={shot}>{shot || 'Shot'}</option>{/each}
	</select>
	<select class="input fit" aria-label="Move of frame {i + 1}" value={f.move} onchange={(e) => patch(i, { move: e.currentTarget.value })}>
		{#each MOVES as m (m)}<option value={m}>{m || 'Move'}</option>{/each}
	</select>
	<label class="secs"><input class="input" type="number" min="0" max="600" step="0.5" aria-label="Seconds of frame {i + 1}" value={f.secs} onchange={(e) => patch(i, { secs: Number(e.currentTarget.value) || 0 })} /><span class="quiet">s</span></label>
{/snippet}

<div class="modes" use:into={middle}>
	{#if !start}<ModeMenu items={MODES} value={s.kind} onpick={(k) => change({ ...s, kind: k as Story['kind'] })} />{/if}
	<button class="btn ghost new" aria-pressed={start} onclick={() => (start = true)}><Icon name="plus" />New</button>
</div>

{#if start}
	<StartScreen groups={START} hint="Pick a kind to start a new story. A story can change kind later; each kind keeps its own." onpick={begin} onback={stories.every(blankStory) ? undefined : () => (start = false)}>
		{#if !stories.every(blankStory)}
			<h4 class="lately">Your stories</h4>
			<div class="made">
				{#each stories as one, i (i)}
					{#if !blankStory(one)}<button class="one" onclick={() => (pick(i), (start = false))}><b>{storyName(one, i)}</b><small>{kindName(one.kind)}</small></button>{/if}
				{/each}
			</div>
		{/if}
	</StartScreen>
{:else}
<Studio>
	{#snippet top()}
		{#if s.kind === 'movie' && open === null}<button class="btn opens" aria-expanded={exporting} onclick={() => (exporting = !exporting)}>Export<Icon name="down" /></button>{/if}
	{/snippet}
	{#snippet side()}
		{#if open === null && !inside}
			<div class="part">
				<span class="caption">Story</span>
				<input class="input" aria-label="Title" placeholder="Title" value={s.title} onchange={(e) => change({ ...s, title: e.currentTarget.value })} />
				<button class="btn ghost small" onclick={removeStory}><Icon name="trash" />Delete story</button>
			</div>
		{/if}
		{#if s.kind === 'movie'}
			{#if open === null}
				<div class="part">
					<span class="row"><span class="caption">Frames</span><span class="quiet" aria-label="How long it runs">{s.frames.length} {s.frames.length === 1 ? 'frame' : 'frames'} · {length(s.frames)}</span></span>
					<button class="btn" onclick={add}><Icon name="plus" />Add frame</button>
				</div>
				<label class="part"><span class="caption">Shape</span>
					<select class="input" aria-label="Shape" value={s.aspect} onchange={(e) => change(reshape(s, e.currentTarget.value as Aspect))}>
						{#each ASPECTS as [a] (a)}<option value={a}>{a}</option>{/each}
					</select>
				</label>
			{:else}
				{@const f = s.frames[open]!}
				<div class="part">
					<button class="btn" onclick={() => (open = null)}><Icon name="back" />All frames</button>
					<span class="row"><span class="caption">Frame</span>
						<span class="bar">
							<button class="btn small ghost" aria-label="Frame before" disabled={open === 0} onclick={() => (open = open! - 1)}><Icon name="back" /></button>
							<span class="quiet">{open + 1} of {s.frames.length}</span>
							<button class="btn small ghost later" aria-label="Frame after" disabled={open === s.frames.length - 1} onclick={() => (open = open! + 1)}><Icon name="back" /></button>
						</span>
					</span>
					<div class="bar">{@render details(f, open)}</div>
					<input class="input" aria-label="Notes for frame {open + 1}" placeholder="Action, dialogue…" value={f.notes} onchange={(e) => patch(open!, { notes: e.currentTarget.value })} />
				</div>
			{/if}
		{/if}
	{/snippet}
	{#if s.kind === 'comic'}
		{#key at}<ComicBoard {s} {change} {values} {set} bind:inside />{/key}
	{:else if s.kind === 'plot'}
		{#key at}<PlotBoard {s} {change} {values} {set} bind:inside />{/key}
	{:else if open === null}
		{#if exporting}
			<div class="pane" aria-label="Export">
				<span class="group">Download as</span>
				<button class="btn small" onclick={exportPdf}><Icon name="download" />PDF (six to an A4 page)</button>
				<span class="quiet" aria-live="polite">{note}</span>
			</div>
		{/if}
		<ol class="board" aria-label="Frames">
			{#each s.frames as f, i (f.id)}
				<li class="frame">
					<button class="pic" aria-label="Open frame {i + 1}" title="Draw in it" onclick={() => (open = i)}>
						<svg viewBox="0 0 {f.drawing.w} {f.drawing.h}" aria-hidden="true">{@html freeSvg(f.drawing, f.drawing.photo, `f${i}-`)}</svg>
						<span class="num">{i + 1}</span>
					</button>
					<div class="row">{@render details(f, i)}</div>
					<textarea class="input notes" rows="2" aria-label="Notes for frame {i + 1}" placeholder="Action, dialogue…" value={f.notes} onchange={(e) => patch(i, { notes: e.currentTarget.value })}></textarea>
					<div class="row acts">
						<button class="btn small ghost" aria-label="Frame {i + 1} earlier" title="Earlier" disabled={i === 0} onclick={() => change({ ...s, frames: shift(s.frames, i, -1) })}><Icon name="back" /></button>
						<button class="btn small ghost later" aria-label="Frame {i + 1} later" title="Later" disabled={i === s.frames.length - 1} onclick={() => change({ ...s, frames: shift(s.frames, i, 1) })}><Icon name="back" /></button>
						<span class="gap"></span>
						<button class="btn small ghost" aria-label="Duplicate frame {i + 1}" title="Duplicate" onclick={() => change({ ...s, frames: duplicate($state.snapshot(s.frames) as Frame[], i) })}><Icon name="copy" /></button>
						<button class="btn small ghost" aria-label="Delete frame {i + 1}" title="Delete" onclick={() => remove(i)}><Icon name="trash" /></button>
					</div>
				</li>
			{/each}
			<li class="frame add"><button class="btn ghost" onclick={add}><Icon name="plus" />Add frame</button></li>
		</ol>
	{:else}
		{@const f = s.frames[open]!}
		{#key f.id}{@const own = drawingIn(f.drawing, values, set, (d) => patch(open!, { drawing: d }))}<FreeTool values={own.values} set={own.set} single />{/key}
	{/if}
</Studio>
{/if}

<style>
	.bar,
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 10px;
	}

	.bar :global(svg.i),
	.row :global(svg.i),
	.part :global(svg.i),
	.pane :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	.gap {
		flex: 1;
	}

	.modes {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.new {
		gap: 6px;
	}

	.modes :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	.part {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.part .row {
		justify-content: space-between;
	}

	.lately {
		margin: 10px 0 0;
	}

	.made {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		gap: 12px;
	}

	.one b,
	.one small {
		padding: 12px 12px 0;
	}

	.one small {
		padding-top: 0;
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	.fit {
		width: auto;
	}

	.secs {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.secs .input {
		width: 4.5em;
	}

	.quiet {
		color: var(--page-muted);
		font-size: calc(12px * var(--text-scale, 1));
		font-variant-numeric: tabular-nums;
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

	/* The board: the frames in order, as many across as fit. */
	.board {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		align-content: start;
		gap: 12px;
	}

	.frame {
		display: grid;
		gap: 8px;
		padding: 10px;
		border-radius: var(--radius);
		background: var(--section);
	}

	.frame.add {
		place-items: center;
		min-height: 160px;
		background: none;
		box-shadow: inset 0 0 0 2px var(--well);
	}

	.pic {
		all: unset;
		position: relative;
		display: block;
		border-radius: var(--radius-sm);
		overflow: hidden;
		cursor: pointer;
	}

	.pic svg {
		display: block;
		width: 100%;
		height: auto;
	}

	.pic:focus-visible {
		outline: 2px solid var(--focus);
	}

	.num {
		position: absolute;
		left: 6px;
		top: 6px;
		min-width: 1.6em;
		padding: 1px 6px;
		border-radius: 999px;
		background: var(--panel);
		font-weight: 700;
		font-size: calc(12px * var(--text-scale, 1));
		text-align: center;
	}

	.notes {
		resize: vertical;
	}

	.acts {
		gap: 4px;
	}
</style>
