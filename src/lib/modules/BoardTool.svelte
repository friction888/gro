<script lang="ts">
	// Board's window (owner's calls, 2026-10-06; rules in pinboard.ts): a large board. Paste (Ctrl+V) or drop
	// anything on it, or use Note, Post-it and Image: a link is pinned with its page's title and site icon and opens
	// with a click on its title; a picture's address or file becomes a picture (kept at up to 1000 px); other text a
	// note. Drag a piece to move it, its corner to resize it (pictures keep their shape), double-click a note or
	// post-it to write in it, Delete takes the chosen one out. Drag the empty board or use the wheel to move around,
	// Ctrl+wheel (or a pinch) to zoom; − 100% + and Fit. Ctrl+Z undoes, in this window. Kept in the module's values.
	// Drawing (owner, same day): String (drag from a piece to another; it hangs between them and follows them), Arrow
	// (drag from anywhere to anywhere; an end let go on a piece is tied to it) and Pen (freehand, over anything), in
	// a colour from the palette. Frame (owner, 2026-11-16): drag out a named area behind the rest; dragging it carries
	// what lies in it (`carry`), so a sketch of many pen lines moves as one; a double-click renames it. Pictures are kept apart from the dashboard (/api/images), which holds their address.
	import { setContext, untrack, type Snippet } from 'svelte';
	import Icon, { type IconName } from '#lib/Icon.svelte';
	import { getApp } from '#lib/app.js';
	import { iconColourOn, mix, DEFAULT_LOOK, pairsOf, paletteOf } from '#lib/theme.js';
	import { keepPicture } from '#lib/pictures.js';
	import { isPicture } from '#lib/modules/simple.js';
	import SourceIcon from '#lib/modules/SourceIcon.svelte';
	import { carry, classify, droppedText, farEnough, fit, frameRect, freeSpot, inkD, markD, markDots, noteHtml, pictureSizes, readMarks, readPieces, readView, SIZES, titleOf, toBoard, untie, zoomAt, type End, type Kind, type Mark, type Piece, type View } from '#lib/modules/pinboard.js';
	import Studio from '#lib/modules/Studio.svelte';

	// `onsend`: a piece let go on another board's tab (`data-board-tab`) goes to that board (owner, 2026-10-23).
	let { values, set, onsend, tabs }: { values: Record<string, unknown>; set: (key: string, value: string) => void; onsend?: (p: Piece, tab: number) => void; tabs?: Snippet } = $props();
	const app = getApp();
	setContext('studio-right', true); // the tools on the left, the settings on the right, as draw (Studio.svelte)
	// Read once: the tool is made fresh each time the window opens, and keeps its own state from there.
	const stored = (key: string) => values[key];

	let pieces = $state(readPieces(stored('pieces')));
	let marks = $state(readMarks(stored('marks')));
	type Tool = 'select' | 'string' | 'arrow' | 'pen' | 'frame';
	let tool = $state<Tool>('select');
	let chosenMark = $state<string | null>(null);
	let inkPick = $state('');
	let view = $state<View>(readView(stored('view')) ?? { x: 0, y: 0, zoom: 1 });
	const fresh = !readView(stored('view'));
	let chosen = $state<string | null>(null);
	let editing = $state<string | null>(null);
	let port = $state<HTMLDivElement>();
	let note = $state('');
	const say = (s: string) => ((note = s), setTimeout(() => note === s && (note = ''), 2500));

	// Post-its in soft colours from the palette (they follow it), their words whichever of white or near-black reads.
	const palette = $derived(paletteOf(app?.look() ?? DEFAULT_LOOK));
	const postits = $derived([mix(palette[2]!, palette[4]!, 0.35), mix(palette[3]!, palette[4]!, 0.35), mix(palette[2]!, palette[3]!, 0.5), mix(palette[1]!, palette[4]!, 0.55)]);

	// Strings, arrows and pen lines in the palette's colours: every pair (all three on a three-pair palette), then Text.
	const inks = $derived([...pairsOf(app?.look() ?? DEFAULT_LOOK).flat(), palette[4]!]);
	const ink = $derived(inkPick || inks[0]!);

	const keep = () => (set('pieces', JSON.stringify(pieces)), set('marks', JSON.stringify(marks)));
	let viewTimer: ReturnType<typeof setTimeout> | undefined;
	const keepView = () => (clearTimeout(viewTimer), (viewTimer = setTimeout(() => set('view', JSON.stringify(view)), 400)));

	// Undo, in this window: earlier pieces and marks.
	type Snap = { pieces: Piece[]; marks: Mark[] };
	const snap = (): Snap => ({ pieces: $state.snapshot(pieces) as Piece[], marks: $state.snapshot(marks) as Mark[] });
	let undos: Snap[] = [];
	const remember = (before = snap()) => (undos = [...undos.slice(-60), before]);
	function undo() {
		const prev = undos.pop();
		if (prev) (pieces = prev.pieces), (marks = prev.marks), (chosen = editing = chosenMark = null), keep();
	}

	// The first time this board is opened, everything in view; once, not after every change.
	$effect(() => {
		if (fresh && port) untrack(() => (view = fit(pieces, port!.clientWidth, port!.clientHeight)));
	});

	// ---- adding ----
	const centre = (): [number, number] => (port ? toBoard(view, port.clientWidth / 2, port.clientHeight / 2) : [0, 0]);
	function add(kind: Kind, at: [number, number], extra: Partial<Piece> = {}, size = SIZES[kind]): Piece {
		remember();
		const [x, y] = freeSpot(pieces, at, size); // the nearest empty spot, never on top of another
		const p: Piece = { id: crypto.randomUUID(), kind, x, y, w: size[0], h: size[1], ...extra };
		pieces = [...pieces, p];
		chosen = p.id;
		keep();
		return p;
	}
	function write(kind: 'note' | 'postit') {
		const p = add(kind, centre(), kind === 'postit' ? { text: '', colour: pieces.filter((x) => x.kind === 'postit').length % 4 } : { text: '' });
		editing = p.id;
	}
	async function titleFor(id: string, url: string) {
		const res = await fetch(`/api/data?url=${encodeURIComponent(url)}&ttl=${24 * 3600_000}`).catch(() => null);
		const title = res?.ok ? titleOf(await res.text()) : '';
		const p = pieces.find((x) => x.id === id);
		if (p && title) (p.title = title), keep();
	}
	async function addText(text: string, at: [number, number]) {
		const c = classify(text);
		if (!text.trim()) return;
		if (c.kind === 'note') return void add('note', at, { text: c.text });
		if (c.kind === 'image' && (await addPictureFrom(c.url, at))) return;
		const p = add('link', at, { url: c.url });
		titleFor(p.id, c.url);
	}
	/** Keep a picture in gro's picture store; its address, or null when the server cannot. */
	const upload = async (b: Blob) => {
		const url = await keepPicture(b);
		return url.startsWith('/api/images/') ? url : null;
	};
	// Pictures pinned before they were kept apart (inside the board as data): moved out, once, on opening.
	$effect(() => {
		untrack(async () => {
			let moved = false;
			for (const p of pieces.filter((x) => x.src?.startsWith('data:'))) {
				const url = await upload(await (await fetch(p.src!)).blob());
				if (url) (p.src = url), (moved = true);
			}
			if (moved) keep();
		});
	});
	/** A picture shrunk to at most 1000 px, as WebP, kept on gro's server (inside the board if that fails). */
	async function addPicture(blob: Blob, at: [number, number]) {
		const img = await createImageBitmap(blob).catch(() => null);
		if (!img) return void say('That picture could not be read.');
		const { kept, pinned } = pictureSizes(img.width, img.height);
		const c = Object.assign(document.createElement('canvas'), { width: kept[0], height: kept[1] });
		c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
		const webp = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/webp', 0.82));
		const src = (webp && (await upload(webp))) || c.toDataURL('image/webp', 0.82);
		add('image', at, { src }, pinned);
	}
	/** A picture from the internet, fetched by gro's server (a page may not read most sites' pictures itself). */
	async function addPictureFrom(url: string, at: [number, number]) {
		const res = await fetch(`/api/picture?url=${encodeURIComponent(url)}`).catch(() => null);
		if (!res?.ok) return false;
		await addPicture(await res.blob(), at);
		return true;
	}
	let pictureInput = $state<HTMLInputElement>();

	function take(data: DataTransfer | null, at: [number, number]) {
		if (!data) return;
		const files = [...data.files].filter((f) => f.type.startsWith('image/'));
		if (files.length) return files.forEach((f, i) => addPicture(f, [at[0] + i * 30, at[1] + i * 30]));
		addText(droppedText(data.getData('text/uri-list'), data.getData('text/plain')), at);
	}
	function onpaste(e: ClipboardEvent) {
		if (editing || (e.target as Element).closest?.('input, textarea')) return;
		e.preventDefault();
		take(e.clipboardData, centre());
	}

	// ---- moving, resizing, moving around ----
	let press: { id: string | null; mode: 'move' | 'size' | 'pan'; x: number; y: number; start: number[]; before: Snap; moved: boolean } | null = null;
	let swallow = false; // the click after a drag
	function down(e: PointerEvent, p: Piece | null) {
		if (e.button !== 0 || (p && editing === p.id)) return;
		if (tool !== 'select' && !(tool === 'string' && !p)) return startDraw(e, p); // a string starts on a piece; the empty board moves
		e.stopPropagation();
		chosenMark = null;
		if (editing) (editing = null), keep();
		if (p) {
			chosen = p.id;
			pieces = [...pieces.filter((x) => x.id !== p.id), p]; // to the front
		} else chosen = null;
		const mode = !p ? 'pan' : (e.target as Element).closest('.handle') ? 'size' : 'move';
		press = { id: p?.id ?? null, mode, x: e.clientX, y: e.clientY, start: p ? [p.x, p.y, p.w, p.h] : [view.x, view.y], before: snap(), moved: false };
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up, { once: true });
	}
	// The board tab under the pointer while a piece is dragged (marked `data-drop`), where it would go.
	let overTab: HTMLElement | null = null;
	function aimTab(e: PointerEvent) {
		const tab = onsend && press?.mode === 'move' ? (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-board-tab]') as HTMLElement | null) : null;
		const other = tab && tab.getAttribute('aria-selected') !== 'true' ? tab : null;
		if (other === overTab) return;
		overTab?.removeAttribute('data-drop');
		overTab = other;
		overTab?.setAttribute('data-drop', '');
	}
	function move(e: PointerEvent) {
		if (!press) return;
		const dx = e.clientX - press.x, dy = e.clientY - press.y;
		if (!press.moved && Math.hypot(dx, dy) < 4) return;
		press.moved = true;
		aimTab(e);
		if (press.mode === 'pan') return void ((view.x = press.start[0]! + dx), (view.y = press.start[1]! + dy));
		const p = pieces.find((x) => x.id === press!.id);
		if (!p) return;
		const [x, y, w, h] = press.start as [number, number, number, number];
		if (press.mode === 'move' && p.kind === 'frame') {
			const f = press.before.pieces.find((o) => o.id === p.id)!;
			({ pieces, marks } = carry(f, press.before.pieces, press.before.marks, Math.round(dx / view.zoom), Math.round(dy / view.zoom)));
		} else if (press.mode === 'move') [p.x, p.y] = [Math.round(x + dx / view.zoom), Math.round(y + dy / view.zoom)];
		else {
			p.w = Math.max(60, Math.round(w + dx / view.zoom));
			p.h = p.kind === 'image' ? Math.round((p.w * h) / w) : Math.max(40, Math.round(h + dy / view.zoom));
		}
	}
	function up() {
		window.removeEventListener('pointermove', move);
		const tab = overTab ? Number(overTab.dataset.boardTab) : -1;
		overTab?.removeAttribute('data-drop');
		overTab = null;
		if (press?.moved) {
			swallow = true;
			setTimeout(() => (swallow = false));
			const sent = tab >= 0 && press.id ? pieces.find((x) => x.id === press!.id) : undefined;
			if (press.mode === 'pan') keepView();
			else if (sent) {
				// Let go on another board's tab: it goes there (its strings and arrows stay here); Ctrl+Z here brings it back.
				remember(press.before);
				pieces = pieces.filter((x) => x.id !== sent.id);
				marks = untie(marks, sent.id);
				chosen = null;
				keep();
				onsend?.($state.snapshot(sent) as Piece, tab);
			} else remember(press.before), keep();
		}
		press = null;
	}

	function wheel(e: WheelEvent) {
		e.preventDefault();
		const r = port!.getBoundingClientRect();
		if (e.ctrlKey || e.metaKey) view = zoomAt(view, view.zoom * Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top);
		else view = { ...view, x: view.x - e.deltaX, y: view.y - e.deltaY };
		keepView();
	}
	$effect(() => {
		if (!port) return;
		const el = port;
		el.addEventListener('wheel', wheel, { passive: false });
		document.addEventListener('paste', onpaste);
		window.addEventListener('keydown', key, true);
		return () => (el.removeEventListener('wheel', wheel), document.removeEventListener('paste', onpaste), window.removeEventListener('keydown', key, true));
	});
	const zoomBy = (k: number) => (port && (view = zoomAt(view, view.zoom * k, port.clientWidth / 2, port.clientHeight / 2)), keepView());
	// Fit takes in pen lines and arrow ends that lie on the open board too, as small boxes.
	const fitAll = () => (port && (view = fit([...pieces, ...markDots(marks)], port.clientWidth, port.clientHeight)), keepView());

	function remove() {
		if (!chosen && !chosenMark) return;
		remember();
		if (chosenMark) marks = marks.filter((m) => m.id !== chosenMark);
		else {
			pieces = pieces.filter((x) => x.id !== chosen);
			marks = untie(marks, chosen!); // its strings and arrows go too
		}
		chosen = editing = chosenMark = null;
		keep();
	}

	// ---- drawing: strings, arrows, pen ----
	let drawing = $state<{ kind: 'string' | 'arrow'; from: End; at: [number, number] } | { kind: 'frame'; from: [number, number]; at: [number, number] } | { kind: 'ink'; points: [number, number][] } | null>(null);
	const here = (e: PointerEvent): [number, number] => {
		const r = port!.getBoundingClientRect();
		return toBoard(view, e.clientX - r.left, e.clientY - r.top);
	};
	function startDraw(e: PointerEvent, p: Piece | null) {
		e.stopPropagation();
		if (editing) (editing = null), keep();
		[chosen, chosenMark] = [null, null];
		const at = here(e);
		drawing = tool === 'pen' ? { kind: 'ink', points: [at] } : tool === 'frame' ? { kind: 'frame', from: at, at } : { kind: tool as 'string' | 'arrow', from: p ? p.id : at, at };
		window.addEventListener('pointermove', drawMove);
		window.addEventListener('pointerup', drawUp, { once: true });
	}
	function drawMove(e: PointerEvent) {
		if (!drawing) return;
		const at = here(e);
		if (drawing.kind !== 'ink') return void (drawing.at = at);
		const last = drawing.points.at(-1)!;
		if (Math.hypot(at[0] - last[0], at[1] - last[1]) > 3 / view.zoom) drawing.points.push(at);
	}
	function drawUp(e: PointerEvent) {
		window.removeEventListener('pointermove', drawMove);
		const d = drawing;
		drawing = null;
		if (!d) return;
		const id = crypto.randomUUID();
		const round = (p: [number, number]): [number, number] => [Math.round(p[0]), Math.round(p[1])];
		if (d.kind === 'ink') return void (d.points.length > 1 && addMark({ id, kind: 'ink', points: d.points.map(round), colour: ink, width: 3 }));
		if (d.kind === 'frame') {
			const r = frameRect(d.from, d.at);
			if (r.w < 40 || r.h < 40) return say('Drag out a bigger box for a frame.');
			remember();
			pieces = [...pieces, { id, kind: 'frame', ...r, text: '' }];
			[chosen, editing, tool] = [id, id, 'select']; // named at once
			return keep();
		}
		const onto = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-piece]')?.getAttribute('data-piece') ?? null;
		const to: End = onto ?? round(here(e));
		if (d.kind === 'string') return void (typeof d.from === 'string' && onto && onto !== d.from ? addMark({ id, kind: 'string', from: d.from, to, colour: ink }) : say('A string goes from one piece to another.'));
		if (farEnough(d.from, to, view.zoom) && to !== d.from) addMark({ id, kind: 'arrow', from: typeof d.from === 'string' ? d.from : round(d.from), to, colour: ink });
	}
	function addMark(m: Mark) {
		remember();
		marks = [...marks, m];
		keep();
	}
	const drawingD = $derived.by(() => {
		if (!drawing || drawing.kind === 'frame') return '';
		if (drawing.kind === 'ink') return inkD(drawing.points);
		return markD({ id: '', kind: drawing.kind, from: drawing.from, to: drawing.at, colour: '' }, pieces);
	});
	const chooseMark = (e: PointerEvent, m: Mark) => {
		if (tool !== 'select' || e.button !== 0) return;
		e.stopPropagation();
		[chosenMark, chosen] = [m.id, null];
	};
	// The tools' column, as draw's (owner, 2026-11-18): adding first, then what the pointer does.
	const TOOLS: [Tool, IconName, string][] = [['select', 'pointer', 'Select'], ['string', 'string', 'String'], ['arrow', 'arrow', 'Arrow'], ['pen', 'pencil', 'Pen'], ['frame', 'square', 'Frame']];
	const NAMES: Record<Kind, string> = { note: 'Note', postit: 'Post-it', link: 'Link', image: 'Picture', frame: 'Frame' };
	const HINTS: Record<Tool, string> = {
		select: 'Paste or drop links, text and pictures anywhere.',
		string: 'Drag from one piece to another.',
		arrow: 'Drag from anywhere to anywhere; an end let go on a piece sticks to it.',
		pen: 'Draw anywhere, over anything.',
		frame: 'Drag a box around what belongs together: it all moves with the frame.'
	};
	function key(e: KeyboardEvent) {
		const typing = (e.target as Element).closest?.('input, textarea');
		const k = e.key.toLowerCase();
		if ((e.ctrlKey || e.metaKey) && k === 'z' && !typing) return e.preventDefault(), undo();
		if (k === 'escape' && (editing || chosen || chosenMark || tool !== 'select')) {
			e.preventDefault();
			e.stopPropagation(); // stops writing, lets go, or puts the pen down, rather than closing the window
			if (editing) (editing = null), keep();
			else if (chosen || chosenMark) chosen = chosenMark = null;
			else tool = 'select';
			return;
		}
		if ((k === 'delete' || k === 'backspace') && (chosen || chosenMark) && !typing) e.preventDefault(), remove();
	}

	const editStart = (p: Piece) => {
		if (p.kind !== 'note' && p.kind !== 'postit' && p.kind !== 'frame') return;
		remember();
		editing = p.id;
	};
	const focus = (el: HTMLTextAreaElement | HTMLInputElement) => void el.focus();
	const host = (url = '') => url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] ?? url;
	const piece = $derived(pieces.find((x) => x.id === chosen));
</script>

<Studio narrow>
	{#snippet top()}
		<div class="zoom" role="group" aria-label="Zoom">
			<button class="btn small icon" aria-label="Zoom out" onclick={() => zoomBy(1 / 1.25)}>−</button>
			<span class="pct">{Math.round(view.zoom * 100)}%</span>
			<button class="btn small icon" aria-label="Zoom in" onclick={() => zoomBy(1.25)}>+</button>
			<button class="btn small" onclick={fitAll}>Fit</button>
		</div>
	{/snippet}
	{#snippet rail()}
		<button class="tool" title="A note to write in" onclick={() => write('note')}><Icon name="note" />Note</button>
		<button class="tool" title="A post-it to write on" onclick={() => write('postit')}><Icon name="sticky" />Post-it</button>
		<button class="tool" title="Pictures from this computer" onclick={() => pictureInput?.click()}><Icon name="image" />Image</button>
		<span class="split" aria-hidden="true"></span>
		{#each TOOLS as [t, icon, label] (t)}
			<button class="tool" aria-pressed={tool === t} title={HINTS[t]} onclick={() => ((tool = t), (chosen = chosenMark = null))}><Icon name={icon} />{label}</button>
		{/each}
	{/snippet}
	{#snippet side()}
		<div class="part">
			<span class="row"><span class="caption">Selection</span><span class="value">{piece ? NAMES[piece.kind] : chosenMark ? 'Line' : 'None'}</span></span>
			{#if piece || chosenMark}<button class="btn" onclick={remove} title="Delete (Del)"><Icon name="trash" />Delete</button>{/if}
		</div>
		{#if piece?.kind === 'postit'}
			<div class="part">
				<span class="caption">Post-it colour</span>
				<div class="inks" role="group" aria-label="Post-it colour">
					{#each postits as c, i (i)}<button class="ink" aria-pressed={(piece.colour ?? 0) === i} aria-label="Post-it colour {i + 1}" style:background={c} onclick={() => (remember(), (piece.colour = i), keep())}></button>{/each}
				</div>
			</div>
		{/if}
		<!-- With nothing to recolour, the caption greys and says so; the colours stay true (UI review, Also #2). -->
		<div class="part" class:off={tool === 'select' && !chosenMark}>
			<span class="caption">Line colour{#if tool === 'select' && !chosenMark}<span class="why"> · pick a line to recolour it</span>{/if}</span>
			<div class="inks" role="group" aria-label="Line colour">
				{#each inks as c, i (i)}<button class="ink" aria-pressed={ink === c} aria-label="Line colour {i + 1}" style:background={c} onclick={() => { inkPick = c; const m = marks.find((x) => x.id === chosenMark); if (m) (remember(), (m.colour = c), keep()); }}></button>{/each}
			</div>
		</div>
		<!-- What the tool does, or what just happened, on a line of its own (it never squeezes the toolbar). -->
		<p class="hint" aria-live="polite">{note || HINTS[tool]}</p>
		<input type="file" accept="image/*" multiple hidden aria-label="Pictures to pin" bind:this={pictureInput} onchange={(e) => ([...(e.currentTarget.files ?? [])].forEach((f, i) => addPicture(f, [centre()[0] + i * 30, centre()[1] + i * 30])), (e.currentTarget.value = ''))} />
	{/snippet}
	{@render tabs?.()}

	<!-- svelte-ignore a11y_no_static_element_interactions (moving around with the pointer; the toolbar has the rest) -->
	<div
		class="port"
		class:drawing={tool !== 'select'}
		bind:this={port}
		style:background-size="{24 * view.zoom}px {24 * view.zoom}px"
		style:background-position="{view.x}px {view.y}px"
		onpointerdown={(e) => down(e, null)}
		ondragover={(e) => e.preventDefault()}
		ondrop={(e) => {
			e.preventDefault();
			const r = port!.getBoundingClientRect();
			take(e.dataTransfer, toBoard(view, e.clientX - r.left, e.clientY - r.top));
		}}
		aria-label="Board"
		role="region"
	>
		<div class="world" style:transform="translate({view.x}px, {view.y}px) scale({view.zoom})">
			<!-- Frames lie behind everything; their name above them. -->
			{#each pieces.filter((p) => p.kind === 'frame') as p (p.id)}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div class="piece frame" class:chosen={chosen === p.id} data-piece={p.id} style:left="{p.x}px" style:top="{p.y}px" style:width="{p.w}px" style:height="{p.h}px" onpointerdown={(e) => down(e, p)} ondblclick={() => editStart(p)}>
					{#if editing === p.id}
						<input class="name input" use:focus aria-label="Frame name" placeholder="Frame" bind:value={p.text} onblur={() => ((editing = null), keep())} onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} onpointerdown={(e) => e.stopPropagation()} />
					{:else}
						<span class="name">{p.text || 'Frame'}</span>
					{/if}
					{#if chosen === p.id && editing !== p.id}<span class="handle" aria-hidden="true"></span>{/if}
				</div>
			{/each}
			{#if drawing?.kind === 'frame'}{@const r = frameRect(drawing.from, drawing.at)}<div class="piece frame drawn" style:left="{r.x}px" style:top="{r.y}px" style:width="{r.w}px" style:height="{r.h}px"></div>{/if}
			<!-- Strings hang behind the pieces they tie; arrows and pen lines are drawn over everything. -->
			<svg class="marks" aria-hidden="true">
				{#each marks.filter((m) => m.kind === 'string') as m (m.id)}
					{@const d = markD(m, pieces)}
					{#if d}<path class="line" class:chosen={chosenMark === m.id} {d} stroke={m.colour} stroke-width="2.5" /><path class="hit" {d} onpointerdown={(e) => chooseMark(e, m)} />{/if}
				{/each}
			</svg>
			{#each pieces.filter((p) => p.kind !== 'frame') as p (p.id)}
				{@const bg = p.kind === 'postit' ? postits[p.colour ?? 0] : undefined}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div
					class="piece {p.kind}"
					class:card={p.kind === 'link' && isPicture(p.src)}
					class:chosen={chosen === p.id}
					data-piece={p.id}
					style:left="{p.x}px"
					style:top="{p.y}px"
					style:width="{p.w}px"
					style:height="{p.h}px"
					style:background={bg}
					style:color={bg ? iconColourOn(bg) : undefined}
					onpointerdown={(e) => down(e, p)}
					ondblclick={() => editStart(p)}
					onclickcapture={(e) => swallow && (e.preventDefault(), e.stopPropagation())}
				>
					{#if p.kind === 'image'}
						<!-- A picture gone from the store: a quiet placeholder, never the browser's broken-picture mark. -->
						<img src={p.src} alt="" draggable="false" onerror={(e) => e.currentTarget.parentElement?.classList.add('gone')} />
						<span class="missing" aria-hidden="true"><Icon name="image" /></span>
					{:else if p.kind === 'link' && isPicture(p.src)}
						<!-- A card (owner, 2026-10-23): what was saved from News, YouTube, Wikipedia or Movies, with its picture. -->
						<img src={p.src} alt="" draggable="false" />
						<span class="words"><a href={p.url} target="_blank" rel="noopener noreferrer" draggable="false">{p.title || host(p.url)}</a><small>{p.about || host(p.url)}</small></span>
					{:else if p.kind === 'link'}
						<SourceIcon site={host(p.url)} name={host(p.url)} />
						<span class="words"><a href={p.url} target="_blank" rel="noopener noreferrer" draggable="false">{p.title || host(p.url)}</a><small>{host(p.url)}</small></span>
					{:else if editing === p.id}
						<textarea use:focus aria-label={p.kind === 'postit' ? 'Post-it' : 'Note'} bind:value={p.text} onblur={() => ((editing = null), keep())} onpointerdown={(e) => e.stopPropagation()}></textarea>
					{:else}
						<div class="text">
							{#if p.text}{@html noteHtml(p.text)}{:else}<span class="empty">Double-click to write</span>{/if}
						</div>
					{/if}
					{#if chosen === p.id && editing !== p.id}<span class="handle" aria-hidden="true"></span>{/if}
				</div>
			{/each}
			<svg class="marks" aria-hidden="true">
				{#each marks.filter((m) => m.kind !== 'string') as m (m.id)}
					{@const d = markD(m, pieces)}
					{#if d}<path class="line" class:chosen={chosenMark === m.id} {d} stroke={m.colour} stroke-width={m.kind === 'ink' ? m.width : 3} /><path class="hit" {d} onpointerdown={(e) => chooseMark(e, m)} />{/if}
				{/each}
				{#if drawingD}<path class="line" d={drawingD} stroke={ink} stroke-width="3" opacity="0.8" />{/if}
			</svg>
		</div>
		{#if !pieces.length && !marks.length}<p class="first"><span class="mouse">Paste (Ctrl+V) or drop a link, some text or a picture here.</span><span class="touch">Paste a link or some text here, or add a note with the tools.</span></p>{/if}
	</div>
</Studio>

<style>
	/* The settings column's parts, as draw's: a small caption over each. */
	.part {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.part.off .caption {
		opacity: 0.55;
	}

	.why {
		text-transform: none;
		letter-spacing: normal;
		font-weight: 400;
	}

	.part .row {
		display: flex;
		justify-content: space-between;
	}

	.part .value {
		color: var(--page-muted);
	}

	.part :global(svg.i) {
		width: 15px;
		height: 15px;
	}

	/* Between adding and the pointer's tools in the column: a little room, no line. */
	.split {
		height: 8px;
	}

	.hint {
		margin: 0;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	.zoom {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.pct {
		min-width: 3.5em;
		text-align: center;
		font-size: calc(12px * var(--text-scale, 1));
		font-variant-numeric: tabular-nums;
	}

	.inks {
		display: flex;
		gap: 8px;
	}

	.ink {
		all: unset;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		box-shadow: var(--bead);
		cursor: pointer;
	}

	.ink[aria-pressed='true'] {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	/* The board: a shade off the window, dots that move and zoom with it. */
	.port {
		position: relative;
		flex: 1;
		min-height: 240px;
		overflow: hidden;
		border-radius: var(--radius);
		background-color: var(--well);
		background-image: radial-gradient(circle, color-mix(in srgb, var(--text) 22%, transparent) 1px, transparent 1.5px);
		cursor: grab;
		touch-action: none;
	}

	.port:active {
		cursor: grabbing;
	}

	.world {
		position: absolute;
		left: 0;
		top: 0;
		transform-origin: 0 0;
	}

	.piece {
		position: absolute;
		box-sizing: border-box;
		border-radius: var(--radius-sm);
		background: var(--section);
		color: var(--text);
		box-shadow: 0 6px 18px -8px rgb(0 0 0 / 0.5);
		cursor: grab;
		user-select: none;
	}

	/* A frame: a soft shade behind what it holds (no line round it), its name above its top left corner. */
	.piece.frame {
		background: color-mix(in srgb, var(--text) 6%, transparent);
		box-shadow: none;
	}

	.piece.frame.drawn {
		pointer-events: none;
		background: color-mix(in srgb, var(--accent) 12%, transparent);
	}

	.frame .name {
		position: absolute;
		bottom: 100%;
		left: 0;
		margin-bottom: 4px;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: calc(13px * var(--text-scale, 1));
		font-weight: 700;
		color: var(--page-muted);
	}

	.frame input.name {
		width: 16em;
		margin-bottom: 2px;
		color: var(--text);
	}

	.piece.chosen {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.note,
	.postit {
		padding: 12px 14px;
		overflow: hidden;
	}

	.postit {
		border-radius: 3px;
	}

	.text {
		height: 100%;
		overflow: hidden;
		font-size: 14px;
		line-height: 1.45;
	}

	.text :global(p),
	.text :global(ul) {
		margin: 0 0 0.4em;
	}

	.text :global(ul) {
		padding-left: 1.2em;
	}

	.text :global(a) {
		color: inherit;
	}

	.empty {
		opacity: 0.55;
	}

	textarea {
		width: 100%;
		height: 100%;
		box-sizing: border-box;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		font-size: 14px;
		line-height: 1.45;
		resize: none;
		outline: none;
	}

	.link {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 12px;
	}

	/* A card: its picture over the top, cut to fill, the title and where it is from under it. */
	.link.card {
		flex-direction: column;
		align-items: stretch;
		gap: 0;
		padding: 0;
		overflow: hidden;
	}

	.link.card img {
		flex: 1;
		min-height: 0;
		width: 100%;
		object-fit: cover;
		display: block;
		pointer-events: none;
	}

	.link.card .words {
		padding: 8px 10px 10px;
	}

	.link :global(.src) {
		font-size: 18px;
	}

	.words {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.words a {
		color: inherit;
		font-weight: 700;
		text-decoration: none;
		overflow: hidden;
		text-overflow: ellipsis;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
	}

	.words a:hover {
		text-decoration: underline;
	}

	.words small {
		font-size: 11px;
		color: var(--page-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.image {
		overflow: hidden;
	}

	.missing {
		display: none;
	}

	:global(.piece.gone) img {
		display: none;
	}

	:global(.piece.gone) .missing {
		height: 100%;
		display: grid;
		place-items: center;
		color: var(--page-muted);
		font-size: 28px;
	}

	.image img {
		width: 100%;
		height: 100%;
		display: block;
		object-fit: cover;
		pointer-events: none;
	}

	/* The corner to resize by, on the chosen piece. */
	.handle {
		position: absolute;
		right: 4px;
		bottom: 4px; /* inside the corner: notes and pictures clip what reaches past their edge */
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 2px var(--well);
		cursor: nwse-resize;
	}

	/* Strings, arrows and pen lines: in board pixels, reaching past the 1 px box that holds them. */
	.marks {
		position: absolute;
		left: 0;
		top: 0;
		width: 1px;
		height: 1px;
		overflow: visible;
		pointer-events: none;
	}

	.marks .line {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.marks .line.chosen {
		filter: drop-shadow(0 0 3px var(--accent)) drop-shadow(0 0 1px var(--accent));
	}

	/* A wider, invisible line to click a thin one by (only while choosing, not while drawing). */
	.marks .hit {
		fill: none;
		stroke: transparent;
		stroke-width: 14;
		pointer-events: stroke;
		cursor: pointer;
	}

	.port.drawing,
	.port.drawing .piece {
		cursor: crosshair;
	}

	.port.drawing .marks .hit {
		pointer-events: none;
	}

	.tools button {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}

	.first {
		position: absolute;
		inset: 0;
		margin: 0;
		padding: 0 24px;
		display: grid;
		place-items: center;
		text-align: center;
		color: var(--page-muted);
		pointer-events: none;
	}

	/* On a touch screen there is no Ctrl+V or dropping (UI review, 2026-11-22). */
	.first .touch {
		display: none;
	}

	@media (pointer: coarse) {
		.first .mouse {
			display: none;
		}

		.first .touch {
			display: inline;
		}
	}
</style>
