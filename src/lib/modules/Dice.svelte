<script lang="ts">
	// Dice (owner, 2026-10-16; the role-playing set, tumbling in 3D, 2026-10-19; smooth again 2026-10-20; rules in dice.ts): one
	// cell; a tap rolls the die picked in Edit (d4 to d20, or d100 on a d10). It tumbles on all three axes and lands
	// with the face of the number rolled towards you (none with reduced motion). Drawn sharp on a canvas, one dot per
	// screen pixel (it was pixelated like the Theme switch until the owner asked it smooth). Its colour is a module colour (Auto: the tile's
	// Accent), lit from the top left, each face's number in black or white, whichever reads. Nothing is kept.
	import { untrack } from 'svelte';
	import { iconColourOn } from '#lib/theme.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { apply, faceOf, facing, numbers, rollOf, solid, times, turn, type M, type V } from '#lib/modules/dice.js';
	import { paintBase, readPaint } from '#lib/modules/paint.js';

	type DiceConfig = { sides?: string; dieColour?: string };
	let { config, tile }: ModuleProps<DiceConfig> = $props();
	/** One canvas dot per screen pixel: sharp, not pixelated (owner, 2026-10-20). */
	const PIXEL = 1 / (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);
	const ROLL = 1000; // ms

	const sides = $derived(Number(config.sides) || 6);
	const shape = $derived(solid(sides));
	/** Each face's number: d100's d10 counts in tens. */
	const faceNumbers = $derived(numbers(shape));
	const label = (i: number) => String((faceNumbers[i] ?? i + 1) * (sides === 100 ? 10 : 1));
	let value = $state(0);
	let rest = $state<M | null>(null); // how it lies after the last roll
	let rolling = $state(false);
	let size = $state(0);
	let canvas = $state<HTMLCanvasElement>();
	/** The numbers, on a canvas of their own over the die. */
	let ink = $state<HTMLCanvasElement>();

	/** The face that shows a result (d100: the tens face nearest it). */
	const faceFor = (v: number) => shape.faces[faceNumbers.indexOf(sides === 100 ? Math.min(10, Math.max(1, Math.round(v / 10))) : v)] ?? shape.faces[0]!;
	// A new die (the first, or another picked in Edit): a roll of its own to start, lying still.
	$effect(() => {
		void shape;
		untrack(() => {
			value = rollOf(sides);
			rest = facing(shape, faceFor(value));
		});
	});

	/** A d6's dots on each face, in thirds (0, 1, 2) across and down. */
	const PIPS: Record<number, [number, number][]> = {
		1: [[1, 1]],
		2: [[0, 0], [2, 2]],
		3: [[0, 0], [1, 1], [2, 2]],
		4: [[0, 0], [2, 0], [0, 2], [2, 2]],
		5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
		6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]]
	};
	const hex = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888888');
	const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
	const shade = (h: string, k: number) => '#' + rgb(h).map((c) => Math.round(Math.min(255, c * k)).toString(16).padStart(2, '0')).join('');
	const LIGHT: V = (() => {
		const l: V = [-0.45, 0.6, 0.75];
		const n = Math.hypot(...l);
		return [l[0] / n, l[1] / n, l[2] / n];
	})();

	/** One picture of the die turned by `m`, `grow` its size (a little smaller mid-roll); the result shown on the face
	 * towards you once it lies still. */
	function draw(m: M, grow = 1, settled = true) {
		const ctx = canvas?.getContext('2d');
		const pen = ink?.getContext('2d');
		if (!ctx || !pen || !size) return;
		const n = Math.max(12, Math.round(size / PIXEL));
		if (canvas!.width !== n) [canvas!.width, canvas!.height] = [n, n];
		if (ink!.width !== n * 2) [ink!.width, ink!.height] = [n * 2, n * 2];
		ctx.clearRect(0, 0, n, n);
		pen.clearRect(0, 0, n * 2, n * 2);
		const picked = paintBase(config.dieColour, tile?.accent ?? '#888888', tile?.roles);
		const none = picked === '';
		const base = hex(picked);
		ctx.globalAlpha = readPaint(config.dieColour).solid / 100;
		const r = (n / 2) * 0.9 * grow;
		const at = (p: V): [number, number] => {
			const q = apply(m, p);
			const k = 6 / (6 - q[2]); // a little perspective
			return [n / 2 + q[0] * r * k, n / 2 - q[1] * r * k];
		};
		const front = shape.faces
			.map((f, i) => ({ f, i, ...faceOf(shape, f) }))
			.map((x) => ({ ...x, z: apply(m, x.normal)[2] }))
			.filter((x) => x.z > 0)
			.sort((a, b) => a.z - b.z);
		for (const x of front) {
			const fill = shade(base, 0.42 + 0.66 * Math.max(0, apply(m, x.normal).reduce((s, c, j) => s + c * LIGHT[j]!, 0)));
			ctx.beginPath();
			x.f.forEach((p, j) => ctx[j ? 'lineTo' : 'moveTo'](...at(shape.points[p]!)));
			ctx.closePath();
			if (!none) {
				ctx.fillStyle = fill;
				ctx.fill();
			}
			ctx.strokeStyle = none ? (tile?.text ?? '#ffffff') : shade(base, 0.45);
			ctx.lineWidth = Math.max(0.7, n / 110);
			ctx.stroke();
			// Lying still: only the result, on the face towards you. Tumbling: the numbers of the faces turned well
			// towards you flash by.
			const top = settled && x.f === faceFor(value);
			// A d6 has dots (owner, 2026-10-19), drawn in the face's own plane, so they tilt with it while it tumbles.
			if (sides === 6) {
				if (settled ? !top : x.z < 0.3) continue;
				const [a, b, c, d] = x.f.map((p) => shape.points[p]!) as [V, V, V, V];
				const on = (u: number, v: number): V => [0, 1, 2].map((k) => (1 - u) * (1 - v) * a[k]! + u * (1 - v) * b[k]! + u * v * c[k]! + (1 - u) * v * d[k]!) as V;
				const side = Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]);
				pen.globalAlpha = ctx.globalAlpha;
				pen.fillStyle = none ? (tile?.text ?? '#ffffff') : iconColourOn(fill);
				for (const [u, v] of PIPS[top ? value : (faceNumbers[x.i] ?? 1)] ?? []) {
					const [px, py] = at(on(0.22 + u * 0.28, 0.22 + v * 0.28));
					pen.beginPath();
					pen.arc(px * 2, py * 2, Math.max(1.5, side * 0.2), 0, Math.PI * 2);
					pen.fill();
				}
				continue;
			}
			if (settled ? !top : x.z < 0.75) continue;
			const words = top ? String(value) : label(x.i);
			const [cx, cy] = at(x.centre);
			const reach = Math.min(...x.f.map((p) => Math.hypot(at(shape.points[p]!)[0] - cx, at(shape.points[p]!)[1] - cy)));
			pen.globalAlpha = ctx.globalAlpha;
			pen.font = `700 ${Math.max(8, Math.round(2 * reach * (words.length > 2 ? 0.6 : words.length > 1 ? 0.82 : 1.05)))}px monospace`;
			pen.textAlign = 'center';
			pen.textBaseline = 'middle';
			pen.fillStyle = none ? (tile?.text ?? '#ffffff') : iconColourOn(fill);
			pen.fillText(words, cx * 2, cy * 2 + 1);
		}
		ctx.globalAlpha = 1;
	}

	// Still: as it lies; again when the colour, the die or the tile changes.
	$effect(() => {
		void [config.dieColour, tile, size, canvas, ink];
		if (rest && !rolling) draw(rest);
	});

	function roll() {
		if (rolling) return;
		value = rollOf(sides);
		const end = facing(shape, faceFor(value));
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return void (rest = end);
		rolling = true;
		// Two turns round random axes, slowing to nothing, on top of where it lands: it tumbles on all three axes and
		// comes to rest exactly there.
		const axis = (): V => [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1];
		const [a, b] = [axis(), axis()];
		const [sa, sb] = [(2.5 + Math.random() * 2) * Math.PI * 2, (1 + Math.random()) * Math.PI * 2];
		const start = performance.now();
		const frame = (now: number) => {
			const t = Math.min(1, (now - start) / ROLL);
			const left = 1 - (1 - (1 - t) ** 3); // eases out: fast, then slower
			draw(times(end, times(turn(a, sa * left), turn(b, sb * left))), 1 - 0.18 * Math.sin(Math.PI * t), t >= 1);
			if (t < 1) requestAnimationFrame(frame);
			else ((rest = end), (rolling = false));
		};
		requestAnimationFrame(frame);
	}
</script>

<button class="dice" title="Roll" aria-label="Roll the d{sides}: {value}" onclick={roll}>
	<span class="die" bind:clientWidth={size}><canvas bind:this={canvas}></canvas><canvas class="ink" bind:this={ink}></canvas></span>
</button>

<style>
	.dice {
		all: unset;
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		display: grid;
		place-items: center;
		container-type: size;
		cursor: pointer;
	}

	/* As big as the tile allows (owner: the room round it was too much). */
	.die {
		position: relative;
		display: block;
		width: 100cqmin;
		height: 100cqmin;
	}

	.ink {
		position: absolute;
		inset: 0;
	}

	canvas {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dice:focus-visible {
		outline: 2px solid var(--tile-accent, var(--accent));
		outline-offset: -4px;
		border-radius: var(--radius-sm);
	}
</style>
