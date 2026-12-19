<script module lang="ts">
	// gro's own colour picker (owner's pick, 2026-10-13): a square for strength and brightness, a hue slider, the
	// hex, the palette's colours and the last ones picked. `use:picker` on an <input type="color"> opens it instead
	// of the browser's: the input stays the button (its look and handlers unchanged) and gets its value back, an
	// `input` event at most once a frame while dragging and a `change` when a colour is settled, so heavy work
	// belongs in onchange. Shown in the top layer, above a window; inside it, so the window does not see a click
	// outside. `use:picker={extra}` adds a row of named colours (raster's riso inks). The square's and slider's colours and the handle's white and black ring are the colours being
	// picked, not the palette's.
	import { mount, unmount } from 'svelte';
	import ColourPicker from '#lib/ColourPicker.svelte';

	/** More colours to offer, a row of their own under the palette's (raster's riso inks), each with its name.
	 * `transparent`: a Transparent choice beside the hex (draw's Background, owner 2026-11-17), called when picked. */
	export type Extra = { name?: string; list?: [hex: string, name: string][]; transparent?: () => void };
	export function picker(node: HTMLInputElement, extra?: Extra) {
		let open: Record<string, unknown> | null = null;
		const close = () => {
			if (open) unmount(open);
			open = null;
		};
		const click = (e: MouseEvent) => {
			e.preventDefault(); // not the browser's picker
			if (open) return void (open.finish as () => void)(); // the button again: closed
			open = mount(ColourPicker, { target: node.closest('dialog') ?? document.body, props: { input: node, extra, onclose: close } });
		};
		node.addEventListener('click', click);
		return { update: (next?: Extra) => void (extra = next), destroy: () => (node.removeEventListener('click', click), close()) };
	}

	const RECENT = 'gro-recent-colours';
	/** The colours picked last, newest first (this browser only). */
	export const recent = (): string[] => {
		try {
			return JSON.parse(localStorage.getItem(RECENT) ?? '[]');
		} catch {
			return [];
		}
	};
	function remember(hex: string) {
		try {
			localStorage.setItem(RECENT, JSON.stringify([hex, ...recent().filter((c) => c !== hex)].slice(0, 8)));
		} catch {
			// a private window: no recent colours
		}
	}
</script>

<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { fromHsv, toHsv, type Hsv } from '#lib/colour.js';
	import { cleanHex } from '#lib/modules/palettes.js';

	let { input, extra, onclose }: { input: HTMLInputElement; extra?: Extra; onclose: () => void } = $props();
	let pop = $state<HTMLDivElement>();
	let square = $state<HTMLDivElement>();
	// Read once: made fresh each time it opens.
	let hsv = $state<Hsv>(toHsv(untrack(() => input.value)));
	const hex = $derived(fromHsv(hsv));
	const root = getComputedStyle(document.documentElement);
	// Each colour once: a palette may use one colour twice (owner, 2026-11-05: two the same broke the picker).
	// Every colour of the palette, one pair or three (owner, 2026-11-18; `palette-all` from lookVars).
	const palette = [...new Set(root.getPropertyValue('--palette-all').trim().split(/\s+/).map((c) => cleanHex(c) ?? '').filter(Boolean))];
	const lately = recent();
	let unsettled = false;
	let frame = 0;

	/** While dragging: the input's value now, its `input` event once a frame. */
	function live(next: Hsv) {
		hsv = next;
		input.value = hex.toLowerCase();
		unsettled = true;
		frame ||= requestAnimationFrame(() => ((frame = 0), input.dispatchEvent(new Event('input', { bubbles: true }))));
	}
	/** A colour settled: `input` and `change`, and kept among the recent ones. */
	function settle(next?: Hsv) {
		if (next) hsv = next;
		cancelAnimationFrame(frame);
		frame = 0;
		input.value = hex.toLowerCase();
		input.dispatchEvent(new Event('input', { bubbles: true }));
		input.dispatchEvent(new Event('change', { bubbles: true }));
		remember(hex);
		unsettled = false;
	}

	function fromSquare(e: PointerEvent) {
		const r = square!.getBoundingClientRect();
		const clamp = (n: number) => Math.min(1, Math.max(0, n));
		live([hsv[0], clamp((e.clientX - r.left) / r.width), 1 - clamp((e.clientY - r.top) / r.height)]);
	}
	function squareKeys(e: KeyboardEvent) {
		const step = e.shiftKey ? 0.1 : 0.02;
		const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
		if (!d) return;
		e.preventDefault();
		settle([hsv[0], Math.min(1, Math.max(0, hsv[1] + d[0]!)), Math.min(1, Math.max(0, hsv[2] + d[1]!))]);
	}

	onMount(() => {
		const p = pop!;
		p.showPopover();
		// Under the button, or above it when there is no room; always inside the screen.
		const b = input.getBoundingClientRect();
		const { width, height } = p.getBoundingClientRect();
		const below = b.bottom + 8 + height <= innerHeight;
		p.style.left = `${Math.max(8, Math.min(b.left + b.width / 2 - width / 2, innerWidth - width - 8))}px`;
		p.style.top = `${Math.max(8, below ? b.bottom + 8 : b.top - 8 - height)}px`;
		// Its own ways out, so Esc and a click outside close only the picker, never the window under it.
		const key = (e: KeyboardEvent) => e.key === 'Escape' && (e.preventDefault(), e.stopPropagation(), finish());
		const press = (e: PointerEvent) => !p.contains(e.target as Node) && e.target !== input && finish();
		addEventListener('keydown', key, true);
		addEventListener('pointerdown', press, true);
		return () => (removeEventListener('keydown', key, true), removeEventListener('pointerdown', press, true));
	});

	export function finish() {
		if (unsettled) settle();
		onclose();
	}
</script>

<!-- Keys stay here (the space bar would make a new palette in Palettes). -->
<div bind:this={pop} class="picker panel" popover="manual" role="dialog" aria-label="Pick a colour" tabindex="-1" onkeydown={(e) => e.key !== 'Escape' && e.stopPropagation()}>
	<div
		bind:this={square}
		class="square"
		role="slider"
		tabindex="0"
		aria-label="Strength and brightness"
		aria-valuetext="strength {Math.round(hsv[1] * 100)}%, brightness {Math.round(hsv[2] * 100)}%"
		aria-valuenow={Math.round(hsv[1] * 100)}
		style:--hue="hsl({hsv[0]} 100% 50%)"
		onpointerdown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), fromSquare(e))}
		onpointermove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && fromSquare(e)}
		onpointerup={() => settle()}
		onkeydown={squareKeys}
	>
		<span class="handle" style:left="{hsv[1] * 100}%" style:top="{(1 - hsv[2]) * 100}%" style:background={hex}></span>
	</div>
	<input class="hue" type="range" min="0" max="359" aria-label="Hue" value={Math.round(hsv[0])} oninput={(e) => live([+e.currentTarget.value, hsv[1], hsv[2]])} onchange={() => settle()} />
	<div class="row">
		<span class="now" style:background={hex}></span>
		<input
			class="input hex"
			aria-label="Hex"
			value={hex.slice(1)}
			spellcheck="false"
			maxlength="7"
			onfocus={(e) => e.currentTarget.select()}
			onchange={(e) => {
				const c = cleanHex(e.currentTarget.value);
				if (c) settle(toHsv(c));
				else e.currentTarget.value = hex.slice(1);
			}}
			onkeydown={(e) => e.key === 'Enter' && (e.currentTarget.blur(), finish())}
		/>
		{#if extra?.transparent}<button class="dot clear" aria-label="Transparent" title="Transparent" onclick={() => ((unsettled = false), extra.transparent!(), onclose())}></button>{/if}
	</div>
	{#each [{ name: 'Palette', list: palette.map((c): [string, string] => [c, c]) }, ...(extra?.list ? [{ name: extra.name ?? 'More', list: extra.list }] : []), { name: 'Recent', list: lately.map((c): [string, string] => [c, c]) }] as { name, list } (name)}
		{#if list.length}
			<div class="dots" role="group" aria-label={name}>
				{#each list as [c, label], i (i)}<button class="dot" aria-label="{name} {label}" title={label === c ? c : `${label} ${c}`} style:background={c} onclick={() => settle(toHsv(c))}></button>{/each}
			</div>
		{/if}
	{/each}
</div>

<style>
	.picker {
		position: fixed;
		inset: auto;
		margin: 0;
		width: 232px;
		padding: 12px;
		display: grid;
		gap: 10px;
		box-sizing: border-box;
	}

	.square {
		position: relative;
		height: 150px;
		border-radius: var(--radius-sm);
		background: linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, var(--hue));
		cursor: crosshair;
		touch-action: none;
		outline: none;
	}

	.square:focus-visible {
		box-shadow: 0 0 0 2px var(--focus);
	}

	.handle {
		position: absolute;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		box-shadow:
			0 0 0 2px #fff,
			0 0 0 3px rgb(0 0 0 / 0.5);
		pointer-events: none;
	}

	.hue {
		appearance: none;
		width: 100%;
		height: 14px;
		margin: 0;
		border-radius: 999px;
		background: linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00);
		cursor: pointer;
	}

	.hue::-webkit-slider-thumb {
		appearance: none;
		width: 16px;
		height: 16px;
		border-radius: 50%;
		background: transparent;
		box-shadow:
			0 0 0 2px #fff,
			0 0 0 3px rgb(0 0 0 / 0.5);
	}

	.hue::-moz-range-thumb {
		width: 16px;
		height: 16px;
		border: 0;
		border-radius: 50%;
		background: transparent;
		box-shadow:
			0 0 0 2px #fff,
			0 0 0 3px rgb(0 0 0 / 0.5);
	}

	.hue:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.now {
		flex: none;
		width: 34px;
		height: 34px;
		border-radius: 50%;
		box-shadow: var(--bead);
	}

	.hex {
		font-family: inherit;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.dots {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.dot {
		all: unset;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		box-shadow: var(--bead);
		cursor: pointer;
	}

	/* Transparent: a checkerboard, as design programs show see-through. */
	.clear {
		flex: none;
		background: repeating-conic-gradient(var(--page-muted) 0 25%, transparent 0 50%) 0 0 / 10px 10px;
	}

	.dot:hover,
	.dot:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}
</style>
