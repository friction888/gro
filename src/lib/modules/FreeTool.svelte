<script lang="ts">
	// draw's Free mode (owner, 2026-10-29; rules in free.ts): drawing by hand with no grid, on paper or over a photo.
	// Brushes Pen (pressure from a tablet or stylus), Pencil, Marker and Eraser; a Size; PICO-8's 16 colours or any.
	// Tools as in design programs (owner, 2026-11-16), in the tools' column: Move (drag a stroke or words), Draw (the
	// brush picked on the right), Erase, Shapes (rectangle, ellipse or line, drawn with the brush), Text (click, type,
	// Enter), Fill (inside a closed line) and Pick (the colour of what is clicked).
	// Several drawings, each saved as SVG or PNG. Kept in the module's values (`free`, `freeAt`).
	import { download } from '#lib/download.js';
	import { untrack } from 'svelte';
	import Icon, { type IconName } from '#lib/Icon.svelte';
	import { ask } from '#lib/ask.svelte.js';
	import { keepPicture } from '#lib/pictures.js';
	import Inks from '#lib/modules/Inks.svelte';
	import { PARTS } from '#lib/modules/draw.js';
	import { picker } from '#lib/ColourPicker.svelte';
	import { addPoint, blankFree, closedAround, freeFile, freeSvg, hitStroke, inBox, moveStroke, PAPER, regroup, withGroup, boxOf, readFree, shapePoints, WIDTH, type Brush, type FreeDrawing, type FreeStroke, type ShapeKind } from '#lib/modules/free.js';
	import Studio from '#lib/modules/Studio.svelte';
	import SendTo from '#lib/modules/SendTo.svelte';
	import { svgPng } from '#lib/modules/topng.js';
	import IconFrame from '#lib/modules/IconFrame.svelte';
	import IconMaker from '#lib/modules/IconMaker.svelte';

	// `single`: one drawing only, its shape kept (story's frames, owner 2026-10-30): no row of drawings, and a photo
	// covers the frame rather than changing its shape.
	// `under`: the frame before, see-through on top (motion's stop motion, its onion skin); `sendFrom`: whose Send to… it is (motion's frames: motion's own Send to… and Export only).
	// `iconOn`: draw's Icon switch (owner, 2026-11-16): the icon framed on the canvas, and made in the settings (IconMaker).
	let { values, set, single = false, under = '', sendFrom, iconOn = false }: { values: Record<string, unknown>; set: (key: string, value: string) => void; single?: boolean; under?: string; sendFrom?: string; iconOn?: boolean } = $props();
	let iconBox = $state<[number, number, number] | null>(null);
	const stored = (key: string) => untrack(() => values[key]); // read once: made fresh each time the window opens

	const first = readFree(stored('free'));
	let drawings = $state(first);
	let at = $state(Math.min(Number(stored('freeAt')) || 0, first.length - 1));
	const d = $derived(drawings[at]!);
	// The paper fills the whole canvas, past the drawing's edges too (owner, 2026-11-17: you can draw there).
	// Background (was Paper, owner 2026-11-17): a colour or transparent ('none', a checkerboard here).
	const paper = $derived(d.paper ?? PAPER);
	const CHECKER = 'repeating-conic-gradient(var(--well) 0 25%, var(--section) 0 50%) 0 0 / 24px 24px';
	const ground = $derived(paper === 'none' ? CHECKER : paper);
	// A Sketch is the whole canvas (owner, 2026-11-17: its thumbnail the shape of the picture seen): as tall as the
	// canvas's shape makes it, kept on every change, what is drawn moved with the middle so nothing moves on screen.
	// A photo (its own shape) and a story's or motion's frame (`single`) keep theirs, on the dark round it.
	let cw = $state(0);
	let ch = $state(0);
	const fills = $derived(!single && !d.photo);
	const tall = $derived(fills && cw > 0 && ch > 0 ? Math.round((d.w * ch) / cw) : d.h);
	const fit = (next: FreeDrawing): FreeDrawing => {
		if (!fills || next.photo || tall === next.h) return next;
		const dy = (tall - next.h) / 2;
		return { ...next, h: tall, strokes: next.strokes.map((s) => moveStroke(s, 0, dy)) };
	};
	const clearPaper = { transparent: () => change({ ...d, paper: 'none' }) };
	const keep = () => (set('free', JSON.stringify(drawings)), set('freeAt', String(at)));

	type Tool = 'move' | 'draw' | 'erase' | 'shapes' | 'text' | 'fill' | 'pick';
	const TOOLS: [Tool, IconName, string][] = [['move', 'pointer', 'Move'], ['draw', 'pen', 'Draw'], ['erase', 'eraser', 'Erase'], ['shapes', 'shapes', 'Shapes'], ['text', 'type', 'Text'], ['fill', 'bucket', 'Fill'], ['pick', 'pipette', 'Pick']];
	const PENS: [Brush, IconName, string][] = [['pen', 'pen', 'Pen'], ['pencil', 'pencil', 'Pencil'], ['marker', 'marker', 'Marker']];
	const SHAPES: [ShapeKind, string][] = [['rect', 'Rectangle'], ['ellipse', 'Ellipse'], ['line', 'Line']];
	const HINTS: Record<Tool, string> = {
		move: 'Drag to move. Shift or Ctrl + click picks more; drag round things on the paper to pick them all.',
		draw: 'Smooth with Pen; with a tablet or stylus, press harder for a thicker line.',
		erase: 'Erases what is drawn, never the photo.',
		shapes: 'Drag to draw it, with the brush, size and colour picked.',
		text: 'Click where the words go, type, then Enter.',
		fill: 'Click inside a closed line or shape to fill it.',
		pick: 'Click anything drawn to take its colour.'
	};
	let tool = $state<Tool>('draw');
	let brush = $state<Brush>('pen');
	let shape = $state<ShapeKind>('rect');
	let note = $state('');
	const say = (said: string) => ((note = said), setTimeout(() => note === said && (note = ''), 2500));
	let size = $state(8);
	let ink = $state('#000000'); // black on the paper to start

	// Undo: earlier states of the drawing, in this window only.
	let undos: FreeDrawing[] = [];
	function change(next: FreeDrawing) {
		undos = [...undos.slice(-80), $state.snapshot(d) as FreeDrawing];
		drawings[at] = fit(next);
		keep();
	}
	// An old drawing takes the canvas's shape as soon as it is open, so its thumbnail matches what is seen, not only
	// after its next change (owner's list, 2026-11-23). Not a change of its own: nothing to undo.
	// Once per drawing each time the window opens, so a canvas whose size follows the drawing cannot keep reshaping it.
	const shaped = new Set<number>();
	$effect(() => {
		if (!fills || cw <= 0 || ch <= 0 || shaped.has(at)) return;
		shaped.add(at);
		if (tall !== d.h) untrack(() => ((drawings[at] = fit($state.snapshot(d) as FreeDrawing)), keep()));
	});
	const undo = () => {
		const prev = undos.pop();
		if (prev) (drawings[at] = prev), keep(), (sel = []);
	};

	// The stroke being drawn, in the drawing's units.
	let svg = $state<SVGSVGElement>();
	let pending = $state<FreeStroke | null>(null);
	const toDrawing = (e: PointerEvent) => {
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg!.getScreenCTM()!.inverse());
		// A mouse or a finger has no pressure worth reading: full. A pen's own.
		return [p.x, p.y, e.pointerType === 'pen' ? e.pressure || 0.5 : 1] as [number, number, number];
	};
	// Move (owner, 2026-11-17: several at once, grouped): what is picked (`sel`, indices), how far it is dragged
	// (`dragging`), and a box dragged on the empty paper to pick what it touches (`marquee`; `add`: Shift or Ctrl held).
	let sel = $state<number[]>([]);
	let dragging = $state<{ from: [number, number]; dx: number; dy: number } | null>(null);
	let marquee = $state<{ from: [number, number]; to: [number, number]; add: boolean } | null>(null);
	const oneGroup = $derived(sel.length > 0 && !!d.strokes[sel[0]!]?.group && withGroup(d.strokes, sel[0]!).length === sel.length);
	const group = () => sel.length > 1 && change({ ...d, strokes: regroup(d.strokes, sel, Math.random().toString(36).slice(2, 10)) });
	const ungroup = () => sel.some((k) => d.strokes[k]?.group) && change({ ...d, strokes: regroup(d.strokes, sel, null) });
	/** Delete (owner, 2026-11-23): the picked strokes taken out. */
	const removeSel = () => sel.length > 0 && (change({ ...d, strokes: d.strokes.filter((_, k) => !sel.includes(k)) }), (sel = []));
	const pickTool = (t: Tool) => ((tool = t), commitText(), (sel = []));
	// Shapes: where the drag began.
	let shapeFrom: [number, number] = [0, 0];
	// Text: where the words go (drawing units), and where their box shows on screen.
	let typing = $state<{ x: number; y: number; left: number; top: number } | null>(null);
	let words = $state('');
	let canvasBox = $state<HTMLDivElement>();
	function down(e: PointerEvent) {
		if (e.button !== 0) return;
		const p = toDrawing(e);
		const xy: [number, number] = [p[0], p[1]];
		if (typing) commitText();
		if (tool === 'pick') {
			const i = hitStroke(d.strokes, xy);
			if (i < 0) return say('Click something drawn to take its colour.');
			ink = d.strokes[i]!.colour;
			pickTool('draw');
			return;
		}
		if (tool === 'fill') {
			const i = closedAround(d.strokes, xy);
			if (i < 0) return say('Click inside a closed line or shape to fill it.');
			const fill: FreeStroke = { brush: 'fill', colour: ink, size: 1, points: d.strokes[i]!.points.map(([x, y]): [number, number, number] => [x, y, 1]) };
			change({ ...d, strokes: [...d.strokes.slice(0, i), fill, ...d.strokes.slice(i)] }); // under its line
			return;
		}
		if (tool === 'text') {
			const r = canvasBox!.getBoundingClientRect();
			[typing, words] = [{ x: Math.round(xy[0]), y: Math.round(xy[1]), left: e.clientX - r.left, top: e.clientY - r.top }, ''];
			e.preventDefault(); // the box gets the keys, not the paper
			return;
		}
		svg!.setPointerCapture(e.pointerId);
		if (tool === 'move') {
			const i = hitStroke(d.strokes, xy);
			const add = e.shiftKey || e.ctrlKey || e.metaKey;
			const inSel = selBox && xy[0] >= selBox[0] && xy[0] <= selBox[2] && xy[1] >= selBox[1] && xy[1] <= selBox[3];
			if (i < 0 && (add || !inSel)) {
				if (!add) sel = [];
				marquee = { from: xy, to: xy, add };
				return;
			}
			if (i >= 0) {
				const g = withGroup(d.strokes, i);
				const has = g.every((k) => sel.includes(k));
				if (add) return void (sel = has ? sel.filter((k) => !g.includes(k)) : [...sel, ...g].sort((a, b) => a - b));
				if (!has) sel = g;
			}
			dragging = { from: xy, dx: 0, dy: 0 }; // the picked ones, or a drag inside their box
			return;
		}
		if (tool === 'shapes') {
			shapeFrom = xy;
			pending = { brush, colour: ink, size, points: shapePoints(shape, xy, xy) };
			return;
		}
		pending = { brush: tool === 'erase' ? 'eraser' : brush, colour: ink, size, points: addPoint([], p) };
	}
	function move(e: PointerEvent) {
		if (dragging) {
			const [x, y] = toDrawing(e);
			[dragging.dx, dragging.dy] = [x - dragging.from[0], y - dragging.from[1]];
			return;
		}
		if (marquee) {
			const [x, y] = toDrawing(e);
			marquee.to = [x, y];
			return;
		}
		if (!pending) return;
		if (tool === 'shapes') {
			const [x, y] = toDrawing(e);
			pending.points = shapePoints(shape, shapeFrom, [x, y]);
			return;
		}
		// Every point the pointer passed since the last event: a fast hand stays smooth.
		for (const c of e.getCoalescedEvents?.() ?? [e]) pending.points = addPoint(pending.points, toDrawing(c));
	}
	function up() {
		if (dragging) {
			const { dx, dy } = dragging;
			dragging = null;
			if (dx || dy) change({ ...d, strokes: d.strokes.map((s, k) => (sel.includes(k) ? moveStroke(s, dx, dy) : s)) });
			return;
		}
		if (marquee) {
			const { from, to, add } = marquee;
			marquee = null;
			const got = inBox(d.strokes, from, to);
			sel = add ? [...new Set([...sel, ...got])].sort((a, b) => a - b) : got;
			return;
		}
		if (pending) change({ ...d, strokes: [...d.strokes, $state.snapshot(pending) as FreeStroke] });
		pending = null;
	}
	function commitText() {
		const t = typing;
		typing = null;
		if (t && words.trim()) change({ ...d, strokes: [...d.strokes, { brush: 'text', colour: ink, size: size * 6, points: [[t.x, t.y, 1]], text: words.trim() }] });
	}
	const shown = $derived.by(() => {
		let strokes = d.strokes;
		if (dragging) strokes = strokes.map((s, k) => (sel.includes(k) ? moveStroke(s, dragging!.dx, dragging!.dy) : s));
		return pending || dragging ? { ...d, strokes: pending ? [...strokes, pending] : strokes } : d;
	});
	const selBox = $derived(boxOf(shown.strokes, sel));

	function onkey(e: KeyboardEvent) {
		if ((e.target as Element).closest?.('input, textarea, select')) return;
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
			e.preventDefault(); // the dashboard's own undo leaves this window alone
			undo();
		}
		// Delete or Backspace takes out what is picked.
		if ((e.key === 'Delete' || e.key === 'Backspace') && tool === 'move' && sel.length) {
			e.preventDefault();
			removeSel();
		}
		// Group and Ungroup, as in design programs.
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g' && tool === 'move') {
			e.preventDefault();
			if (e.shiftKey) ungroup();
			else group();
		}
	}
	$effect(() => {
		window.addEventListener('keydown', onkey, true);
		return () => window.removeEventListener('keydown', onkey, true);
	});

	// A photo under the drawing: kept in gro's picture store; the paper takes its shape.
	let input = $state<HTMLInputElement>();
	async function photo(file: File | undefined) {
		if (!file?.type.startsWith('image/')) return;
		const img = await createImageBitmap(file).catch(() => null);
		if (!img) return;
		change({ ...d, photo: await keepPicture(file), h: single ? d.h : Math.round((WIDTH * img.height) / img.width) });
	}
	const noPhoto = () => change({ ...d, photo: undefined, h: single ? d.h : blankFree().h });

	async function clear() {
		if (!d.strokes.length || !(await ask('Clear this drawing?', 'Ctrl+Z brings it back while this window is open.', 'Clear'))) return;
		change({ ...d, strokes: [] });
	}
	function newDrawing() {
		drawings = [...drawings, blankFree()];
		at = drawings.length - 1;
		undos = [];
		keep();
	}
	async function deleteDrawing(which = at) {
		if (!(await ask(`Delete drawing ${which + 1}?`, drawings.length > 1 ? 'The others stay.' : 'A blank one takes its place.', 'Delete'))) return;
		drawings = drawings.length > 1 ? drawings.filter((_, k) => k !== which) : [blankFree()];
		at = Math.min(which < at ? at - 1 : at, drawings.length - 1);
		undos = [];
		keep();
	}

	let exporting = $state(false);
	/** The photo written into the file, so it opens anywhere. */
	async function photoData(): Promise<string | undefined> {
		if (!d.photo) return undefined;
		const blob = await fetch(d.photo).then((r) => r.blob()).catch(() => null);
		return blob ? await new Promise<string>((ok) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.readAsDataURL(blob); }) : undefined;
	}
	const focusIt = (el: HTMLInputElement) => void setTimeout(() => el.focus());
	const exportSvg = async () => download(new Blob([freeFile(d, await photoData())], { type: 'image/svg+xml' }), `drawing-${at + 1}.svg`);
	const png = async () => svgPng(freeFile(d, await photoData()));
	const exportPng = async () => {
		const b = await png();
		if (b) download(b, `drawing-${at + 1}.png`);
	};
</script>

<Studio>
	{#snippet top()}
		<button class="btn" onclick={undo} title="Undo (Ctrl+Z)"><Icon name="undo" />Undo</button>
		<button class="btn" onclick={clear}><Icon name="trash" />Clear</button>
		{#if sendFrom !== 'motion'}<SendTo from={sendFrom ?? (single ? 'story' : 'sketch')} parcel={() => ({ kind: 'free', name: `Drawing ${at + 1}`, data: $state.snapshot(d) })} png={png} />{/if}
		{#if sendFrom !== 'motion'}<button class="btn opens" aria-expanded={exporting} onclick={() => (exporting = !exporting)}>Export<Icon name="down" /></button>{/if}
	{/snippet}
	{#snippet rail()}
		{#each TOOLS as [t, icon, label] (t)}<button class="tool" aria-pressed={tool === t} title={HINTS[t]} onclick={() => pickTool(t)}><Icon name={icon} />{label}</button>{/each}
	{/snippet}
	{#snippet side()}
		{#if tool === 'move'}
			<div class="part">
				<span class="row"><span class="caption">Selection</span><span class="value">{sel.length ? `${sel.length} picked` : 'None'}</span></span>
				<div class="brushes">
					<button disabled={sel.length < 2 || oneGroup} title="Group (Ctrl+G)" onclick={group}><Icon name="group" />Group</button>
					<button disabled={!sel.some((k) => d.strokes[k]?.group)} title="Ungroup (Ctrl+Shift+G)" onclick={ungroup}><Icon name="ungroup" />Ungroup</button>
					<button disabled={!sel.length} title="Delete (Delete key)" onclick={removeSel}><Icon name="trash" />Delete</button>
				</div>
			</div>
		{/if}
		<div class="part" class:off={tool !== 'draw' && tool !== 'shapes'}>
			<span class="caption">Brush</span>
			<div class="brushes" role="group" aria-label="Brush">
				{#each PENS as [b, icon, label] (b)}<button aria-pressed={brush === b} onclick={() => ((brush = b), tool !== 'shapes' && (tool = 'draw'))}><Icon name={icon} />{label}</button>{/each}
			</div>
		</div>
		{#if tool === 'shapes'}
			<div class="part">
				<span class="caption">Shape</span>
				<div class="seg" role="group" aria-label="Shape">
					{#each SHAPES as [k, label] (k)}<button aria-pressed={shape === k} onclick={() => (shape = k)}>{label}</button>{/each}
				</div>
			</div>
		{/if}
		<label class="part"><span class="row"><span class="caption">{tool === 'text' ? 'Text size' : 'Size'}</span><span class="value">{tool === 'text' ? size * 6 : size} px</span></span><input class="slider" type="range" min="1" max="40" aria-label="Size" bind:value={size} /></label>
		<div class="part">
			<span class="caption">Colour</span>
			<Inks value={ink} onpick={(c) => (ink = c)} {values} {set} />
		</div>
		<label class="paper" title="The background's colour, or transparent"><span class="caption">Background</span><span class="swatch" style:background={paper === 'none' ? CHECKER.replace('24px 24px', '8px 8px') : paper}><input type="color" use:picker={clearPaper} aria-label="Background colour" value={paper === 'none' ? PAPER.toLowerCase() : paper.toLowerCase()} onchange={(e) => change({ ...d, paper: e.currentTarget.value.toUpperCase() === PAPER ? undefined : e.currentTarget.value.toUpperCase() })} /></span></label>
		<div class="bar">
			<button class="btn small" onclick={() => input?.click()}><Icon name="image" />{d.photo ? 'Other photo' : 'Draw on a photo'}</button>
			<label class="snow" title="Copies turned and mirrored round the middle, as in a kaleidoscope"><span class="caption">Snowflake</span>
				<select class="input" aria-label="Snowflake" value={d.parts ?? 0} onchange={(e) => change({ ...d, parts: Number(e.currentTarget.value) || undefined })}>
					{#each PARTS as n (n)}<option value={n}>{n ? `${n} parts` : 'Off'}</option>{/each}
				</select>
			</label>
			{#if d.photo}<button class="btn small ghost" onclick={noPhoto}>No photo</button>{/if}
			<span class="gap hint" aria-live="polite">{note || (tool === 'draw' ? (brush === 'pen' ? HINTS.draw : brush === 'pencil' ? 'Thin and grainy, like graphite on paper.' : 'A flat tip: broad one way, thin the other; its ink darkens what is under it.') : HINTS[tool])}</span>
		</div>
		{#if iconOn}<IconMaker kind="free" data={{ ...d, paper }} {values} {set} bind:box={iconBox} />{/if}
		<input type="file" accept="image/*" hidden aria-label="Photo" bind:this={input} onchange={(e) => (photo(e.currentTarget.files?.[0]), (e.currentTarget.value = ''))} />
	{/snippet}
	{#if exporting}
		<div class="pane" aria-label="Export">
			<span class="group">Download as</span>
			<button class="btn small" onclick={exportSvg}><Icon name="download" />SVG</button>
			<button class="btn small" onclick={exportPng}><Icon name="download" />PNG (2400 px)</button>
		</div>
	{/if}

	<div class="canvas" class:fixed={!fills} bind:this={canvasBox} bind:clientWidth={cw} bind:clientHeight={ch} style:background={fills ? ground : undefined}>
		{#if typing}<input class="input words" aria-label="Words" placeholder="Type, then Enter" style:left="{typing.left}px" style:top="{typing.top}px" bind:value={words} use:focusIt onkeydown={(e) => (e.key === 'Enter' ? commitText() : e.key === 'Escape' && (e.stopPropagation(), (typing = null)))} />{/if}
		<svg bind:this={svg} viewBox="0 {(d.h - tall) / 2} {d.w} {tall}" class="tool-{tool}" role="application" aria-label="Drawing" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
			{@html freeSvg(shown, shown.photo, `e${at}-`)}
			{#if under}<g opacity="0.35" pointer-events="none">{@html under}</g>{/if}
			{#if d.parts}{#each Array.from({ length: d.parts }, (_, k) => (Math.PI * 2 * k) / d.parts!) as t (t)}<line class="guide" x1={d.w / 2} y1={d.h / 2} x2={d.w / 2 + Math.sin(t) * d.w} y2={d.h / 2 - Math.cos(t) * d.w} />{/each}{/if}
			{#if tool === 'move' && selBox}<rect class="picked" x={selBox[0]} y={selBox[1]} width={selBox[2] - selBox[0]} height={selBox[3] - selBox[1]} />{/if}
			{#if marquee}<rect class="marquee" x={Math.min(marquee.from[0], marquee.to[0])} y={Math.min(marquee.from[1], marquee.to[1])} width={Math.abs(marquee.to[0] - marquee.from[0])} height={Math.abs(marquee.to[1] - marquee.from[1])} />{/if}
			{#if iconOn && iconBox}<IconFrame box={iconBox} view={[-d.w * 4, -d.h * 4, d.w * 9, d.h * 9]} />{/if}
		</svg>
	</div>

	{#if !single}
	<div class="drawings" aria-label="Drawings">
		{#each drawings as one, i (i)}
			<span class="page">
				<button class="thumb" aria-pressed={i === at} aria-label="Drawing {i + 1}" onclick={() => ((at = i), (undos = []), keep())}>
					<svg viewBox="0 0 {one.w} {one.h}" aria-hidden="true">{@html freeSvg(one, one.photo, `t${i}-`)}</svg>
				</button>
				<button class="drop" aria-label="Delete drawing {i + 1}" title="Delete drawing" onclick={() => deleteDrawing(i)}><Icon name="x" /></button>
			</span>
		{/each}
		<button class="thumb add" aria-label="New drawing" title="New drawing" onclick={newDrawing}><Icon name="plus" /></button>
		<span class="gap"></span>
		<button class="btn small ghost" onclick={() => deleteDrawing()}><Icon name="trash" />Delete drawing</button>
	</div>
	{/if}
</Studio>

<style>
	.bar,
	.drawings {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.bar :global(svg.i),
	.drawings :global(svg.i),
	.pane :global(svg.i) {
		width: 15px;
		height: 15px;
	}



	.gap {
		flex: 1;
		min-width: 8px;
	}

	.hint {
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
		text-align: center;
	}

	/* The settings column's parts (owner, 2026-11-16, as the mockup): a small caption over each. */
	.part {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.part.off {
		opacity: 0.45;
	}

	.part .row {
		display: flex;
		justify-content: space-between;
	}

	.part .value {
		color: var(--page-muted);
	}

	.slider {
		accent-color: var(--accent);
	}

	.brushes {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
	}

	.brushes button {
		all: unset;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px 10px;
		border-radius: var(--radius-sm);
		background: var(--well);
		color: var(--page-muted);
		font-weight: 600;
		cursor: pointer;
	}

	.brushes button[aria-pressed='true'] {
		color: var(--text);
		box-shadow: inset 0 0 0 1.5px var(--accent);
	}

	.brushes button:disabled {
		opacity: 0.45;
		cursor: default;
	}

	.brushes button:focus-visible {
		outline: 2px solid var(--focus);
	}

	.brushes :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	/* Text's box, where the words will go. */
	.words {
		position: absolute;
		transform: translateY(-100%);
		width: 220px;
		z-index: 2;
	}

	.canvas svg.tool-move {
		cursor: move;
	}

	.canvas svg.tool-text {
		cursor: text;
	}

	.canvas svg.tool-fill,
	.canvas svg.tool-pick {
		cursor: copy;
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

	/* The paper: the whole canvas, the drawing in the middle as big as the window allows. */
	.canvas {
		position: relative;
		flex: 1;
		min-height: 200px;
		display: grid;
		place-items: center;
		border-radius: var(--radius);
		background: var(--section);
		overflow: hidden;
	}

	/* A frame or a photo of its own shape: on the dark, a little room round it. */
	.canvas.fixed {
		padding: 10px;
	}

	.canvas svg {
		width: 100%;
		height: 100%;
		touch-action: none;
		cursor: crosshair;
	}

	/* The background's colour: one round swatch beside its caption, gro's picker on a click. */
	.paper {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.swatch {
		position: relative;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		box-shadow: var(--bead);
	}

	.swatch input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}

	.swatch:focus-within {
		outline: 2px solid var(--focus);
	}

	.snow {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.snow .input {
		width: auto;
	}

	/* What Move has picked: a frame round it in the accent; the box being dragged to pick, faintly filled. */
	.picked,
	.marquee {
		fill: none;
		stroke: var(--accent);
		stroke-width: 1.5;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}

	.marquee {
		fill: color-mix(in srgb, var(--accent) 12%, transparent);
		stroke-dasharray: 4 3;
	}

	/* Where each part of a Snowflake begins, faint, while drawing only. */
	.guide {
		stroke: rgb(0 0 0 / 0.12);
		stroke-width: 2;
		pointer-events: none;
	}

	.thumb {
		all: unset;
		width: 56px;
		height: 56px;
		display: grid;
		place-items: center;
		border-radius: var(--radius-sm);
		background: var(--well);
		cursor: pointer;
	}

	.thumb svg {
		width: 80%;
		height: 80%;
	}

	.thumb[aria-pressed='true'] {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.thumb:focus-visible {
		outline: 2px solid var(--focus);
	}

	.add {
		color: var(--page-muted);
	}
</style>
