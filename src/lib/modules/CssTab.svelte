<script lang="ts">
	// Design tools → CSS (owner, 2026-10-07; one card each, 2026-10-08): the CSS that is annoying to write from
	// memory, made with sliders and seen at once. Shadow (box-shadow), Gradient (2026-10-29: Linear, Radial, Conic or
	// Mesh, two to five colour stops, the dashboard's palette at a click, grain; Copy SVG too), Easing (a cubic-bezier curve: drag its two
	// handles, or start from a ready one) and Animation (ready keyframes, at that easing and a length). Each card:
	// Copy CSS, or Copy AI prompt (the same CSS with a line saying what it is for, for an AI coding helper).
	import { picker } from '#lib/ColourPicker.svelte';
	import Icon from '#lib/Icon.svelte';
	import { getApp } from '#lib/app.js';
	import { DEFAULT_LOOK, paletteOf } from '#lib/theme.js';
	import { ANIMATIONS, animationCss, bezierCss, EASINGS, GRADIENT_KINDS, gradientCss, gradientSvg, promptFor, shadowCss, type Bezier, type Gradient, type Shadow } from '#lib/modules/designtools.js';

	let { copy }: { copy: (text: string, what: string) => void } = $props();

	const app = getApp();
	// The dashboard's Primary and Secondary to start.
	const [, , first, second] = paletteOf(app?.look() ?? DEFAULT_LOOK);
	let gradient = $state<Gradient>({ kind: 'linear', angle: 135, stops: [first!, second!], grain: 0 });
	const gradientText = $derived(gradientCss(gradient));
	const gradientFile = $derived(gradientSvg(gradient));
	/** The dashboard's own colours as stops: Primary, Secondary, Surface. */
	const fromPalette = () => {
		if (!app) return;
		const [, surface, primary, secondary] = paletteOf(app.look());
		gradient.stops = [primary, secondary, surface];
	};
	let shadow = $state<Shadow>({ x: 0, y: 10, blur: 30, spread: -6, colour: '#000000', opacity: 35, inset: false });
	let bezier = $state<Bezier>([0.34, 1.56, 0.64, 1]);
	let ms = $state(600);
	let anim = $state('Slide up');
	let animMs = $state(600);
	let loop = $state(false);
	let runEase = $state(0); // bumped by Play: the preview starts over
	let runAnim = $state(0);

	const shadowText = $derived(shadowCss(shadow));
	const easeText = $derived(`transition: transform ${ms}ms ${bezierCss(bezier)};`);
	const animText = $derived(animationCss(anim, animMs, bezier, loop));
	const slug = (s: string) => s.toLowerCase().replace(/\s+/g, '-');

	// The curve: a 200 × 200 box (y up), room above and below for curves that overshoot (to 1.5 and -0.5).
	const S = 200, PAD = 110;
	const px = (x: number, y: number) => [x * S, PAD + (1 - y) * S] as const;
	const curve = $derived(`M${px(0, 0)}C${px(bezier[0], bezier[1])} ${px(bezier[2], bezier[3])} ${px(1, 1)}`);
	let svg = $state<SVGSVGElement>();
	let dragging: 0 | 2 | null = null;
	function move(e: PointerEvent) {
		if (dragging === null || !svg) return;
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
		const x = Math.min(1, Math.max(0, p.x / S)), y = Math.min(1.5, Math.max(-0.5, 1 - (p.y - PAD) / S));
		bezier[dragging] = +x.toFixed(2);
		bezier[dragging + 1] = +y.toFixed(2);
	}
	const grab = (i: 0 | 2) => (e: PointerEvent) => ((dragging = i), (e.currentTarget as Element).setPointerCapture(e.pointerId));
	// The handles by keyboard: arrows move one a step (Shift: a bigger one).
	function nudge(i: 0 | 2, e: KeyboardEvent) {
		const d = e.shiftKey ? 0.1 : 0.02;
		const [dx, dy] = ({ ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] } as Record<string, [number, number]>)[e.key] ?? [0, 0];
		if (!dx && !dy) return;
		e.preventDefault();
		bezier[i] = +Math.min(1, Math.max(0, bezier[i]! + dx)).toFixed(2);
		bezier[i + 1] = +Math.min(1.5, Math.max(-0.5, bezier[i + 1]! + dy)).toFixed(2);
	}
</script>

{#snippet out(name: string, text: string, what: string)}
	<pre class="code" aria-label="{name} CSS">{text}</pre>
	<div class="bar">
		<span class="gap"></span>
		<button class="btn small" onclick={() => copy(promptFor(what, text), 'AI prompt')}><Icon name="copy" />Copy AI prompt</button>
		<button class="btn small primary" onclick={() => copy(text, `${name} CSS`)}><Icon name="copy" />Copy CSS</button>
	</div>
{/snippet}

<section class="card" aria-label="Shadow">
	<h3>Shadow</h3>
	<div class="split">
		<div class="controls">
			{#each [['x', 'Across', -60, 60], ['y', 'Down', -60, 60], ['blur', 'Blur', 0, 120], ['spread', 'Spread', -60, 60], ['opacity', 'Strength', 0, 100]] as const as [k, label, min, max] (k)}
				<label class="line"><span class="caption">{label} <span class="value">{shadow[k]}{k === 'opacity' ? '%' : 'px'}</span></span><input class="slider" type="range" {min} {max} aria-label={label} bind:value={shadow[k]} /></label>
			{/each}
			<div class="line">
				<span class="caption">Colour</span>
				<label class="sw-own"><input type="color" use:picker aria-label="Shadow colour" bind:value={shadow.colour} /><i style:background={shadow.colour}></i></label>
			</div>
			<label class="switch"><input type="checkbox" bind:checked={shadow.inset} /><span class="track"></span>Inside</label>
		</div>
		<div class="stage"><div class="card-demo" style={shadowText}></div></div>
	</div>
	{@render out('Shadow', shadowText, `${shadow.inset ? 'an inner' : 'a'} shadow on the card or panel`)}
</section>

<section class="card" aria-label="Gradient">
	<h3>Gradient</h3>
	<div class="split">
		<div class="controls">
			<div class="seg" role="group" aria-label="Kind of gradient">
				{#each GRADIENT_KINDS as [k, label] (k)}<button aria-pressed={gradient.kind === k} onclick={() => (gradient.kind = k)}>{label}</button>{/each}
			</div>
			<div class="line">
				<span class="caption">Colours</span>
				<div class="stops">
					{#each gradient.stops as c, i (i)}
						<span class="stop">
							<label class="sw-own" title={c}><input type="color" use:picker aria-label="Colour {i + 1}" value={c.toLowerCase()} onchange={(e) => (gradient.stops[i] = e.currentTarget.value.toUpperCase())} /><i style:background={c}></i></label>
							{#if gradient.stops.length > 2}<button class="unstop" aria-label="Take out colour {i + 1}" title="Take it out" onclick={() => gradient.stops.splice(i, 1)}><Icon name="x" /></button>{/if}
						</span>
					{/each}
					{#if gradient.stops.length < 5}<button class="btn small ghost" aria-label="Add a colour" title="Add a colour" onclick={() => gradient.stops.push(gradient.stops.at(-1)!)}><Icon name="plus" /></button>{/if}
				</div>
			</div>
			{#if app}<button class="btn small" onclick={fromPalette}>The dashboard's colours</button>{/if}
			<label class="line"><span class="caption">Angle <span class="value">{gradient.angle}°</span></span><input class="slider" type="range" min="0" max="360" aria-label="Angle" disabled={gradient.kind === 'radial' || gradient.kind === 'mesh'} bind:value={gradient.angle} /></label>
			<label class="line"><span class="caption">Grain <span class="value">{gradient.grain}%</span></span><input class="slider" type="range" min="0" max="100" aria-label="Grain" bind:value={gradient.grain} /></label>
		</div>
		<div class="stage"><div class="gradient-demo" aria-label="The gradient" role="img" style={gradientText}></div></div>
	</div>
	{@render out('Gradient', gradientText, `this ${gradient.kind} gradient as the background`)}
	<div class="bar">
		<span class="gap"></span>
		<button class="btn small" disabled={!gradientFile} title={gradientFile ? undefined : 'SVG cannot draw a conic gradient'} onclick={() => gradientFile && copy(gradientFile, 'Gradient SVG')}><Icon name="copy" />Copy SVG</button>
	</div>
</section>

<section class="card" aria-label="Easing">
	<h3>Easing</h3>
	<div class="split">
		<div class="controls">
			<div class="chips" role="group" aria-label="Ready curves">
				{#each EASINGS as [name, b] (name)}<button class="chip" aria-pressed={b.join() === bezier.join()} onclick={() => ((bezier = [...b]), runEase++)}>{name}</button>{/each}
			</div>
			<svg bind:this={svg} class="curve" viewBox="-8 -8 {S + 16} {S + 2 * PAD + 16}" role="img" aria-label="Easing curve: drag the two handles" onpointermove={move} onpointerup={() => (dragging = null)}>
				<rect x="0" y={PAD} width={S} height={S} class="box" />
				<line x1={px(0, 0)[0]} y1={px(0, 0)[1]} x2={px(bezier[0], bezier[1])[0]} y2={px(bezier[0], bezier[1])[1]} class="arm" />
				<line x1={px(1, 1)[0]} y1={px(1, 1)[1]} x2={px(bezier[2], bezier[3])[0]} y2={px(bezier[2], bezier[3])[1]} class="arm" />
				<path d={curve} class="path" />
				<circle cx={px(bezier[0], bezier[1])[0]} cy={px(bezier[0], bezier[1])[1]} r="9" class="handle" role="slider" tabindex="0" aria-label="First handle" aria-valuenow={bezier[0]} aria-valuetext="{bezier[0]}, {bezier[1]}" onpointerdown={grab(0)} onkeydown={(e) => nudge(0, e)} />
				<circle cx={px(bezier[2], bezier[3])[0]} cy={px(bezier[2], bezier[3])[1]} r="9" class="handle" role="slider" tabindex="0" aria-label="Second handle" aria-valuenow={bezier[2]} aria-valuetext="{bezier[2]}, {bezier[3]}" onpointerdown={grab(2)} onkeydown={(e) => nudge(2, e)} />
			</svg>
			<label class="line"><span class="caption">Length <span class="value">{ms} ms</span></span><input class="slider" type="range" min="100" max="3000" step="50" aria-label="Easing length" bind:value={ms} /></label>
		</div>
		<div class="stage">
			{#key runEase}<div class="rail"><span class="ball" style:animation="slide {ms}ms {bezierCss(bezier)} both"></span></div>{/key}
			<button class="btn small play" onclick={() => runEase++}><Icon name="play" />Play</button>
		</div>
	</div>
	{@render out('Easing', easeText, `this easing curve (${ms} ms) for transitions`)}
</section>

<section class="card" aria-label="Animation">
	<h3>Animation</h3>
	<div class="split">
		<div class="controls">
			<div class="chips" role="group" aria-label="Animations">
				{#each Object.keys(ANIMATIONS) as name (name)}<button class="chip" aria-pressed={anim === name} onclick={() => ((anim = name), runAnim++)}>{name}</button>{/each}
			</div>
			<p class="note">At the easing above.</p>
			<label class="line"><span class="caption">Length <span class="value">{animMs} ms</span></span><input class="slider" type="range" min="100" max="3000" step="50" aria-label="Animation length" bind:value={animMs} /></label>
			<label class="switch"><input type="checkbox" bind:checked={loop} /><span class="track"></span>Again and again</label>
		</div>
		<div class="stage">
			{#key runAnim}{@html `<style>@keyframes demo-${slug(anim)} { ${ANIMATIONS[anim]} }</style>`}<div class="card-demo small" style:animation="demo-{slug(anim)} {animMs}ms {bezierCss(bezier)} {loop ? 'infinite' : 'both'}"></div>{/key}
			<button class="btn small play" onclick={() => runAnim++}><Icon name="play" />Play</button>
		</div>
	</div>
	{@render out('Animation', animText, `a "${anim}" animation (${animMs} ms${loop ? ', looping' : ', once'}) on the element`)}
</section>

<style>
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.gap {
		flex: 1;
	}

	.btn :global(svg.i) {
		width: 14px;
		height: 14px;
	}

	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 12px;
	}

	.controls {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.line {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	/* One width for every slider, in the Accent colour (as in Settings). */
	.slider {
		flex: none;
		width: 170px;
		accent-color: var(--accent);
	}

	.note {
		margin: 0;
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	.sw-own {
		position: relative;
		display: block;
		width: var(--swatch, 22px);
		height: var(--swatch, 22px);
	}

	.sw-own input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}

	.sw-own i {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		box-shadow: var(--bead);
	}

	/* Ready-made picks, quick to try one after another (owner, 2026-10-08), as Palettes' filters. */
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

	.curve {
		width: 100%;
		max-height: 260px;
		touch-action: none;
	}

	.box {
		fill: var(--well);
	}

	.arm {
		stroke: var(--page-muted);
		stroke-width: 1.5;
	}

	.path {
		fill: none;
		stroke: var(--accent);
		stroke-width: 4;
		stroke-linecap: round;
	}

	.handle {
		fill: var(--text);
		cursor: grab;
	}

	.handle:focus-visible {
		outline: none;
		stroke: var(--focus);
		stroke-width: 3;
	}

	/* What it looks like, in a well. */
	.gradient-demo {
		position: absolute;
		inset: 0;
	}

	.stops {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.stop {
		position: relative;
	}

	.unstop {
		all: unset;
		position: absolute;
		top: -6px;
		right: -6px;
		display: grid;
		place-items: center;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: var(--panel);
		cursor: pointer;
	}

	.unstop :global(svg.i) {
		width: 10px;
		height: 10px;
	}

	.stage {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 200px;
		border-radius: var(--radius-sm);
		background: var(--well);
		overflow: hidden;
	}

	.play {
		position: absolute;
		right: 8px;
		bottom: 8px;
		gap: 6px;
	}

	.card-demo {
		width: 160px;
		height: 100px;
		border-radius: 14px;
		background: var(--section);
	}

	.card-demo.small {
		width: 80px;
		height: 80px;
		background: var(--accent);
	}

	/* The line the ball runs along (not `.track`: that is the switch's). */
	.rail {
		position: relative;
		width: 80%;
		height: 4px;
		border-radius: 2px;
		background: var(--section);
	}

	.ball {
		position: absolute;
		top: -10px;
		left: 0;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: var(--accent);
	}

	@keyframes -global-slide {
		from {
			left: 0;
		}
		to {
			left: calc(100% - 24px);
		}
	}

	.code {
		margin: 0;
		padding: 12px 14px;
		border-radius: var(--radius-sm);
		background: var(--well);
		font-size: calc(12px * var(--text-scale, 1));
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
</style>
