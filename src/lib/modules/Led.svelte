<script lang="ts" module>
	import type { Source as Word } from '#lib/modules/led.js';
	// Where each sign is, kept outside it (owner, 2026-10-07: moving a tile restarted the text). Moving or resizing
	// a tile draws it anew; it rolls on from here instead of starting over. By its lines, so a sign whose lines
	// change starts over, and two signs with the same lines roll together.
	const kept = new Map<string, { queue: string[]; dots: number[]; at: number; current: string; known: Partial<Record<Word, string>> }>();
</script>

<script lang="ts">
	// LED Sign, drawn directly (owner's calls, 2026-10-07; rules in led.ts): the whole tile is a board of dots, the
	// dark ones faintly showing; lines scroll in from the right in a row, a gap, a star and a gap between them
	// (owner, 2026-10-14), a whole dot at a time and not smoothly, as cheap signs do. Round ends (Edit) make the
	// tile a pill and leave the dots past its ends dark. Dots a little uneven and a dead one here and there; a slight bleed round lit dots, no glow. With
	// less motion wanted, each line stands still for five seconds instead. Words in braces come from gro's server.
	import { untrack } from 'svelte';
	import { getApp } from '#lib/app.js';
	import { fillLive } from '#lib/livetext.js';
	import { columns, inStadium, MARK, ledColour, fillSources, ownMark, playlist, ROLES, ROWS, SOURCES, step, type Source } from '#lib/modules/led.js';
	import { liveWords } from '#lib/modules/livewords.svelte.js';

	// A Text in its LED sign appearance (owner, 2026-11-30; once a kind of its own): `scroll` off stands each line
	// still for five seconds, as less motion does.
	type LedConfig = { lines?: string; random?: boolean; place?: string; colour?: string; markColour?: string; clear?: string; speed?: number; caps?: boolean; ends?: string; mark?: string; ownMark?: string; scroll?: boolean };
	let { config }: { config: LedConfig } = $props();
	const app = getApp();

	// ---- what the words say ----
	const lines = $derived(String(config.lines ?? ''));
	const known = liveWords(() => ({ lines, random: !!config.random, place: config.place ?? '' }));

	/** Random mix: any word that has something to say. */
	function pick() {
		const can = ['{time}', '{date}', ...(Object.keys(SOURCES) as Source[]).filter((w) => known[w])];
		return can[Math.floor(Math.random() * can.length)]!;
	}
	const say = (raw: string) => {
		const t = fillSources(fillLive(raw, new Date(), 'en-GB', app?.yourName() ?? ''), known);
		return config.caps ? t.toUpperCase() : t;
	};

	// ---- the board ----
	let canvas = $state<HTMLCanvasElement>();
	let current = $state(''); // what the sign says now, for screen readers
	const still = $derived((typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) || config.scroll === false);
	let queue: string[] = [];
	let dots: number[] = [];
	let at = 0; // where the line starts, in board columns (it moves left)

	// The space it really has (inside the tile's padding, so dots never spill past the board), and dots as big as
	// that height allows: the 7 rows of letters and a row above and below. A bigger tile, bigger letters.
	let box = $state({ w: 0, h: 0 });
	const pitch = $derived(Math.max(2, box.h / (ROWS + 2)));
	const cols = $derived(Math.max(1, Math.floor(box.w / pitch)));
	const rows = $derived(Math.max(1, Math.floor(box.h / pitch)));

	/** The next line with something to say (a word not read yet leaves a line empty: skipped), or ''. */
	function nextLine() {
		for (let tries = 0; tries < 40; tries++) {
			if (!queue.length) queue = playlist(lines, !!config.random, pick);
			if (!queue.length) break;
			const text = say(queue.shift()!);
			if (text) return text;
		}
		return '';
	}
	/** Start again from the right with the next line. */
	function next() {
		const text = nextLine();
		[current, dots, at] = text ? [text, columns(text), still ? 1 : cols] : ['', [], cols];
	}
	/** The next line joining the ticker, as dots. */
	function more() {
		const text = nextLine();
		if (!text) return null;
		current = text;
		return columns(text);
	}
	// A new set of lines starts over; the same lines (the tile drawn anew) roll on where they were.
	const key = $derived(`${lines}|${!!config.random}|${!!config.caps}|${still}`);
	$effect(() => {
		const k = key;
		untrack(() => {
			const was = kept.get(k);
			if (was) ([queue, dots, at, current] = [[...was.queue], was.dots, was.at, was.current]), Object.assign(known, { ...was.known, ...known });
			else (queue = []), next(), first();
		});
	});
	// A new sign shows its first line whole at the left for a moment before it rolls (UI review, Also #17: a glance
	// at a sign starting from the right edge read "Hell").
	// Waits for the tile's size and the first words (`fresh`), then holds only a line that fits.
	let holdUntil = 0;
	let fresh = false;
	const first = () => (fresh = true);
	function hold() {
		if (!fresh || cols < 2 || !dots.length) return;
		fresh = false;
		if (still || dots.length > cols - 1) return;
		at = 1;
		holdUntil = performance.now() + 1500;
	}
	const keep = () => kept.set(key, { queue: [...queue], dots, at, current, known: $state.snapshot(known) });

	// Each dot a little brighter or dimmer than the next, always the same, and now and then a dead one.
	const noise = (c: number, r: number) => ((((c * 73856093) ^ (r * 19349663)) >>> 0) % 1000) / 1000;

	// The dark dots, drawn once per size and colour and stamped each step (speed review #5, 2026-11-23): the arcs were
	// most of the sign's first draw and of its steady cost.
	let ground: { key: string; img: HTMLCanvasElement } | null = null;

	function draw() {
		const ctx = canvas?.getContext('2d');
		if (!ctx) return;
		const dpr = window.devicePixelRatio || 1;
		const [w, h] = [Math.round(box.w * dpr), Math.round(box.h * dpr)];
		if (canvas!.width !== w || canvas!.height !== h) [canvas!.width, canvas!.height] = [w, h];
		// The palette's colours as the page has them now, so the sign follows a change of palette.
		const css = getComputedStyle(document.documentElement);
		const palette = Object.fromEntries(ROLES.map((k) => [k, css.getPropertyValue(`--${k}`).trim()]));
		const { on, edge } = ledColour(config.colour, palette);
		const markOn = config.markColour ? ledColour(config.markColour, palette).on : on;
		const ox = (box.w - cols * pitch) / 2 + pitch / 2, oy = (box.h - rows * pitch) / 2 + pitch / 2;
		const top = Math.floor((rows - ROWS) / 2);
		const border = !!edge && rows >= ROWS + 4 && cols >= 12;
		const r = pitch * 0.36;
		const round = config.ends === 'round';
		const dark = config.clear === 'dots' || config.clear === 'both' ? 0 : 0.14; // Transparent: Dark dots

		const gkey = `${w}x${h}|${dpr}|${cols}|${rows}|${pitch}|${on}|${dark}|${round}`;
		if (ground?.key !== gkey) {
			const img = ground?.img ?? document.createElement('canvas');
			[img.width, img.height] = [w, h];
			const g = img.getContext('2d')!;
			g.setTransform(dpr, 0, 0, dpr, 0, 0);
			const off = new Path2D();
			for (let y = 0; y < rows; y++)
				for (let x = 0; x < cols; x++) {
					const [cx, cy] = [ox + x * pitch, oy + y * pitch];
					if (round && !inStadium(cx, cy, box.w, box.h)) continue; // past the round ends: no dot at all
					off.moveTo(cx + r, cy);
					off.arc(cx, cy, r, 0, Math.PI * 2);
				}
			g.globalAlpha = dark;
			g.fillStyle = on;
			g.fill(off);
			ground = { key: gkey, img };
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, w, h);
		ctx.drawImage(ground.img, 0, 0);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

		// Only the lit dots each step: the words' columns in view, and the edge.
		const lit: [number, number, number, string][] = [];
		const light = (x: number, y: number, c: string) => {
			const [cx, cy] = [ox + x * pitch, oy + y * pitch];
			if (noise(x, y) <= 0.004 || (round && !inStadium(cx, cy, box.w, box.h))) return; // a dead dot stays dark
			lit.push([cx, cy, 0.72 + 0.28 * noise(y, x), c]);
		};
		if (border)
			for (let y = 0; y < rows; y++)
				for (let x = 0; x < cols; x++) if ((y === 0 || y === rows - 1 || x === 0 || x === cols - 1) && (x + y) % 2 === 0) light(x, y, edge!);
		for (let x = Math.max(0, at); x < Math.min(cols, at + dots.length); x++)
			for (let ty = 0; ty < ROWS; ty++) {
				const y = ty + top;
				const onEdge = border && (y === 0 || y === rows - 1 || x === 0 || x === cols - 1) && (x + y) % 2 === 0;
				const col = dots[x - at]!;
				if (y >= 0 && y < rows && !onEdge && (col >> ty) & 1) light(x, y, col & MARK ? markOn : on);
			}
		for (const [cx, cy, v, c] of lit) {
			const k = r * 1.15;
			ctx.clearRect(cx - k, cy - k, k * 2, k * 2); // its dark dot out from under it, as before
			ctx.fillStyle = c;
			ctx.globalAlpha = 0.13 * v; // a little light spilling round the dot
			ctx.beginPath();
			ctx.arc(cx, cy, pitch * 0.62, 0, Math.PI * 2);
			ctx.fill();
			ctx.globalAlpha = v;
			ctx.beginPath();
			ctx.arc(cx, cy, r, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.globalAlpha = 1;
	}

	// One whole dot per step: 7 to 34 a second by Speed. Nothing while the tab is hidden.
	$effect(() => {
		const every = still ? 5000 : 1000 / (4 + (Number(config.speed) || 5) * 3);
		const t = setInterval(() => {
			if (document.hidden) return;
			if (still) next();
			else if (performance.now() < holdUntil) return;
			else {
				({ dots, at } = step(dots, at, cols, more, config.mark === 'own' ? ownMark(config.ownMark) : config.mark));
				if (at + dots.length < 0) next();
			}
			draw();
			keep();
		}, every);
		return () => clearInterval(t);
	});
	// Redrawn at once when the board, its colour or what it knows changes (a word read since the line started
	// shows from the next line on).
	$effect(() => {
		void [canvas, cols, rows, pitch, config.colour, config.clear, config.ends, box.w, box.h];
		untrack(() => (hold(), draw()));
	});
	// Something to say once the first words come in.
	$effect(() => {
		void Object.values(known).length;
		untrack(() => !current && (next(), first(), hold(), draw()));
	});
</script>

<div class="led" role="img" aria-label={current || 'LED sign'} bind:clientWidth={box.w} bind:clientHeight={box.h}>
	<canvas bind:this={canvas} style:width="{box.w}px" style:height="{box.h}px"></canvas>
</div>

<style>
	.led {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}

	canvas {
		position: absolute;
		inset: 0;
	}
</style>
