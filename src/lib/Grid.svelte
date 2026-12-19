<script lang="ts" module>
	import type { Edge } from '#lib/layout.js';
	import type { Placement } from '#lib/schema.js';
	/** What a dragged module is aiming at: merge onto an edge (with where it would go) or into a folder. */
	export type Intent = { id: string; zone: Edge | 'center'; armed: boolean; merge?: Placement[] };
</script>

<script lang="ts">
	// Reusable grid: fills whatever container it sits in (page or folder modal).
	// Square cells sized from the container's width, positions in half-cell units.
	// Layers: shapes (backgrounds) at the bottom, module content in the middle,
	// interaction (drag ghost, merge and folder previews) on top. Moving and resizing use pointer events,
	// not HTML5 drag-and-drop.
	// Dropping on another module: rest the dragged module partly over it to merge on that side, or with its
	// centre over its middle to put it in a folder. They only arm after resting there for `groupDwell` (600) or
	// `dwell` (300) ms;
	// letting go earlier is a block.
	// A dragged module follows the pointer; the dashed outline shows where it will snap. On release it
	// glides into place. With `goo` above 0, it also gives a jelly wobble on release (src/lib/goo.ts).
	import { setContext, untrack, type Snippet } from 'svelte';
	import { grownCells, GROWN, GROW_IN_GRID, type GrowInGrid } from '#lib/modules/grow.js';
	import type { Group } from '#lib/schema.js';
	import { bounds, collisions, dropIntent, glideLeft, mergeGroup, moveTarget, nudge, overlaps, resizeTarget, smooth, titleAnchor, FOLDER_DWELL, GROUP_DWELL } from '#lib/layout.js';
	import { rectangles, type ShapeRenderer } from '#lib/shapes.js';
	import type { TileLook } from '#lib/theme.js';
	import { jelly } from '#lib/goo.js';
	import { sizing } from '#lib/sizing.svelte.js';

	let {
		placements,
		groups = [],
		rowUnits,
		shapes = rectangles,
		item,
		onplace,
		flow,
		onflow,
		onmerge,
		onfolder,
		canfolder,
		ondetach,
		onrename,
		onpaint,
		onmenu,
		onmodulemenu,
		outside,
		onleave,
		preview,
		dwell = FOLDER_DWELL,
		groupDwell = GROUP_DWELL,
		goo = 0,
		tileOf,
		hover = 'outline',
		clickable,
		gap = 0,
		locked,
		minSize,
		labelOf
	}: {
		placements: Placement[];
		groups?: Group[];
		/** What a tile does under the pointer: a ring, or grow 2 px each side. Keyboard focus always rings. */
		hover?: 'outline' | 'zoom';
		/** Whether clicking the tile itself does something (a bookmark, a folder): only those react to hover. */
		clickable?: (moduleId: string) => boolean;
		/** Half-cell units per row: 48 desktop, 24 tablet, 12 phone. */
		rowUnits: number;
		shapes?: ShapeRenderer;
		/** Draws a module. Gets its placement and the pixel size of one half-cell. */
		item: Snippet<[Placement, number]>;
		/** Called when modules are moved or resized onto free spots (a whole group moves together).
		 * The owner updates `placements`. */
		onplace?: (ps: Placement[]) => void;
		/** A Flow board (a folder set to Flow): the whole layout with the tile `moved` put where its centre is.
		 *  While a tile is dragged the others take their new places live; no groups or folder drops. */
		flow?: (moved: { id: string; x: number; y: number }) => Placement[];
		/** A tile let go on a Flow board: the layout it makes. */
		onflow?: (ps: Placement[]) => void;
		/** Called when a module is dropped on another's edge: it moves to `p` and joins that module's group. */
		onmerge?: (moved: Placement[], targetId: string) => void;
		/** Called when a module is dropped on another's centre: it goes into that folder (or a new one). */
		onfolder?: (ids: string[], targetId: string) => void;
		/** Whether a module may go into a folder on that target (folders nest only so deep). Default: yes. */
		canfolder?: (ids: string[], targetId: string) => boolean;
		/** Called when a group member is pressed and held: it leaves its group and can be dragged alone. */
		ondetach?: (moduleId: string) => void;
		/** Called when a group's title is edited (double-click its tab). An empty title removes it. */
		onrename?: (groupId: string, title: string) => void;
		/** Paint a rectangle on an empty area, then "New module" calls this with it (half-cells). */
		onpaint?: (r: { x: number; y: number; w: number; h: number }) => void;
		/** Right-click (or a long press on touch) on an empty area: open the dashboard menu at that point. */
		onmenu?: (clientX: number, clientY: number) => void;
		/** Right-click on a module: open its menu at that point. */
		onmodulemenu?: (moduleId: string, clientX: number, clientY: number) => void;
		/** True when a screen point is outside this grid's area (e.g. outside the folder dialog). */
		outside?: (clientX: number, clientY: number) => boolean;
		/** A single module is dragged outside (`drop` false), dropped outside (`drop` true), or came back (null). */
		onleave?: (e: { p: Placement; clientX: number; clientY: number; drop: boolean } | null) => void;
		/** A ghost to show for a module dragged in from elsewhere (out of a folder), and the merge or
		 * folder it is aiming at on this grid, if any. */
		preview?: { target: Placement; ok: boolean; intent?: Intent } | null;
		/** How long (ms) the pointer must rest over a module's centre before folder arms, and on its edge before
		 *  merge (group) arms. */
		dwell?: number;
		groupDwell?: number;
		/** Gooey: a jelly wobble when a dragged module is let go. */
		goo?: number;
		/** How one module's tile looks: its colours, border and corners (src/lib/theme.ts). */
		tileOf?: (moduleId: string) => TileLook;
		/** Space between neighbouring tiles, in pixels. */
		gap?: number;
		/** Modules that cannot be moved or resized (a setting of their own). */
		locked?: (moduleId: string) => boolean;
		/** A module's name, said by screen readers. */
		labelOf?: (id: string) => string;
		/** Smallest size a module may be resized to (from its manifest). */
		minSize?: (moduleId: string) => { w: number; h: number };
	} = $props();

	// `members`: what moves (the module, or its whole group); `targets`: where they would land.
	type Drag = {
		mode: 'move' | 'resize';
		p: Placement;
		members: Placement[];
		startX: number;
		startY: number;
		targets: Placement[];
		ok: boolean;
		intent?: Intent;
		/** On a Flow board: the layout the drag makes right now. */
		flowed?: Placement[];
		/** The pointer has left this grid's area (see `outside`). */
		out?: boolean;
		/** Live pointer offset in half-cell units (not snapped): the dragged modules follow it. */
		dx: number;
		dy: number;
		/** Live growth while resizing, in half-cell units (not snapped): the module stretches with the pointer. */
		dw: number;
		dh: number;
	};
	let armTimer: ReturnType<typeof setTimeout> | undefined;
	let drag = $state<Drag | null>(null);
	// A press only becomes a drag after the pointer moves this far, so a plain click still
	// reaches the module (a bookmark opens its link).
	const THRESHOLD = 4;
	// Text fields in modules keep presses (typing, selecting) and their own right-click menu.
	const TYPING = 'input, textarea, select, [contenteditable], .gro-interactive';
	// A Note (owner, 2026-10-23): pressed on its words and moved, it drags at once from anywhere on it, as any module;
	// let go without moving, the cursor lands there to write. While written in, a press chooses words as in any text.
	// Its writing parts carry `data-hold-drag`; its right-click opens gro's module menu, not the browser's.
	let pressed: Drag | null = null;
	let noteField: HTMLElement | null = null; // a Note's words pressed (not being written in): a click there writes
	// Press and hold a group member (without moving) to lift it out of its group.
	const HOLD = 500;
	let holdTimer: ReturnType<typeof setTimeout> | undefined;
	let lifted = $state<string | null>(null);
	// Touch (owner's call): a quick swipe over a module scrolls the page. Holding still for TOUCH_HOLD picks
	// it up (`picked`); then it drags with the finger, or, let go without moving, its menu opens.
	const TOUCH_HOLD = 300;
	const SWIPE = 8; // px a finger may wander before the hold counts as a swipe
	let touching = false;
	let picked = $state<string | null>(null);
	// Once picked up, the page must not scroll under the finger.
	const noScroll = (e: TouchEvent) => picked && e.cancelable && e.preventDefault();

	function down(e: PointerEvent, p: Placement, mode: Drag['mode']) {
		if (!onplace || e.button !== 0 || locked?.(p.moduleId)) return;
		const field = (e.composedPath()[0] as Element).closest?.(TYPING);
		const holdToDrag = !!field?.closest('[data-hold-drag]') && mode === 'move' && e.pointerType !== 'touch' && field !== document.activeElement;
		if (field && !holdToDrag) return; // pressing into a text field places the cursor
		e.stopPropagation();
		if (holdToDrag) e.preventDefault(); // no cursor or chosen words yet: a move drags, a click writes (see `up`)
		justDragged = false;
		const ids = mode === 'move' ? (groups.find((g) => g.memberIds.includes(p.moduleId))?.memberIds ?? [p.moduleId]) : [p.moduleId];
		const members = placements.filter((o) => ids.includes(o.moduleId));
		pressed = { mode, p, members, startX: e.clientX, startY: e.clientY, targets: members, ok: true, dx: 0, dy: 0, dw: 0, dh: 0 };
		touching = e.pointerType === 'touch';
		noteField = holdToDrag ? (field as HTMLElement) : null;
		if (touching && mode === 'resize') picked = p.moduleId; // the big handle of Resize: it drags at once
		if (touching) {
			window.addEventListener('touchmove', noScroll, { passive: false });
			if (mode === 'move') holdTimer = setTimeout(() => pressed && !drag && (picked = p.moduleId), TOUCH_HOLD);
		} else if (members.length > 1 && ondetach) {
			holdTimer = setTimeout(() => {
				if (!pressed || drag) return;
				pressed.members = pressed.targets = [p];
				lifted = p.moduleId;
				setTimeout(() => (lifted = null), 600); // wobble length
				ondetach(p.moduleId);
			}, HOLD);
		}
		// Follow the pointer on the whole window while pressed: it leaves the module as soon as it moves.
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up, { once: true });
		window.addEventListener('pointercancel', cancel, { once: true });
	}

	// Dragging near the top or bottom of what is shown scrolls it (owner, 2026-10-23): the page, or the folder window
	// the grid is in. Faster the nearer the edge; the module stays under the pointer as it scrolls.
	const EDGE = 64;
	let scroller: Element | null = null;
	let startScroll = 0;
	let lastPointer: PointerEvent | null = null;
	let scrollFrame = 0;
	const scrolled = () => (scroller ? scroller.scrollTop - startScroll : 0);
	function scrollParent(el: Element | null): Element {
		for (let e = el?.parentElement; e; e = e.parentElement) if (/(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight) return e;
		return document.scrollingElement ?? document.documentElement;
	}
	function edgeScroll() {
		if (!drag || !lastPointer || !scroller) return void (scrollFrame = 0);
		const page = scroller === document.scrollingElement;
		const r = page ? { top: 0, bottom: innerHeight } : scroller.getBoundingClientRect();
		const y = lastPointer.clientY;
		const near = y < r.top + EDGE ? -(r.top + EDGE - y) : y > r.bottom - EDGE ? y - (r.bottom - EDGE) : 0;
		if (near) {
			const before = scroller.scrollTop;
			scroller.scrollTop += Math.sign(near) * Math.min(24, 4 + Math.abs(near) / 3);
			if (scroller.scrollTop !== before) move(lastPointer);
		}
		scrollFrame = requestAnimationFrame(edgeScroll);
	}

	function cancel() {
		noteField = null;
		cancelAnimationFrame(scrollFrame);
		scrollFrame = 0;
		clearTimeout(armTimer);
		clearTimeout(holdTimer);
		drag = pressed = null;
		picked = null;
		window.removeEventListener('pointermove', move);
		window.removeEventListener('pointerup', up);
		window.removeEventListener('touchmove', noScroll);
	}

	function move(e: PointerEvent) {
		const moved = pressed ? Math.hypot(e.clientX - pressed.startX, e.clientY - pressed.startY) : 0;
		// Touch before the hold: a swipe, so let the page scroll.
		if (touching && pressed && !picked) return void (moved >= SWIPE && cancel());
		if (pressed && !drag && moved >= THRESHOLD) {
			clearTimeout(holdTimer); // moved before the hold finished: drag the whole group
			drag = pressed;
			scroller = scrollParent(gridEl);
			startScroll = scroller.scrollTop;
			if (!scrollFrame) scrollFrame = requestAnimationFrame(edgeScroll);
			kick();
		}
		lastPointer = e;
		if (!drag) return;
		// Dragged out of this grid's area: the owner shows where it would land elsewhere.
		if (drag.mode === 'move' && drag.members.length === 1 && outside && onleave) {
			const out = outside(e.clientX, e.clientY);
			if (out) {
				clearTimeout(armTimer);
				drag.intent = undefined;
				drag.out = true;
				onleave({ p: drag.p, clientX: e.clientX, clientY: e.clientY, drop: false });
				return;
			}
			if (drag.out) { drag.out = false; onleave(null); }
		}
		const others = placements.filter((o) => o.moduleId !== drag!.p.moduleId);
		const dx = e.clientX - drag.startX, dy = e.clientY - drag.startY + scrolled();
		if (drag.mode === 'move') [drag.dx, drag.dy] = [dx / unit, dy / unit];
		else {
			const min = minSize?.(drag.p.moduleId) ?? { w: 1, h: 1 };
			drag.dw = Math.min(Math.max(drag.p.w + dx / unit, min.w), rowUnits - drag.p.x) - drag.p.w;
			drag.dh = Math.max(drag.p.h + dy / unit, min.h) - drag.p.h;
		}
		if (drag.mode === 'move' && flow && drag.members.length === 1) {
			// Flow: the tile goes where its centre is in the order, and everything else makes room.
			const c = { id: drag.p.moduleId, x: drag.p.x + drag.dx + drag.p.w / 2, y: drag.p.y + drag.dy + drag.p.h / 2 };
			const before = new Map((drag.flowed ?? placements).map((o) => [o.moduleId, o]));
			drag.flowed = flow(c);
			// The tiles making room glide to their new places, from wherever they are right now.
			const now = performance.now();
			for (const n of drag.flowed) {
				const o = before.get(n.moduleId);
				if (n.moduleId === c.id || !o || (o.x === n.x && o.y === n.y)) continue;
				const [rx, ry] = shiftLeft(n.moduleId, now);
				shifts.set(n.moduleId, { at: now, dx: o.x - n.x + rx, dy: o.y - n.y + ry });
			}
			Object.assign(drag, { targets: [drag.flowed.find((o) => o.moduleId === c.id) ?? drag.p], ok: true });
			return;
		}
		if (drag.mode === 'move') Object.assign(drag, moveTarget(placements, drag.members, dx, dy, unit, rowUnits));
		else {
			const r = resizeTarget(others, drag.p, dx, dy, unit, rowUnits, minSize?.(drag.p.moduleId));
			Object.assign(drag, { targets: [r.target], ok: r.ok || !!flow }); // Flow makes room after a resize
		}
		if (drag.mode === 'move' && !flow && (onmerge || onfolder)) aim(dx / unit, dy / unit, toUnits(e.clientX, e.clientY));
	}

	// What the dragged module or group (where it is right now, not snapped) would merge with or fall into.
	// A group is aimed by its outline and keeps its shape. A new aim restarts the dwell timer.
	function aim(dx: number, dy: number, pointer: [number, number]) {
		const { members } = drag!;
		const ids = members.map((m) => m.moduleId);
		const others = placements.filter((o) => !ids.includes(o.moduleId));
		const box = bounds(members);
		const at = { x: box.x + dx, y: box.y + dy };
		const hit = dropIntent(others, { ...box, ...at }, { x: pointer[0], y: pointer[1] });
		let next: Intent | undefined;
		if (hit?.zone === 'center' && onfolder && (canfolder?.(ids, hit.id) ?? true)) next = { ...hit, armed: false };
		if (hit && hit.zone !== 'center' && onmerge) {
			const m = mergeGroup(placements, members, others.find((o) => o.moduleId === hit.id)!, hit.zone, rowUnits, at);
			if (m.ok) next = { ...hit, armed: false, merge: m.targets };
		}
		const cur = drag!.intent;
		if (cur && next && cur.id === next.id && cur.zone === next.zone) return; // still resting on the same spot
		clearTimeout(armTimer);
		drag!.intent = next;
		if (next) armTimer = setTimeout(() => { if (drag?.intent) drag.intent.armed = true; }, next.merge ? groupDwell : dwell);
	}

	function up(e: PointerEvent) {
		// A Note's words clicked, not dragged: write there, the cursor where the click was.
		if (noteField && !drag) {
			const field = noteField;
			const at = (document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null }).caretPositionFromPoint?.(e.clientX, e.clientY);
			if (field instanceof HTMLTextAreaElement) {
				field.focus();
				if (at?.offsetNode === field) field.setSelectionRange(at.offset, at.offset);
			}
		}
		noteField = null;
		cancelAnimationFrame(scrollFrame);
		scrollFrame = 0;
		clearTimeout(holdTimer);
		window.removeEventListener('pointermove', move);
		window.removeEventListener('pointercancel', cancel);
		window.removeEventListener('touchmove', noScroll);
		clearTimeout(armTimer);
		// Touch: held and let go without moving opens the module's menu (the tap that follows is swallowed).
		if (picked && pressed && !drag && pressed.mode === 'move') {
			justDragged = true;
			onmodulemenu?.(pressed.p.moduleId, e.clientX, e.clientY);
		}
		picked = null;
		pressed = null;
		if (!drag) return;
		const { p, members, targets, ok, intent, out, mode, dx, dy, dw, dh, flowed } = drag;
		drag = null;
		justDragged = true;
		const now = performance.now();
		kick();
		if (out) return onleave?.({ p, clientX: e.clientX, clientY: e.clientY, drop: true });
		// Where the moved modules end up: they glide there from where the pointer left them, then wobble.
		let landed: Placement[] = members;
		if (flowed) {
			landed = targets;
			onflow?.(flowed);
		} else if (intent?.armed) {
			if (intent.zone === 'center') return onfolder?.(members.map((m) => m.moduleId), intent.id);
			landed = intent.merge!;
			onmerge?.(intent.merge!, intent.id);
		} else if (ok && targets.some((t, i) => (['x', 'y', 'w', 'h'] as const).some((k) => t[k] !== members[i]![k]))) {
			landed = targets;
			onplace?.(targets);
		}
		if (mode === 'resize') {
			// Glide from the stretched size to the snapped one (or back, if blocked).
			const t = landed[0]!;
			settle = { at: now, from: new Map([[t.moduleId, { dx: 0, dy: 0, dw: p.w + dw - t.w, dh: p.h + dh - t.h }]]) };
			return;
		}
		const from = new Map(members.map((m) => [m.moduleId, m]));
		settle = { at: now, from: new Map(landed.map((t) => [t.moduleId, { dx: from.get(t.moduleId)!.x + dx - t.x, dy: from.get(t.moduleId)!.y + dy - t.y, dw: 0, dh: 0 }])) };
		if (goo && !still) wobble = { at: now, ids: landed.map((t) => t.moduleId) };
	}

	// ---- group title tabs: on the top edge of the group's top-left member, for a group with a name (set in
	// Edit group). Double-click a tab to rename; Enter saves, Esc cancels. (The faint "+ Name" tab on untitled
	// groups is gone, owner's call 2026-10-01.)
	let hoveredGroup = $state<string | null>(null);
	// The tile under the pointer, and the one with keyboard focus. Focus always rings (Accent colour); the
	// pointer rings or zooms (Settings → Hover), but only a tile that does something when clicked (owner's
	// call). A group member rings even on Zoom: grown alone it would break the group's joined outline.
	let hovered = $state<string | null>(null);
	let focused = $state<string | null>(null);
	const pointed = (id: string) => !drag && hovered === id && !!clickable?.(id);
	const zooms = (id: string) => hover === 'zoom' && pointed(id) && !groupOf(id);
	const rings = (id: string) => !drag && (focused === id || (pointed(id) && !zooms(id)));
	/** Grow 2 px on each side, whatever the tile's size. */
	const zoomOf = (id: string) => {
		const p = placements.find((o) => o.moduleId === id);
		return p && zooms(id) ? `${1 + 4 / (p.w * unit)} ${1 + 4 / (p.h * unit)}` : undefined;
	};
	let editing = $state<string | null>(null);
	const groupOf = (id: string) => groups.find((g) => g.memberIds.includes(id));
	const tabs = $derived(
		groups
			.map((g) => ({ g, at: titleAnchor(g, placements) }))
			.filter((t): t is { g: Group; at: Placement } => !!t.at && (!!t.g.title || editing === t.g.id))
	);

	function finishEdit(e: KeyboardEvent | FocusEvent, id: string) {
		const input = e.currentTarget as HTMLInputElement;
		if (e instanceof KeyboardEvent && e.key === 'Escape') return void (editing = null);
		if (e instanceof KeyboardEvent && e.key !== 'Enter') return;
		if (editing !== id) return; // already finished (Enter, then the blur that follows)
		editing = null;
		onrename?.(id, input.value);
	}

	// ---- painting a rectangle on an empty area: offers "New module" ----
	type Paint = { ax: number; ay: number; bx: number; by: number; done: boolean };
	let paint = $state<Paint | null>(null);
	const paintRect = (p: Paint) => {
		const x = Math.floor(Math.min(p.ax, p.bx)), y = Math.floor(Math.min(p.ay, p.by));
		const w = Math.max(1, Math.ceil(Math.max(p.ax, p.bx)) - x), h = Math.max(1, Math.ceil(Math.max(p.ay, p.by)) - y);
		const r = { x: Math.max(0, x), y: Math.max(0, y), w: Math.min(w, rowUnits - Math.max(0, x)), h };
		return { ...r, ok: collisions(placements, { moduleId: '', ...r }).length === 0 };
	};

	function paintDown(e: PointerEvent) {
		if ((e.target as Element).closest('.create')) return; // pressing "New module"
		paint = null;
		if (e.button !== 0 || (e.target as Element).closest('.module, .tab')) return;
		if (e.pointerType === 'touch') return touchPaint(e);
		if (!onpaint) return;
		const [x, y] = toUnits(e.clientX, e.clientY);
		paint = { ax: x, ay: y, bx: x, by: y, done: false };
		const pmove = (ev: PointerEvent) => {
			const [bx, by] = toUnits(ev.clientX, ev.clientY);
			if (paint) Object.assign(paint, { bx, by });
		};
		const pup = () => {
			window.removeEventListener('pointermove', pmove);
			if (!paint) return;
			// A plain click (no rectangle) or a rectangle over other modules offers nothing.
			const moved = Math.hypot(paint.bx - paint.ax, paint.by - paint.ay) > 0.3;
			if (!moved || !paintRect(paint).ok) paint = null;
			else paint.done = true;
		};
		window.addEventListener('pointermove', pmove);
		window.addEventListener('pointerup', pup, { once: true });
	}

	// Touch on an empty area (owner, 2026-10-27), as on a module: a swipe scrolls; holding still for TOUCH_HOLD starts a
	// rectangle there, which the finger then draws (New module on letting go); let go without moving: the menu.
	function touchPaint(e: PointerEvent) {
		if (!onpaint && !onmenu) return;
		let held = false;
		const stop = (ev: TouchEvent) => held && ev.cancelable && ev.preventDefault(); // held: the page must not scroll
		const timer = setTimeout(() => {
			held = true;
			const [x, y] = toUnits(e.clientX, e.clientY);
			if (onpaint) paint = { ax: x, ay: y, bx: x, by: y, done: false };
		}, TOUCH_HOLD);
		const end = () => {
			clearTimeout(timer);
			window.removeEventListener('pointermove', pmove);
			window.removeEventListener('pointerup', pup);
			window.removeEventListener('pointercancel', pcancel);
			window.removeEventListener('touchmove', stop);
		};
		const pmove = (ev: PointerEvent) => {
			if (!held) return void (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) >= SWIPE && end());
			const [bx, by] = toUnits(ev.clientX, ev.clientY);
			if (paint) Object.assign(paint, { bx, by });
		};
		const pup = (ev: PointerEvent) => {
			end();
			if (!held) return;
			const drawn = paint && Math.hypot(paint.bx - paint.ax, paint.by - paint.ay) > 0.3;
			if (drawn && paintRect(paint!).ok) return void (paint!.done = true);
			paint = null;
			if (!drawn) onmenu?.(ev.clientX, ev.clientY);
		};
		const pcancel = () => (end(), (paint = null));
		window.addEventListener('pointermove', pmove);
		window.addEventListener('pointerup', pup);
		window.addEventListener('pointercancel', pcancel);
		window.addEventListener('touchmove', stop, { passive: false });
	}

	// ---- motion: follow, glide and wobble, driven by one animation frame loop ----
	// Less motion asked for by the system: no glide, no wobble; tiles go straight to their places (UI review, Also #19).
	const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const GLIDE = still ? 1 : 180; // ms for a dropped module to glide into its cell
	// dx, dy: shift; sx, sy: scale (wobble, shrink into a folder); dw, dh: growth while resizing. Half-cells.
	type Offset = { dx: number; dy: number; sx: number; sy: number; dw: number; dh: number };
	let settle: { at: number; from: Map<string, { dx: number; dy: number; dw: number; dh: number }> } | null = null;
	let wobble: { at: number; ids: string[] } | null = null;
	// Flow: tiles making room for a dragged one glide there; for each, when it set off and how far it had to go.
	const shifts = new Map<string, { at: number; dx: number; dy: number }>();
	/** How far a tile making room still has to go (half-cells), or [0, 0] once it is there. */
	function shiftLeft(id: string, now: number): [number, number] {
		const s = shifts.get(id);
		if (!s) return [0, 0];
		const left = glideLeft(s, now, GLIDE);
		if (!left) shifts.delete(id);
		return left ?? [0, 0];
	}
	let raf = 0;
	let view = $state<{ offsets: Record<string, Offset> }>({ offsets: {} });

	function kick() {
		if (!raf) raf = requestAnimationFrame(tick);
	}

	function tick() {
		raf = 0;
		const now = performance.now();
		const offsets: Record<string, Offset> = {};
		if (drag?.mode === 'move' && !drag.out) {
			// Folder armed: the module shrinks toward the folder's size, as if about to go in.
			const t = drag.intent?.armed && drag.intent.zone === 'center' ? placements.find((o) => o.moduleId === drag!.intent!.id) : undefined;
			// ponytail: a group does not shrink (its members would scale apart); the folder's glow still shows
			const fit = t && drag.members.length === 1 ? Math.min(1, 0.8 * Math.min(t.w / drag.p.w, t.h / drag.p.h)) : 1;
			for (const m of drag.members) offsets[m.moduleId] = { dx: drag.dx, dy: drag.dy, sx: fit, sy: fit, dw: 0, dh: 0 };
		}
		if (drag?.mode === 'resize') offsets[drag.p.moduleId] = { dx: 0, dy: 0, sx: 1, sy: 1, dw: drag.dw, dh: drag.dh };
		if (settle) {
			const k = smooth(Math.min(1, (now - settle.at) / GLIDE));
			if (k === 1) settle = null; // arrived: nothing left to offset
			else for (const [id, f] of settle.from) offsets[id] = { dx: f.dx * (1 - k), dy: f.dy * (1 - k), sx: 1, sy: 1, dw: f.dw * (1 - k), dh: f.dh * (1 - k) };
		}
		for (const id of [...shifts.keys()]) {
			const [dx, dy] = shiftLeft(id, now);
			if (dx || dy) offsets[id] = { dx, dy, sx: 1, sy: 1, dw: 0, dh: 0 };
		}
		if (wobble) {
			const j = jelly(now - wobble.at, goo);
			if (!j) wobble = null;
			else for (const id of wobble.ids) offsets[id] = { ...(offsets[id] ?? { dx: 0, dy: 0, dw: 0, dh: 0 }), sx: j[0], sy: j[1] };
		}
		view = { offsets };
		if (drag || settle || wobble || shifts.size) kick();
	}

	// Modules being dragged (not resized) are slightly see-through, content and shape alike.
	const dragged = (id: string) => drag?.mode === 'move' && drag.members.some((m) => m.moduleId === id);

	// CSS transform for a moving module (pixels), and SVG transform for its shape (half-cells, scaled around its centre).
	const cssMove = (o: Offset | undefined) => (o ? `translate(${o.dx * unit}px, ${o.dy * unit}px) scale(${o.sx}, ${o.sy})` : undefined);
	function svgMove(id: string) {
		const o = view.offsets[id], p = shownById.get(id);
		if (!o || !p) return undefined;
		const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
		return `translate(${o.dx + cx} ${o.dy + cy}) scale(${o.sx} ${o.sy}) translate(${-cx} ${-cy})`;
	}


	// Keyboard (on a focused module, not inside its text fields): arrows move it half a cell (its whole group
	// with it), Shift + arrows resize it, the menu key or Shift+F10 opens its menu.
	function key(e: KeyboardEvent, p: Placement) {
		if (e.target !== e.currentTarget) return;
		const el = e.currentTarget as HTMLElement;
		if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
			e.preventDefault();
			const r = el.getBoundingClientRect();
			return onmodulemenu?.(p.moduleId, r.left + r.width / 2, r.top + r.height / 2);
		}
		const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
		if (!step || !onplace) return;
		e.preventDefault();
		const [x, y] = step as [number, number];
		const ids = e.shiftKey ? [p.moduleId] : (groups.find((g) => g.memberIds.includes(p.moduleId))?.memberIds ?? [p.moduleId]);
		const moved = placements.filter((o) => ids.includes(o.moduleId));
		const r = e.shiftKey
			? nudge(placements, moved, { dw: x, dh: y }, rowUnits, minSize?.(p.moduleId))
			: nudge(placements, moved, { dx: x, dy: y }, rowUnits);
		if (r.ok) onplace(r.targets);
	}

	// A drag just ended: swallow the click that follows, so the module under it does not react.
	let justDragged = false;
	function click(e: MouseEvent) {
		if (justDragged) { e.preventDefault(); e.stopPropagation(); justDragged = false; }
	}

	let width = $state(0);
	let gridEl: HTMLDivElement;
	/** A screen point in this grid's half-cell units (not snapped). */
	export function toUnits(clientX: number, clientY: number): [number, number] {
		const b = gridEl.getBoundingClientRect();
		return [(clientX - b.left) / unit, (clientY - b.top) / unit];
	}
	const unit = $derived(width / rowUnits);
	// Text grows with the tiles (owner, 2026-11-16: on a wide screen, or zoomed out, the tiles grew and the words
	// stayed small). Sizes were set for a cell of 64 px (a 1536 px wide page); bigger cells grow the text with them,
	// smaller ones keep it as it was. Settings' Text size (`--text-user`) scales on top.
	const textGrow = $derived(Math.max(1, Math.round((unit * 2 * 100) / 64) / 100));
	// Unlimited rows: grow to the lowest module, plus one always-empty row (2 half-cells).
	// CSS min-height makes the grid fill its container when there is less content.
	const rows = $derived(Math.max(0, ...placements.map((p) => p.y + p.h), ...(drag?.targets.map((t) => t.y + t.h) ?? [])) + 2);
	// Placements as drawn right now: a module being resized is stretched to its live size.
	// While a tile is dragged on a Flow board, the others are drawn where the drag puts them.
	const drawn = $derived.by(() => {
		const f = drag?.flowed;
		if (!f) return placements;
		const at = new Map(f.map((o) => [o.moduleId, o]));
		return placements.map((p) => (p.moduleId === drag!.p.moduleId ? p : (at.get(p.moduleId) ?? p)));
	});
	// Tiles in reading order (top to bottom, left to right as they are kept), so Tab and screen readers follow the
	// screen, not the order modules were made in. Kept positions, not live ones: nothing reorders mid-drag.
	const ordered = $derived.by(() => {
		const at = new Map(placements.map((p) => [p.moduleId, p]));
		const key = (p: Placement) => at.get(p.moduleId) ?? p;
		return [...drawn].sort((a, b) => key(a).y - key(b).y || key(a).x - key(b).x);
	});
	// Only a resize changes a tile's outline; a move is a transform. So the outlines (and every tile's path,
	// `paths` below) are worked out again only when a stretch changes, not on every frame of a drag: with 232
	// modules that was most of the drag's time (speed check, 2026-10-05). `stretch` is a string so an unchanged
	// one stops here.
	const stretch = $derived(
		Object.entries(view.offsets)
			.filter(([, o]) => o.dw || o.dh)
			.map(([id, o]) => `${id}:${o.dw}:${o.dh}`)
			.join('|')
	);
	const shown = $derived.by(() => {
		stretch; // the only reason to look at the offsets again
		const offsets = untrack(() => view.offsets);
		return drawn.map((p) => {
			const o = offsets[p.moduleId];
			return o && (o.dw || o.dh) ? { ...p, w: p.w + o.dw, h: p.h + o.dh } : p;
		});
	});
	const shownById = $derived(new Map(shown.map((p) => [p.moduleId, p])));
	// Groups whose members are drawn joined (Edit group can set them apart: they still move together).
	const joinedGroups = $derived(groups.filter((g) => !g.look?.apart));
	// The shape layer in see-through layers: each tile alone, or a joined group as one layer (its members
	// overlap a hair where they meet, which would show as a line if each were see-through on its own).
	const layers = $derived.by(() => {
		const out: { key: string; solid: number; paths: typeof paths }[] = [];
		const byGroup = new Map<string, (typeof out)[number]>();
		for (const s of paths) {
			const g = shapedGroups.find((o) => o.memberIds.includes(s.id));
			const solid = tileOf?.(base(s.id)).solid ?? 1;
			if (!g) out.push({ key: s.id, solid, paths: [s] });
			else if (byGroup.has(g.id)) byGroup.get(g.id)!.paths.push(s);
			else {
				const layer = { key: 'group:' + g.id, solid, paths: [s] };
				byGroup.set(g.id, layer);
				out.push(layer);
			}
		}
		return out;
	});

	// Growing out (owner, 2026-10-17): a 1 × 1 module's grown part is a tile of its group while it is open, drawn
	// here with the group, so the group simply becomes a new shape (its outline, corners, curves, shade and shadow).
	// It is revealed from the module's own tile and pulled back into it; what it covers fades out meanwhile; it moves
	// with the module (its offsets). The module draws its content over it (GrowOut). Its id is the module's + GROWN.
	// Kept relative to the module (`dx`, `dy`), so it stays on it when the module is moved and dropped. Opening one
	// asks any other open one to pull back (a press on a tile is the grid's, so it never hears it as a click outside);
	// for that moment both are here. `ask` is that module's own close.
	type Grown = { id: string; dx: number; dy: number; w: number; h: number; ask: () => void };
	let grownIn = $state<Grown[]>([]);
	const grownAt = $derived(
		grownIn.flatMap((g): Placement[] => {
			const host = shownById.get(g.id);
			return host ? [{ ...host, moduleId: g.id + GROWN, x: host.x + g.dx, y: host.y + g.dy, w: g.w, h: g.h }] : [];
		})
	);
	let revealing = $state<Record<string, boolean>>({});
	const reveals: Record<string, SVGRectElement> = $state({});
	const revealId = $props.id();
	const clipOf = (id: string) => `${revealId}-${id}`;
	const REVEAL = 250;
	const base = (id: string) => (id.endsWith(GROWN) ? id.slice(0, -GROWN.length) : id);
	const covered = $derived(new Set(drawn.filter((p) => grownAt.some((a) => base(a.moduleId) !== p.moduleId && overlaps(p, a))).map((p) => p.moduleId)));
	// Group tiles it covers keep their shape (they are part of the outline); only their content steps aside.
	const coveredShape = $derived(new Set([...covered].filter((id) => !shapedGroups.some((g) => g.memberIds.includes(id) && g.memberIds.some((m) => m.endsWith(GROWN))))));
	const shapedIn = $derived([...shown, ...grownAt]);
	const shapedGroups = $derived.by((): Group[] => {
		let out = joinedGroups;
		for (const a of grownAt) {
			const id = base(a.moduleId);
			const g = out.find((o) => o.memberIds.includes(id));
			out = g ? out.map((o) => (o === g ? { ...o, memberIds: [...o.memberIds, a.moduleId] } : o)) : [...out, { id: a.moduleId, memberIds: [id, a.moduleId] }];
		}
		return out;
	});
	// The reveal: a rounded rectangle from the tile's cells to the grown part's (a hair wider, for its curves).
	const box = (p: Placement, more = 0) => ({ x: `${p.x - more}px`, y: `${p.y - more}px`, width: `${p.w + 2 * more}px`, height: `${p.h + 2 * more}px` });
	function animateReveal(id: string, from: Placement, to: Placement, opening: boolean) {
		revealing = { ...revealing, [id]: true };
		return new Promise<void>((done) => {
			requestAnimationFrame(() => {
				const frames = [box(from, opening ? 0 : 1), box(to, opening ? 1 : 0)];
				const a = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : reveals[id]?.animate(frames, { duration: REVEAL, easing: 'ease-in-out', fill: 'forwards' });
				// Finished by the clock too: a tab in the background holds animations back.
				const end = () => (clearTimeout(t), a?.cancel(), done());
				const t = setTimeout(end, REVEAL + 100);
				a?.finished.then(end, end) ?? end();
			});
		});
	}
	const revealed = (id: string) => (revealing = Object.fromEntries(Object.entries(revealing).filter(([k]) => k !== id)));
	setContext<GrowInGrid>(GROW_IN_GRID, {
		open(id, w, h, ask) {
			const host = shownById.get(id);
			if (!host || !unit || !gridEl) return null;
			for (const g of grownIn) if (g.id !== id) g.ask();
			const g = joinedGroups.find((o) => o.memberIds.includes(id));
			const mates = g ? shown.filter((p) => p.moduleId !== id && g.memberIds.includes(p.moduleId)) : [];
			const b = gridEl.getBoundingClientRect();
			const at = { ...host, ...grownCells(host, mates, w, h, rowUnits, -b.top / unit, (innerHeight - b.top) / unit), moduleId: id + GROWN };
			grownIn = [...grownIn.filter((o) => o.id !== id), { id, dx: at.x - host.x, dy: at.y - host.y, w: at.w, h: at.h, ask }];
			animateReveal(id, host, at, true).then(() => revealed(id));
			return { left: b.left + at.x * unit, top: b.top + at.y * unit, width: at.w * unit, height: at.h * unit, gap };
		},
		async close(id) {
			const host = shownById.get(id), at = grownAt.find((a) => base(a.moduleId) === id);
			if (host && unit && at) await animateReveal(id, at, host, false);
			grownIn = grownIn.filter((o) => o.id !== id);
			revealed(id);
		}
	});
	// Each module's tile, in half-cell units: its own corners, the shared gap.
	const style = (p: Placement) => ({ inset: gap / 2 / unit, radii: tileOf!(base(p.moduleId)).radii.map((r) => r / unit) as [number, number, number, number] });
	const paths = $derived(unit && tileOf ? shapes(shapedIn, shapedGroups, style) : shapes(shapedIn, shapedGroups));
	// While a grown part is revealed or pulled back, its whole group shows its outline from before plus what the
	// rectangle has reached: a group tile's corner turning square and the curves where they meet come and go with the
	// grown part, not all at once (owner, 2026-10-18: "appears from 0 to 100, like a jolt"). `revealOf`: which reveal
	// each group tile is under.
	const before = $derived(Object.keys(revealing).length && unit && tileOf ? new Map(shapes(shown, joinedGroups, style).map((s) => [s.id, s.d])) : null);
	const revealOf = $derived.by(() => {
		const out = new Map<string, string>();
		for (const id of Object.keys(revealing)) for (const id2 of shapedGroups.find((g) => g.memberIds.includes(id + GROWN))?.memberIds ?? []) out.set(id2, id);
		return out;
	});
	const armed = $derived(drag?.intent?.armed ? drag.intent : preview?.intent?.armed ? preview.intent : undefined);
	const aimed = $derived(armed ? placements.find((o) => o.moduleId === armed.id) : undefined);
	/** The resize dot's centre, px in from the module's bottom-right corner (owner, 2026-10-16): past the gap, then a
	 * few px inside the tile, along the diagonal of a rounded corner so it sits inside the curve. */
	const HANDLE_IN = 7; // the dot's centre this far inside a square corner: its edge 3.5 px in
	const handleIn = (p: Placement, t: TileLook | undefined) => {
		const inset = gap / 2;
		const r = Math.min(t?.radii[2] ?? 0, (p.w * unit) / 2 - inset, (p.h * unit) / 2 - inset);
		return inset + Math.max(0, r) * (1 - Math.SQRT1_2) + HANDLE_IN;
	};
	// px box for a placement-like rectangle
	const px = (r: { x: number; y: number; w: number; h: number }) =>
		`left:${r.x * unit}px;top:${r.y * unit}px;width:${r.w * unit}px;height:${r.h * unit}px`;
	// The edge being merged onto, as a thin bar along that side of the target.
	function edgeBar(t: Placement, edge: Edge) {
		const b = Math.max(3, unit * 0.12) / unit;
		return px({
			left: { x: t.x, y: t.y, w: b, h: t.h },
			right: { x: t.x + t.w - b, y: t.y, w: b, h: t.h },
			top: { x: t.x, y: t.y, w: t.w, h: b },
			bottom: { x: t.x, y: t.y + t.h - b, w: t.w, h: b }
		}[edge]);
	}
</script>

<svelte:window
	onkeydown={(e) => e.key === 'Escape' && ((paint = null), (sizing.id = null))}
	onpointerdowncapture={(e) => sizing.id && !(e.target as Element).closest?.('.sizing .resize') && (sizing.id = null)}
/>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="grid"
	class:dragging={!!drag}
	bind:this={gridEl}
	bind:clientWidth={width}
	onpointerdown={paintDown}
	oncontextmenu={(e) => {
		if (!onmenu || (e.target as Element).closest('.module, .tab')) return;
		e.preventDefault();
		paint = null;
		onmenu(e.clientX, e.clientY);
	}} style:height="{rows * unit}px" style:--cell="{unit * 2}px" style:--text-scale="calc(var(--text-user, 1) * {textGrow})">
	{#if width}
		<svg class="shapes" viewBox="0 0 {rowUnits} {rows}" width={width} height={rows * unit} aria-hidden="true">
			<!-- Grains for textured tiles (a Note's Paper and Blackboard; owner, 2026-10-23): noise turned into specks of
			     dark (paper) or chalk white (board), only where the tile is. Sizes are in px, the drawing in half-cells. -->
			{#if layers.some((l) => l.paths.some((s) => tileOf?.(base(s.id))?.texture))}
				<defs>
					<filter id="grain-paper" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
						<feTurbulence type="fractalNoise" baseFrequency={0.75 * unit} numOctaves="3" seed="7" result="fine" />
						<feColorMatrix in="fine" type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.3  0 0 0 0 0.22  0.45 0 0 0 -0.22" result="specks" />
						<feTurbulence type="fractalNoise" baseFrequency="{0.01 * unit} {0.016 * unit}" numOctaves="2" seed="3" result="soft" />
						<feColorMatrix in="soft" type="matrix" values="0 0 0 0 0.72  0 0 0 0 0.66  0 0 0 0 0.56  0.2 0 0 0 -0.07" result="mottle" />
						<feMerge result="grain"><feMergeNode in="mottle" /><feMergeNode in="specks" /></feMerge>
						<feComposite in="grain" in2="SourceGraphic" operator="in" />
					</filter>
					<filter id="grain-chalk" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
						<feTurbulence type="fractalNoise" baseFrequency={0.9 * unit} numOctaves="2" seed="11" result="fine" />
						<feColorMatrix in="fine" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.55 0 0 0 -0.4" result="dust" />
						<feTurbulence type="fractalNoise" baseFrequency={0.006 * unit} numOctaves="3" seed="5" result="soft" />
						<feColorMatrix in="soft" type="matrix" values="0 0 0 0 0.19  0 0 0 0 0.23  0 0 0 0 0.21  0.7 0 0 0 -0.22" result="smudge" />
						<feMerge result="grain"><feMergeNode in="smudge" /><feMergeNode in="dust" /></feMerge>
						<feComposite in="grain" in2="SourceGraphic" operator="in" />
					</filter>
				</defs>
			{/if}
			{#each grownAt as a (a.moduleId)}
				{@const id = base(a.moduleId)}
				<clipPath id={clipOf(id)}
					><rect bind:this={reveals[id]} {...box(a, 1)} rx={(tileOf?.(id).radii[0] ?? 0) / Math.max(unit, 1)} />{#each [...revealOf].filter(([, h]) => h === id) as [m] (m)}{#if before?.get(m)}<path d={before.get(m)} />{/if}{/each}</clipPath
				>
			{/each}
			<!-- Layers: a tile on its own, or a joined group as one, each as solid as its Solid. A group's
			     border is every member's outline, twice as wide, under its tiles. -->
			{#each layers as layer (layer.key)}
				<g style:opacity={layer.solid}>
					{#each layer.paths as s (s.id)}
						{@const b = base(s.id)}
						{@const t = tileOf?.(b)}
						{#if t?.halo && t.fill !== null}
							<path class="halo" d={s.d} class:covered={coveredShape.has(s.id)} class:dragged={dragged(b)} style:scale={zoomOf(b)} transform={svgMove(b)} clip-path={revealOf.has(s.id) ? `url(#${clipOf(revealOf.get(s.id)!)})` : undefined} fill="none" stroke={t.halo.colour} stroke-width={t.halo.width * 2} />
						{/if}
					{/each}
					{#each layer.paths as s (s.id)}
						{@const b = base(s.id)}
						{@const t = tileOf?.(b)}
						{#if !t || t.fill !== null}
						<path
					d={s.d}
					data-shape={s.id}
					class:lifted={lifted === b}
					class:ringed={rings(s.id)}
					class:covered={coveredShape.has(s.id)}
					style:scale={zoomOf(b)}
					class:dragged={dragged(b)}
					transform={svgMove(b)}
					clip-path={revealOf.has(s.id) ? `url(#${clipOf(revealOf.get(s.id)!)})` : undefined}
					fill={t?.fill ?? undefined}
					stroke={t?.stroke ?? undefined}
					stroke-width={t?.strokeWidth ?? undefined}
				/>
						{#if t?.texture}
							<path class="grain" d={s.d} class:covered={coveredShape.has(s.id)} class:dragged={dragged(b)} style:scale={zoomOf(b)} transform={svgMove(b)} clip-path={revealOf.has(s.id) ? `url(#${clipOf(revealOf.get(s.id)!)})` : undefined} fill="#000" filter="url(#grain-{t.texture})" />
						{/if}
						{/if}
					{/each}
				</g>
			{/each}
		</svg>
		{#each ordered as p (p.moduleId)}
			<!-- Focusable so it can be moved with the keyboard (see `key`). -->
			<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
			<div
				class="module"
				data-module={p.moduleId}
				data-group={groupOf(p.moduleId)?.id}
				role="group"
				aria-roledescription="module"
				aria-label={labelOf?.(p.moduleId) || undefined}
				tabindex="0"
				onkeydown={(e) => key(e, p)}
				class:lifted={lifted === p.moduleId}
				class:moving={!!view.offsets[p.moduleId]}
				class:dragged={dragged(p.moduleId)}
				class:picked={picked === p.moduleId}
				class:locked={locked?.(p.moduleId)}
				class:covered={covered.has(p.moduleId)}
				class:resizing={drag?.mode === 'resize' && drag.p.moduleId === p.moduleId}
				class:sizing={sizing.id === p.moduleId}
				onpointerenter={() => { hoveredGroup = groupOf(p.moduleId)?.id ?? null; hovered = p.moduleId; }}
				onpointerleave={() => { hoveredGroup = null; hovered = null; }}
				onfocus={(e) => e.currentTarget.matches(':focus-visible') && (focused = p.moduleId)}
				onblur={() => (focused = null)}
				style:scale={zoomOf(p.moduleId)}
				style:transform={cssMove(view.offsets[p.moduleId])}
				onpointerdown={(e) => down(e, p, 'move')}
				oncontextmenu={(e) => {
					if (touching && pressed) return e.preventDefault(); // a touch hold: its menu opens on release
					const inField = (e.composedPath()[0] as Element).closest?.('input, textarea, [contenteditable]');
					if (!onmodulemenu || (inField && !inField.closest('[data-hold-drag]'))) return; // a Note's words: its menu too
					e.preventDefault();
					e.stopPropagation();
					onmodulemenu(p.moduleId, e.clientX, e.clientY);
				}}
				onclickcapture={click}
				style:left="{p.x * unit}px"
				style:top="{p.y * unit}px"
				style:width="{(p.w + (view.offsets[p.moduleId]?.dw ?? 0)) * unit}px"
				style:height="{(p.h + (view.offsets[p.moduleId]?.dh ?? 0)) * unit}px"
			>
				{@render item(p, unit)}
				{#if onplace}
					{@const t = tileOf?.(p.moduleId)}
					<div
						class="resize"
						role="presentation"
						style:--in="{handleIn(p, t)}px"
						style:--dot-on={t?.text}
						onpointerdown={(e) => down(e, p, 'resize')}
					></div>
				{/if}
			</div>
		{/each}
		{#if paint}
			{@const r = paintRect(paint)}
			<div class="ghost paint" class:blocked={!r.ok} style={px(r)}>
				{#if paint.done}
					<button class="create" onclick={() => { onpaint?.(r); paint = null; }}>New module</button>
				{/if}
			</div>
		{/if}
		{#if onrename}
			{#each tabs as { g, at } (g.id)}
				<div
					class="tab"
					class:inside={at.y === 0}
					data-group-tab={g.id}
					role="presentation"
					style:left="{at.x * unit + 6}px"
					style:top="{at.y * unit}px"
					style:transform={cssMove(view.offsets[at.moduleId] && { ...view.offsets[at.moduleId]!, sx: 1, sy: 1 })}
					onpointerenter={() => (hoveredGroup = g.id)}
					onpointerleave={() => (hoveredGroup = null)}
				>
					{#if editing === g.id}
						<!-- svelte-ignore a11y_autofocus -->
						<input
							aria-label="Group name"
							value={g.title ?? ''}
							autofocus
							onkeydown={(e) => finishEdit(e, g.id)}
							onblur={(e) => finishEdit(e, g.id)}
						/>
					{:else}
						<button ondblclick={() => (editing = g.id)} title="Double-click to rename this group">{g.title}</button>
					{/if}
				</div>
			{/each}
		{/if}
		{#if armed && aimed && armed.zone === 'center'}
			<div class="folder-target" data-preview="folder" style={px(aimed)}></div>
		{:else if armed && aimed && armed.merge}
			<div class="edge-bar" data-preview="merge" style={edgeBar(aimed, armed.zone as Edge)}></div>
			{#each armed.merge as t (t.moduleId)}<div class="ghost" style={px(t)}></div>{/each}
		{:else if preview}
			<div class="ghost" class:blocked={!preview.ok} data-preview="drop-in" style={px(preview.target)}></div>
		{:else if drag && !drag.out}
			{#each drag.targets as t (t.moduleId)}
				<div class="ghost" class:blocked={!drag.ok} style={px(t)}></div>
			{/each}
		{/if}
	{/if}
</div>

<style>
	.grid {
		position: relative;
		width: 100%;
		min-height: 100%;
		/* Empty cells: a small dot at each cell corner. */
		background-image: radial-gradient(circle at 0 0, var(--grid-mark) 1.5px, transparent 2px);
		background-size: var(--cell) var(--cell);
	}

	/* The shape layer draws every tile's background (modules never paint their own). */
	.shapes {
		position: absolute;
		inset: 0 auto auto 0;
		overflow: visible;
		fill: var(--tile);
		stroke: var(--tile-edge);
		stroke-width: 1px;
		filter: var(--tile-shadow);
	}

	/* A picture in a module (a bookmark's icon) must not start the browser's own picture drag: that would
	   cancel moving the module. Presses go through it to the link or tile underneath. */
	.module :global(img) {
		-webkit-user-drag: none;
		pointer-events: none;
	}

	.shapes path {
		vector-effect: non-scaling-stroke;
		transform-box: fill-box;
		transform-origin: center;
		transition: stroke 120ms, scale 120ms ease-out, opacity 180ms;
	}

	/* The tile you are pointing at or have reached with the keyboard: a ring in the Accent colour. */
	.shapes path.ringed {
		stroke: var(--accent);
		stroke-width: 2px;
	}

	/* Under a grown part (growing out): out of sight while it is open. */
	.module.covered,
	.shapes path.covered {
		opacity: 0;
		pointer-events: none;
		transition: opacity 150ms;
	}

	.module {
		position: absolute;
		box-sizing: border-box;
		overflow: hidden;
		color: var(--tile-text);
		--muted: var(--tile-muted);
		border-radius: var(--radius);
		user-select: none;
		-webkit-touch-callout: none;
		touch-action: pan-x pan-y; /* a swipe scrolls; a hold picks the module up (see TOUCH_HOLD) */
	}

	/* Keyboard focus (not shown for mouse clicks). */
	.module:focus-visible {
		outline: none; /* the tile's own outline is ringed instead (see .ringed) */
	}

	/* Touch: picked up by a hold, a small lift before it moves. */
	.module.picked {
		transform: scale(1.04);
		opacity: 0.85;
		transition: transform 120ms ease-out, opacity 120ms;
	}

	/* The resize handle (owner, 2026-10-16): a small dot inside the tile's bottom-right corner, like Status dots, in a
	   shade of the tile (its text colour, faint: lighter on a dark tile, darker on a light one); shown on hover. The
	   area that takes the press is larger than the dot. */
	.resize {
		position: absolute;
		right: calc(var(--in) - 10px);
		bottom: calc(var(--in) - 10px);
		width: 20px;
		height: 20px;
		display: grid;
		place-items: center;
		cursor: nwse-resize;
		opacity: 0;
		transition: opacity 120ms;
	}

	.resize::after {
		content: '';
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: color-mix(in srgb, var(--dot-on, var(--tile-text)) 30%, transparent);
		transition: background 120ms;
	}

	.resize:hover::after {
		background: color-mix(in srgb, var(--dot-on, var(--tile-text)) 55%, transparent);
	}

	.module:hover .resize {
		opacity: 1;
	}

	/* Resize from the module menu on touch: a big handle, shown until a press anywhere else. */
	.module.sizing .resize {
		opacity: 1;
		width: 44px;
		height: 44px;
		right: calc(var(--in) - 22px);
		bottom: calc(var(--in) - 22px);
	}

	.module.sizing .resize::after {
		width: 18px;
		height: 18px;
		background: var(--tile-accent, var(--accent));
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--dot-on, var(--tile-text)) 60%, transparent);
	}

	/* Locked: it cannot be moved or resized (a setting of its own). */
	.module.locked .resize {
		display: none;
	}

	/* Hidden while moving: its thin border was what the stray lines were made of. Kept while resizing. */
	.module.moving:not(.resizing) .resize {
		opacity: 0;
	}

	/* Lifted out of its group: a short jelly wobble on the module and its shape. */
	.lifted {
		animation: lift 0.6s ease-out;
		transform-box: fill-box;
		transform-origin: center;
	}

	@keyframes lift {
		0% { transform: scale(1); }
		20% { transform: scale(1.08, 0.94); }
		45% { transform: scale(0.96, 1.05); }
		70% { transform: scale(1.02, 0.98); }
		100% { transform: scale(1); }
	}

	/* A moving module sits above the others, on its own drawing layer, so the browser moves it without
	   leaving stray pixels behind (owner saw thin grey lines after moves). */
	.module.moving {
		z-index: 1;
		will-change: transform;
	}

	/* While dragged: slightly see-through (owner's call), solid again as it glides into place. */
	.module,
	path {
		transition: opacity 180ms, scale 120ms ease-out;
	}

	.dragged {
		opacity: 0.85;
	}

	/* While anything is dragged, frames (a sealed-off module) let the pointer through, so it is not caught in them. */
	.grid.dragging :global(iframe) {
		pointer-events: none;
	}

	/* A Note picked up by a hold: its words are not selected as it moves. */
	.module.dragged :global([data-hold-drag]) {
		user-select: none;
		pointer-events: none;
	}

	/* Painted rectangle and its "New module" button. */
	.paint {
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.paint.ghost {
		border-color: var(--primary);
		background: color-mix(in srgb, var(--primary) 10%, transparent);
	}

	.create {
		pointer-events: auto;
		font: inherit;
		font-size: calc(12px * var(--text-scale, 1));
		font-weight: 700;
		height: 30px;
		padding: 0 12px;
		white-space: nowrap;
		color: var(--on-primary);
		background: var(--primary);
		border: 0;
		border-radius: 999px;
		cursor: pointer;
	}

	/* Group title tab: half above the top edge of the group's top-left member (inside it at the very top). */
	.tab {
		position: absolute;
		z-index: 2;
		translate: 0 -50%;
		font-size: calc(0.7rem * var(--text-scale, 1));
	}

	.tab.inside {
		translate: 0 2px;
	}

	.tab button,
	.tab input {
		font: inherit;
		font-weight: 700;
		height: 22px;
		padding: 0 10px;
		color: var(--on-secondary);
		background: var(--secondary);
		border: 0;
		border-radius: 999px;
	}

	.tab button {
		cursor: text;
	}

	.tab input {
		width: 12ch;
	}

	.ghost {
		position: absolute;
		box-sizing: border-box;
		pointer-events: none;
		border: 2px dashed var(--focus);
		border-radius: var(--radius);
	}

	.ghost.blocked {
		border-color: var(--danger-text);
		background: color-mix(in srgb, var(--primary) 14%, transparent);
	}

	/* Merge preview: the target's edge lights up. */
	.edge-bar {
		position: absolute;
		pointer-events: none;
		background: var(--focus);
		border-radius: 99px;
		box-shadow: 0 0 12px var(--focus);
	}

	/* Folder preview: the target glows and shrinks slightly, as if opening to take the module in. */
	.folder-target {
		position: absolute;
		box-sizing: border-box;
		pointer-events: none;
		border: 3px solid var(--focus);
		border-radius: var(--radius);
		transform: scale(0.94);
		box-shadow: 0 0 30px color-mix(in srgb, var(--focus) 55%, transparent);
	}
</style>
