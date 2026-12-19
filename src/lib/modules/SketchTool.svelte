<script lang="ts">
	// Vector Sketch's window (owner's calls, 2026-10-06; rules in sketch.ts): drawing along a grid of dots. Tools:
	// Line, Arc, Arc the other way and Curve (click dot to dot; each click carries on from the last, and switching
	// between these four mid-stroke changes only the next segment, as in Dotgrid; a curve takes a bend point then an end; Esc, Enter, a double-click or the same dot again ends it), Fill (a cell's middle
	// fills it, near a corner its triangle; again takes it off) and Erase (click a shape). Colour (the palette's
	// first, or any), thickness, round or square ends and mirroring apply to what is drawn next (mirroring to the
	// whole drawing). Several drawings, each exported as SVG or PNG. Kept in the module's values.
	// Free draw: hold and move; every dot the pointer comes close to joins the line, straight from the last one.
	// Shapes (owner, 2026-10-12, "like architects play with Lego"): pick a form, drag across the grid to place it; an
	// outline until filled. Fill is a paint bucket: the area closed off by lines and outlines where it is clicked; a
	// shape or a filled area clicked again takes the colour, or empties in the same colour. Move shows every line dot.
	// Move: click a shape to select it, drag it, drag a corner to resize (whole cells); Turn, Flip, To front, To back,
	// Delete; a colour recolours it; arrows nudge, R turns, Delete removes. Drag a dot of a drawn line to move it,
	// with every line through it. Shift or Ctrl + click picks more; Group (Ctrl+G) makes them one, picked and moved
	// together, as in Sketch (owner's list, 2026-11-23).
	import { download } from '#lib/download.js';
	import { untrack } from 'svelte';
	import { picker } from '#lib/ColourPicker.svelte';
	import Icon from '#lib/Icon.svelte';
	import Modal from '#lib/Modal.svelte';
	import { toBody } from '#lib/portal.js';
	import Inks from '#lib/modules/Inks.svelte';
	import { kaleidoscope, PARTS } from '#lib/modules/draw.js';
	import { getApp } from '#lib/app.js';
	import { ask } from '#lib/ask.svelte.js';
	import { DEFAULT_LOOK, paletteOf } from '#lib/theme.js';
	import { blank, blockD, groupBlocks, groupOf, moveBlocks, blockPaint, boxBetween, fillD, fitCols, floodArea, FORMS, widen, linePoints, mirrors, moveDot, nearDot, onLine, pixel, readDrawings, reorder, resizeBlock, SIZES, straighten, strokeD, toSvg, turnBlock, type Block, type Drawing, type Form, type Mirror, type Point, type SegKind, type Shape, type Stroke } from '#lib/modules/sketch.js';
	import Studio from '#lib/modules/Studio.svelte';
	import SendTo from '#lib/modules/SendTo.svelte';
	import { svgPng } from '#lib/modules/topng.js';
	import IconFrame from '#lib/modules/IconFrame.svelte';
	import IconMaker from '#lib/modules/IconMaker.svelte';

	// `iconOn`: draw's Icon switch (owner, 2026-11-16; Icon was a mode of its own, this tool on a 24 × 24 grid): the
	// icon framed on the canvas, and made in the settings (IconMaker).
	let { values, set, iconOn = false }: { values: Record<string, unknown>; set: (key: string, value: string) => void; iconOn?: boolean } = $props();
	let iconBox = $state<[number, number, number] | null>(null);
	const app = getApp();
	// Read once: the tool is made fresh each time the window opens, and keeps its own state from there.
	const stored = (key: string) => values[key];

	const [listKey, atKey] = ['drawings', 'at'];
	const first = readDrawings(stored(listKey));
	let drawings = $state(first);
	let at = $state(Math.min(Number(stored(atKey)) || 0, first.length - 1));
	const d = $derived(drawings[at]!);
	const keep = () => (set(listKey, JSON.stringify(drawings)), set(atKey, String(at)));

	// The dots fill the whole drawing space on any screen (owner, 2026-10-21; rules in sketch.ts): the Grid sets how
	// many tall, the window's shape how many across. A drawing made in a window of another shape widens or narrows
	// evenly on both sides when opened here (no Undo step: nothing drawn changes), never losing a drawn column. Only
	// when a drawing opens or the browser window changes size: a toolbar row coming or going (Move's) must not shift
	// what is being drawn.
	let room = $state({ w: 0, h: 0 });
	let screen = $state(0); // counts the browser window's resizes
	let fitted = '';
	$effect(() => {
		const onResize = () => screen++;
		addEventListener('resize', onResize);
		return () => removeEventListener('resize', onResize);
	});
	$effect(() => {
		const { w, h } = room;
		const key = `${at}|${screen}|${drawings[at]!.rows}`; // and a new Grid (how many tall)
		if (!w || !h || key === fitted) return;
		fitted = key;
		const now = untrack(() => drawings[at]!);
		const cols = fitCols(now, (w / h) * (now.rows + 1) - 1); // the viewBox keeps half a cell round the dots
		if (cols !== now.cols) {
			drawings[at] = widen(now, cols);
			keep();
		}
	});

	type Tool = SegKind | 'free' | 'pixel' | 'fill' | 'shapes' | 'move' | 'erase';
	const TOOLS: [Tool, string, string][] = [['line', 'line', 'Line'], ['arc', 'arc', 'Arc'], ['arcr', 'arcr', 'Arc the other way'], ['curve', 'curve', 'Curve'], ['free', 'pen', 'Free draw'], ['fill', 'bucket', 'Fill'], ['shapes', 'shapes', 'Shapes'], ['move', 'pointer', 'Move'], ['erase', 'eraser', 'Erase']];
	let form = $state<Form>('rect');
	let tool = $state<Tool>('line');
	let colour = $state('');
	const ink = $derived(colour || paletteOf(app?.look() ?? DEFAULT_LOOK)[4]); // the palette's text colour to start, seen on the paper
	/** Names short enough for the tools' column. */
	const SHORT: Partial<Record<Tool, string>> = { arcr: 'Arc back', free: 'Free' };
	let width = $state(5); // tenths of a cell
	let cap = $state<'round' | 'square'>('round');

	// Undo: earlier states of the drawing, in this window only.
	let undos: Drawing[] = [];
	function change(next: Drawing) {
		undos = [...undos.slice(-80), $state.snapshot(d) as Drawing];
		drawings[at] = next;
		keep();
	}
	function undo() {
		if (pending) return void (pending = null);
		const prev = undos.pop();
		if (prev) (drawings[at] = prev), keep(), (picked = []);
	}

	// The stroke being drawn, the curve's bend point, and the dot under the pointer.
	let pending = $state<Stroke | null>(null);
	let bend = $state<Point | null>(null);
	let hover = $state<Point | null>(null);
	let svg = $state<SVGSVGElement>();
	const toGrid = (e: PointerEvent | MouseEvent) => {
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg!.getScreenCTM()!.inverse());
		return [p.x, p.y] as Point;
	};
	const dot = (p: Point): Point => [Math.max(0, Math.min(d.cols, Math.round(p[0]))), Math.max(0, Math.min(d.rows, Math.round(p[1])))];

	function finish() {
		if (pending?.segs.length) change({ ...d, shapes: [...d.shapes, pending] });
		[pending, bend] = [null, null];
	}

	// Free draw: where the pointer last was, and every point on the way since then (a fast hand skips no dot).
	let was: Point | null = null;
	function freeMove(g: Point) {
		if (!pending || !was) return;
		const n = Math.ceil(Math.hypot(g[0] - was[0], g[1] - was[1]) / 0.1);
		for (let i = 1; i <= n; i++) {
			const q = nearDot([was[0] + ((g[0] - was[0]) * i) / n, was[1] + ((g[1] - was[1]) * i) / n], d.cols, d.rows);
			const last = pending.segs.at(-1)?.to ?? pending.from;
			if (q && (q[0] !== last[0] || q[1] !== last[1])) pending.segs.push({ kind: 'line', to: q });
		}
		was = g;
	}
	function freeEnd() {
		if (tool !== 'free' || !pending) return;
		pending = straighten(pending);
		was = null;
		finish();
	}

	// Shapes and Move: the shape selected (its place in the list), and what a drag is doing. While dragging, `temp`
	// is the drawing as it would be; it is kept when the pointer lets go.
	let picked = $state<number[]>([]);
	// Another drawing open: nothing picked on it.
	$effect(() => {
		void at;
		untrack(() => (picked = []));
	});
	/** One shape picked: what Turn, Flip, the corners and the order work on. */
	const sel = $derived(picked.length === 1 ? picked[0]! : null);
	const oneGroup = $derived(picked.length > 1 && !!(d.shapes[picked[0]!] as Block | undefined)?.group && groupOf(d, picked[0]!).length === picked.length);
	const group = () => picked.length > 1 && change(groupBlocks(d, picked, Math.random().toString(36).slice(2, 10)));
	const ungroup = () => picked.some((k) => (d.shapes[k] as Block | undefined)?.group) && change(groupBlocks(d, picked, null));
	let temp = $state<Drawing | null>(null);
	let drag: { mode: 'new' | 'move' | 'resize' | 'dot'; start: Point; corner?: 'tl' | 'tr' | 'bl' | 'br'; dot?: Point } | null = null;
	const shown = $derived(temp ?? d);
	const selected = $derived(sel !== null && shown.shapes[sel]?.kind === 'block' ? (shown.shapes[sel] as Block) : null);
	const withBlock = (i: number, b: Block): Drawing => ({ ...d, shapes: d.shapes.map((s, k) => (k === i ? b : s)) });
	function dragMove(g: Point) {
		if (!drag) return;
		if (drag.mode === 'new') temp = { ...d, shapes: [...d.shapes, { kind: 'block', form, ...boxBetween(drag.start, g, d.cols, d.rows), rot: 0, flip: false, colour: ink, width: width / 10 }] };
		else if (drag.mode === 'move' && picked.length) temp = moveBlocks(d, picked, g[0] - drag.start[0], g[1] - drag.start[1]);
		else if (drag.mode === 'resize' && sel !== null) temp = withBlock(sel, resizeBlock(d.shapes[sel] as Block, drag.corner!, g, d.cols, d.rows));
		else if (drag.mode === 'dot') temp = moveDot(d, drag.dot!, dot(g));
	}
	function dragEnd() {
		if (!drag) return;
		const made = drag.mode === 'new';
		if (temp && JSON.stringify(temp) !== JSON.stringify(d)) {
			change(temp);
			if (made) picked = [d.shapes.length - 1];
		}
		[drag, temp] = [null, null];
	}
	const act = (f: (b: Block) => Block) => sel !== null && selected && change(withBlock(sel, f(selected)));
	const order = (to: 'front' | 'back') => {
		if (sel === null) return;
		change(reorder(d, sel, to));
		picked = [to === 'front' ? d.shapes.length - 1 : 0];
	};
	const removeSel = () => picked.length > 0 && (change({ ...d, shapes: d.shapes.filter((_, k) => !picked.includes(k)) }), (picked = []));
	/** A colour picked with a shape selected recolours it, and is the colour for what comes next. */
	function pick(c: string) {
		colour = c;
		if (tool === 'move' && picked.length) change({ ...d, shapes: d.shapes.map((s, k) => (s.kind === 'block' && picked.includes(k) ? { ...s, colour: c } : s)) });
	}

	/**
	 * Fill, a paint bucket. A shape clicked takes the colour inside (the same colour again empties it); a filled area
	 * clicked takes the colour (or goes, in the same colour); anywhere else, the area closed off by the lines and the
	 * shapes' outlines around the click is filled (`floodArea`), worked out on a picture of them, mirrors included.
	 */
	function bucket(e: PointerEvent, g: Point) {
		const i = Number((e.target as Element).closest('[data-i]')?.getAttribute('data-i'));
		const hit: Shape | undefined = (e.target as Element).closest('[data-i]') ? d.shapes[i] : undefined;
		if (hit?.kind === 'block') {
			const next: Block = hit.width === undefined ? { ...hit, colour: ink } : { ...hit, fill: hit.fill === ink ? undefined : ink };
			return change({ ...d, shapes: d.shapes.map((s, k) => (k === i ? next : s)) });
		}
		if (hit?.kind === 'area' || hit?.kind === 'fill') return change({ ...d, shapes: hit.colour === ink ? d.shapes.filter((_, k) => k !== i) : d.shapes.map((s, k) => (k === i ? { ...hit, colour: ink } : s)) });
		const scale = Math.max(12, Math.min(48, Math.round(768 / d.cols)));
		const [w, h] = [d.cols * scale, d.rows * scale];
		const c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true })!;
		const flips: [number, number, number, number, number, number][] = d.parts ? kaleidoscope(d.parts, d.cols / 2, d.rows / 2) : [[1, 0, 0, 1, 0, 0]];
		if (!d.parts && (d.mirror === 'x' || d.mirror === 'xy')) flips.push([-1, 0, 0, 1, d.cols, 0]);
		if (!d.parts && (d.mirror === 'y' || d.mirror === 'xy')) flips.push([1, 0, 0, -1, 0, d.rows]);
		if (!d.parts && d.mirror === 'xy') flips.push([-1, 0, 0, -1, d.cols, d.rows]);
		for (const m of flips) {
			c.setTransform(scale, 0, 0, scale, 0, 0);
			c.transform(...m);
			for (const s of d.shapes) {
				if (s.kind === 'stroke') {
					Object.assign(c, { lineWidth: s.width, lineCap: s.cap, lineJoin: s.cap === 'round' ? 'round' : 'miter', strokeStyle: '#000' });
					c.stroke(new Path2D(strokeD(s)));
				} else if (s.kind === 'block') {
					const p = new Path2D(blockD(s)), paint = blockPaint(s);
					if (paint.fill !== 'none') (c.fillStyle = '#000'), c.fill(p);
					if (paint.width) Object.assign(c, { lineWidth: paint.width, lineJoin: 'round', strokeStyle: '#000' }), c.stroke(p);
				}
			}
		}
		const px = c.getImageData(0, 0, w, h).data;
		const walls = new Uint8Array(w * h);
		for (let k = 0; k < w * h; k++) walls[k] = px[k * 4 + 3]! > 40 ? 1 : 0;
		const area = floodArea(walls, w, h, Math.floor(g[0] * scale), Math.floor(g[1] * scale), scale, Math.max(1, Math.round(scale * 0.08)));
		if (area) change({ ...d, shapes: [...d.shapes, { kind: 'area', d: area, colour: ink }] });
	}

	// Pixel (ikon): a square filled, or emptied when it already has this colour; a drag carries on doing the same.
	let painting: 'fill' | 'empty' | null = null;
	function paintPixel(g: Point, first: boolean) {
		const c: Point = [Math.max(0, Math.min(d.cols - 1, Math.floor(g[0]))), Math.max(0, Math.min(d.rows - 1, Math.floor(g[1])))];
		if (first) painting = d.shapes.some((s) => s.kind === 'fill' && s.part === 'full' && s.cell[0] === c[0] && s.cell[1] === c[1] && s.colour === ink) ? 'empty' : 'fill';
		const next = pixel(d, c, painting === 'fill' ? ink : undefined);
		if (JSON.stringify(next) === JSON.stringify(d)) return;
		if (first) change(next);
		else (drawings[at] = next), keep(); // one Undo step for the whole drag
	}

	function press(e: PointerEvent) {
		if (e.button !== 0) return;
		const g = toGrid(e);
		if (tool === 'pixel') {
			svg!.setPointerCapture(e.pointerId);
			return paintPixel(g, true);
		}
		if (tool === 'shapes') {
			svg!.setPointerCapture(e.pointerId);
			drag = { mode: 'new', start: g };
			return dragMove(g);
		}
		if (tool === 'move') {
			const el = e.target as Element;
			const corner = el.closest('[data-corner]')?.getAttribute('data-corner') as 'tl' | 'tr' | 'bl' | 'br' | null;
			const i = Number(el.closest('[data-i]')?.getAttribute('data-i'));
			svg!.setPointerCapture(e.pointerId);
			if (corner && sel !== null) return void (drag = { mode: 'resize', start: g, corner });
			const p = dot(g);
			if (onLine(d, p) && Math.hypot(g[0] - p[0], g[1] - p[1]) < 0.35) return void (drag = { mode: 'dot', start: g, dot: p });
			if (el.closest('[data-i]') && d.shapes[i]?.kind === 'block') {
				// A block picks its whole group; Shift or Ctrl adds it to what is picked, or takes it out.
				const members = groupOf(d, i);
				if (e.shiftKey || e.ctrlKey || e.metaKey) picked = picked.includes(i) ? picked.filter((k) => !members.includes(k)) : [...picked, ...members];
				else if (!picked.includes(i)) picked = members;
				if (picked.includes(i)) drag = { mode: 'move', start: g };
				return;
			}
			picked = [];
			return;
		}
		if (tool === 'fill') return bucket(e, g);
		if (tool === 'erase') {
			const i = Number((e.target as Element).closest('[data-i]')?.getAttribute('data-i'));
			if (Number.isInteger(i) && (e.target as Element).closest('[data-i]')) change({ ...d, shapes: d.shapes.filter((_, k) => k !== i) });
			return;
		}
		const p = dot(g);
		if (tool === 'free') {
			finish();
			svg!.setPointerCapture(e.pointerId); // keeps drawing outside the paper
			was = g;
			return void (pending = { kind: 'stroke', from: p, segs: [], colour: ink, width: width / 10, cap });
		}
		if (!pending) return void (pending = { kind: 'stroke', from: p, segs: [], colour: ink, width: width / 10, cap });
		const last = pending.segs.at(-1)?.to ?? pending.from;
		if (p[0] === last[0] && p[1] === last[1] && !bend) return finish(); // the same dot again: done
		if (tool === 'curve' && !bend) return void (bend = p);
		pending.segs.push({ kind: tool, to: p, ...(tool === 'curve' && bend ? { c: bend } : {}) });
		bend = null;
	}

	function onkey(e: KeyboardEvent) {
		if ((e.target as Element).closest?.('input, textarea, select')) return;
		const k = e.key.toLowerCase();
		// Move with shapes picked: arrows nudge them a cell, R turns one, Delete takes them out, Esc lets them go;
		// Ctrl+G groups, Ctrl+Shift+G ungroups.
		if (tool === 'move' && picked.length && (e.ctrlKey || e.metaKey) && k === 'g') return void (e.preventDefault(), e.shiftKey ? ungroup() : group());
		if (tool === 'move' && picked.length && !e.ctrlKey && !e.metaKey) {
			const step: Record<string, Point> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
			if (step[k]) return void (e.preventDefault(), change(moveBlocks(d, picked, step[k]![0], step[k]![1])));
			if (k === 'r' && selected) return void (e.preventDefault(), act((b) => turnBlock(b, d.cols, d.rows)));
			if (k === 'delete' || k === 'backspace') return void (e.preventDefault(), removeSel());
			if (k === 'escape') return void (e.preventDefault(), e.stopPropagation(), (picked = []));
		}
		if ((e.ctrlKey || e.metaKey) && k === 'z') {
			e.preventDefault(); // the dashboard's own undo leaves this window alone
			undo();
		} else if (k === 'escape' && pending) {
			e.preventDefault();
			e.stopPropagation(); // ends the stroke rather than closing the window
			finish();
		} else if (k === 'enter' && pending) finish();
	}
	$effect(() => {
		window.addEventListener('keydown', onkey, true);
		return () => window.removeEventListener('keydown', onkey, true);
	});

	// The stroke being drawn, with a ghost of the next segment to the dot under the pointer.
	const preview = $derived.by(() => {
		if (!pending) return '';
		const ghost = hover && tool !== 'free' && tool !== 'fill' && tool !== 'erase' ? [{ kind: tool as SegKind, to: hover, ...(tool === 'curve' ? { c: bend ?? hover } : {}) }] : [];
		return strokeD({ ...pending, segs: [...pending.segs, ...(bend ? [] : ghost)] });
	});

	async function clear() {
		if (!d.shapes.length || !(await ask('Clear this drawing?', 'Ctrl+Z brings it back while this window is open.', 'Clear'))) return;
		change({ ...d, shapes: [] });
	}
	const resize = (n: number) => change({ ...d, rows: n, shapes: d.shapes }); // how many across follows the window
	const setMirror = (m: Mirror) => change({ ...d, mirror: m, parts: undefined });
	const setParts = (n: number) => change({ ...d, parts: n || undefined, mirror: 'none' });

	function newDrawing() {
		finish();
		drawings = [...drawings, blank(d.cols, d.rows)];
		at = drawings.length - 1;
		undos = [];
		keep();
	}
	async function deleteDrawing(which = at) {
		if (!(await ask(`Delete drawing ${which + 1}?`, drawings.length > 1 ? 'The others stay.' : 'A blank one takes its place.', 'Delete'))) return;
		drawings = drawings.length > 1 ? drawings.filter((_, k) => k !== which) : [blank(d.cols, d.rows)];
		at = Math.min(which < at ? at - 1 : at, drawings.length - 1);
		undos = [];
		keep();
	}

	let exporting = $state(false);

	const fileName = () => (d.name?.trim() || `shapes-${at + 1}`).replace(/[^\p{L}\p{N}-]+/gu, '-');
	const exportSvg = () => download(new Blob([toSvg(d)], { type: 'image/svg+xml' }), `${fileName()}.svg`);
	async function exportPng() {
		const img = new Image();
		img.src = URL.createObjectURL(new Blob([toSvg(d, 1024)], { type: 'image/svg+xml' }));
		await img.decode();
		const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
		c.getContext('2d')!.drawImage(img, 0, 0);
		URL.revokeObjectURL(img.src);
		c.toBlob((b) => b && download(b, `${fileName()}.png`), 'image/png');
	}
	const dots = $derived(Array.from({ length: (d.cols + 1) * (d.rows + 1) }, (_, i) => [i % (d.cols + 1), Math.floor(i / (d.cols + 1))] as Point));
</script>

<Studio>
	{#snippet top()}
		<button class="btn" onclick={undo} title="Undo (Ctrl+Z)"><Icon name="undo" />Undo</button>
		<button class="btn" onclick={clear}><Icon name="trash" />Clear</button>
		<SendTo from="sketch" parcel={() => ({ kind: 'grid', name: d.name || `Shapes ${at + 1}`, data: $state.snapshot(d) })} png={() => svgPng(toSvg(d, 1024))} />
		<button class="btn opens" aria-expanded={exporting} onclick={() => (exporting = !exporting)}>Export<Icon name="down" /></button>
	{/snippet}
	{#snippet rail()}
		{#each TOOLS as [t, icon, label] (t)}
			<button class="tool" aria-pressed={tool === t} aria-label={label} title={label} onclick={() => ((t === 'free' || t === 'fill' || t === 'shapes' || t === 'move' || t === 'erase') && finish(), (bend = null), t !== 'move' && (picked = []), (tool = t))}><Icon name={icon as 'line'} />{SHORT[t] ?? label}</button>
		{/each}
	{/snippet}
	{#snippet side()}
		<!-- Tools, then what is drawn next, then the drawing's own settings; panels end in ▾ (DESIGN, Controls). -->
		<div class="bar" role="toolbar" aria-label="Drawing tools">
			<Inks value={ink} onpick={pick} {values} {set} />
			<label class="width" title="How thick lines and outlines are"><span class="caption">Size <span class="value">{width}</span></span><input class="slider" type="range" min="1" max="20" aria-label="Size" bind:value={width} /></label>
			<div class="seg" role="group" aria-label="Ends">
				<button aria-pressed={cap === 'round'} onclick={() => (cap = 'round')}>Round</button>
				<button aria-pressed={cap === 'square'} onclick={() => (cap = 'square')}>Square</button>
			</div>
		</div>
		{#if tool === 'shapes'}
			<div class="bar">
				<div class="seg forms" role="group" aria-label="Shape">
					{#each FORMS as [f, label] (f)}
						<button aria-pressed={form === f} aria-label={label} title={label} onclick={() => (form = f)}><svg viewBox="-0.1 -0.1 1.2 1.2" aria-hidden="true"><path d={blockD({ kind: 'block', form: f, x: 0, y: 0, w: 1, h: 1, rot: 0, flip: false, colour: '' })} /></svg></button>
					{/each}
				</div>
				<span class="hint">Drag across the grid to place it. Move selects, drags and resizes.</span>
			</div>
		{:else if tool === 'move'}
			<div class="bar">
				{#if selected}
					<button class="btn small" onclick={() => act((b) => turnBlock(b, d.cols, d.rows))} title="A quarter turn (R)">Turn</button>
					<button class="btn small" onclick={() => act((b) => ({ ...b, flip: !b.flip }))}>Flip</button>
					<button class="btn small" onclick={() => order('front')}>To front</button>
					<button class="btn small" onclick={() => order('back')}>To back</button>
					<button class="btn small" onclick={removeSel} title="Delete">Delete</button>
					<button class="btn small" disabled title="Shift or Ctrl + click picks more to group">Group</button>
					<span class="hint">Drag it, or a corner to resize. Arrows nudge it; a colour recolours it. Shift or Ctrl + click picks more.</span>
				{:else if picked.length > 1}
					<button class="btn small" disabled={oneGroup} onclick={group} title="Group (Ctrl+G)">Group</button>
					<button class="btn small" disabled={!picked.some((k) => (d.shapes[k] as Block | undefined)?.group)} onclick={ungroup} title="Ungroup (Ctrl+Shift+G)">Ungroup</button>
					<button class="btn small" onclick={removeSel} title="Delete">Delete</button>
					<span class="hint">{picked.length} picked: drag them together. Arrows nudge them; a colour recolours them.</span>
				{:else}
					<span class="hint">Click a shape to move, resize or turn it. Drag a dot of a line to move it.</span>
				{/if}
			</div>
		{/if}
		<div class="bar">
			<span class="caption">Mirror</span>
			<div class="seg" role="group" aria-label="Mirror">
				{#each [['none', 'Off'], ['x', 'Sides'], ['y', 'Top and bottom'], ['xy', 'Both']] as [m, label] (m)}<button aria-pressed={!d.parts && d.mirror === m} onclick={() => setMirror(m as Mirror)}>{label}</button>{/each}
			</div>
			<label class="snow" title="Copies turned and mirrored round the middle, as in a kaleidoscope"><span class="caption">Snowflake</span>
				<select class="input" aria-label="Snowflake" value={d.parts ?? 0} onchange={(e) => setParts(Number(e.currentTarget.value))}>
					{#each PARTS as n (n)}<option value={n}>{n ? `${n} parts` : 'Off'}</option>{/each}
				</select>
			</label>
			<span class="caption">Grid</span>
			<select class="input size" aria-label="Grid" title="How many dots tall; across, as many as the window fits" value={d.rows} onchange={(e) => resize(Number(e.currentTarget.value))}>
				{#each SIZES as n (n)}<option value={n}>{n} tall</option>{/each}
			</select>
			<span class="gap hint">{tool === 'shapes' || tool === 'move' ? '' : tool === 'free' ? 'Hold and draw: the line goes dot to dot along your hand.' : pending ? (tool === 'curve' && !bend ? 'Click where it bends, then where it ends.' : 'Keep clicking dots. Esc, Enter or the same dot again ends it.') : tool === 'fill' ? 'Click inside an area closed off by lines or shapes to fill it. A shape or a filled area again takes the colour, or empties in the same colour.' : tool === 'pixel' ? 'Click or drag across squares to fill them; over ones of this colour, to empty them.' : tool === 'erase' ? 'Click a shape to take it out.' : 'Click a dot to start.'}</span>
		</div>
		{#if iconOn}<IconMaker kind="grid" data={d} {values} {set} bind:box={iconBox} />{/if}
	{/snippet}
	{#if exporting}
		<div class="pane" aria-label="Export">
			<span class="group">Download as</span>
			<button class="btn small" onclick={exportSvg}><Icon name="download" />SVG</button>
			<button class="btn small" onclick={exportPng}><Icon name="download" />PNG (1024 px)</button>
		</div>
	{/if}

	<div class="canvas" bind:clientWidth={room.w} bind:clientHeight={room.h}>
		<svg
			bind:this={svg}
			viewBox="-0.5 -0.5 {d.cols + 1} {d.rows + 1}"
			class:erasing={tool === 'erase'}
			class:filling={tool === 'fill'}
			role="application"
			aria-label="Drawing, {d.cols} by {d.rows}"
			onpointerdown={press}
			onpointermove={(e) => {
				const g = toGrid(e);
				hover = dot(g);
				if (tool === 'free') freeMove(g);
				if (painting) paintPixel(g, false);
				dragMove(g);
			}}
			onpointerup={() => (freeEnd(), dragEnd(), (painting = null))}
			onpointercancel={() => (freeEnd(), dragEnd(), (painting = null))}
			onpointerleave={() => (hover = null)}
			ondblclick={finish}
		>
			<rect class="paper" x="0" y="0" width={d.cols} height={d.rows} />
			{#each dots as [x, y] (x + ',' + y)}<circle class="dot" cx={x} cy={y} r={x % 4 === 0 && y % 4 === 0 ? 0.08 : 0.05} />{/each}
			{#each mirrors(shown) as t, m (t)}
				<g transform={t || undefined} class:copy={m > 0}>
					<!-- Filled areas at the bottom, then shapes (an empty one still takes a click inside), then lines. -->
					{#each shown.shapes as s, i (i)}
						{#if s.kind === 'fill'}<path data-i={m ? undefined : i} d={fillD(s)} fill={s.colour} />
						{:else if s.kind === 'area'}<path data-i={m ? undefined : i} d={s.d} fill={s.colour} fill-rule="evenodd" />{/if}
					{/each}
					{#each shown.shapes as s, i (i)}
						{#if s.kind === 'block'}
							{@const p = blockPaint(s)}
							<path data-i={m ? undefined : i} data-block="" class:pickable={tool === 'move'} d={blockD(s)} fill={p.fill === 'none' ? 'transparent' : p.fill} stroke={p.width ? p.stroke : undefined} stroke-width={p.width || undefined} stroke-linejoin="round" />
						{/if}
					{/each}
					{#each shown.shapes as s, i (i)}
						{#if s.kind === 'stroke'}<path data-i={m ? undefined : i} d={strokeD(s)} fill="none" stroke={s.colour} stroke-width={s.width} stroke-linecap={s.cap} stroke-linejoin={s.cap === 'round' ? 'round' : 'miter'} />{/if}
					{/each}
					{#if preview}<path class="pending" d={preview} fill="none" stroke={pending!.colour} stroke-width={pending!.width} stroke-linecap={pending!.cap} stroke-linejoin="round" />{/if}
				</g>
			{/each}
			{#if tool === 'move'}
				<!-- Every dot of the drawn lines, to take hold of and move. -->
				{#each linePoints(shown) as [x, y] (x + ',' + y)}<circle class="knot" cx={x} cy={y} r="0.16" />{/each}
			{/if}
			{#if tool === 'move' && picked.length > 1}
				<!-- Several picked: a box round each. -->
				{#each picked as k (k)}
					{@const b = shown.shapes[k]}
					{#if b?.kind === 'block'}<rect class="picked" x={b.x} y={b.y} width={b.w} height={b.h} />{/if}
				{/each}
			{/if}
			{#if tool === 'move' && selected}
				<!-- The shape selected: its box and a handle at each corner to resize it. -->
				<rect class="picked" x={selected.x} y={selected.y} width={selected.w} height={selected.h} />
				{#each [['tl', selected.x, selected.y], ['tr', selected.x + selected.w, selected.y], ['bl', selected.x, selected.y + selected.h], ['br', selected.x + selected.w, selected.y + selected.h]] as [c, x, y] (c)}
					<circle class="handle" data-corner={c} cx={x} cy={y} r="0.28" />
				{/each}
			{/if}
			{#if bend}<circle class="bend" cx={bend[0]} cy={bend[1]} r="0.18" />{/if}
			{#if hover && (tool === 'move' ? onLine(d, hover) : tool !== 'fill' && tool !== 'erase' && tool !== 'shapes')}<circle class="aim" cx={hover[0]} cy={hover[1]} r="0.2" />{/if}
			{#if iconOn && iconBox}<IconFrame box={iconBox} view={[-0.5, -0.5, d.cols + 1, d.rows + 1]} />{/if}
		</svg>
	</div>

	<div class="drawings" aria-label="Drawings">
		{#each drawings as one, i (i)}
			<span class="page">
				<button class="thumb" aria-pressed={i === at} aria-label={one.name || `Drawing ${i + 1}`} title={one.name || undefined} onclick={() => (finish(), (at = i), (undos = []), keep())}>
					<svg viewBox="0 0 {one.cols} {one.rows}" aria-hidden="true">{@html toSvg(one).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>
				</button>
				<button class="drop" aria-label="Delete drawing {i + 1}" title="Delete drawing" onclick={() => deleteDrawing(i)}><Icon name="x" /></button>
			</span>
		{/each}
		<button class="thumb add" aria-label="New drawing" title="New drawing" onclick={newDrawing}><Icon name="plus" /></button>
		<span class="gap"></span>
		<button class="btn small ghost" onclick={() => deleteDrawing()}><Icon name="trash" />Delete drawing</button>
	</div>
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
	.drawings :global(svg.i) {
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

	.width {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.width .slider {
		width: 90px;
		accent-color: var(--accent);
	}

	.size {
		width: auto;
	}

	.snow {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.snow .input {
		width: auto;
	}

	.opens {
		gap: 6px;
	}

	.opens[aria-expanded='true'] {
		background: var(--section);
	}

	/* Export's panel, in the shade its button takes while open (DESIGN, Controls). */
	.pane {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 10px 12px;
		border-radius: var(--radius);
		background: var(--section);
	}

	.pane :global(svg.i) {
		width: 14px;
		height: 14px;
	}

	.opens[aria-expanded='true'] :global(svg.i) {
		transform: rotate(180deg);
	}

	/* The paper: a square as big as the window allows, the dots faint, every fourth a little bigger. */
	.canvas {
		flex: 1;
		min-height: 200px;
		display: grid;
		place-items: center;
		border-radius: var(--radius);
		background: var(--section);
		overflow: hidden;
	}

	.canvas svg {
		width: 100%;
		height: 100%;
		max-height: 100%;
		touch-action: none;
		cursor: crosshair;
	}

	.canvas svg.filling {
		cursor: cell;
	}

	.paper {
		fill: transparent;
	}

	.dot {
		fill: color-mix(in srgb, var(--text) 35%, transparent);
	}

	.copy {
		pointer-events: none;
	}

	.erasing path[data-i] {
		cursor: pointer;
	}

	.erasing path[data-i]:hover {
		opacity: 0.4;
	}

	.pending {
		opacity: 0.75;
		pointer-events: none;
	}

	.aim {
		fill: none;
		stroke: var(--accent);
		stroke-width: 0.06;
		pointer-events: none;
	}

	.bend {
		fill: var(--accent);
		pointer-events: none;
	}

	/* Move: every line dot shown, ringed in the accent. */
	.knot {
		fill: var(--panel);
		stroke: var(--accent);
		stroke-width: 0.06;
		pointer-events: none;
	}

	/* Move: shapes can be taken hold of; the one selected shows its box and corner handles in the accent. */
	.pickable {
		cursor: move;
	}

	.picked {
		fill: none;
		stroke: var(--accent);
		stroke-width: 0.06;
		pointer-events: none;
	}

	.handle {
		fill: var(--accent);
		cursor: nwse-resize;
	}

	.handle[data-corner='tr'],
	.handle[data-corner='bl'] {
		cursor: nesw-resize;
	}

	/* The shapes to pick from, drawn in the text colour. */
	.forms button {
		display: grid;
		place-items: center;
		padding: 5px 9px;
	}

	.forms svg {
		width: 17px;
		height: 17px;
		fill: currentColor;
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
