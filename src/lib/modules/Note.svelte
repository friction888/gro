<script lang="ts">
	// Note preset, drawn directly: a text area you write in; its text is saved as the module's `text` value.
	// A click writes; pressed and held still a moment, the note is picked up and drags from anywhere (owner, 2026-10-23;
	// `data-hold-drag`, Grid.svelte); a thin edge and its name band drag at once as before. While not being written in it can show links and bold, or be
	// a Checklist (owner's calls, 2026-10-01; src/lib/modules/notetext.ts); click it to write.
	// Compact (a small spot): its first line; clicked, the note grows out of it to write in.
	// Hidden (Hide in its menu; owner, 2026-10-23): only its name, never its words; a double click opens it in a window.
	import { paint } from '#lib/modules/paint.js';
	import { FONTS } from '#lib/theme.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import GrowOut from '#lib/modules/GrowOut.svelte';
	import { clearDone, firstLine, hasRich, items, rich, toggle } from '#lib/modules/notetext.js';
	import Modal from '#lib/Modal.svelte';
	import Icon from '#lib/Icon.svelte';
	import { toBody } from '#lib/portal.js';

	type NoteConfig = {
		text?: string;
		showAs?: string;
		textSize?: number;
		align?: string;
		weight?: string;
		lineSpacing?: string;
		textColour?: string;
		font?: string;
		rich?: boolean;
		spellcheck?: boolean;
		closed?: boolean;
	};
	let { config, size, tile, setValue, name }: ModuleProps<NoteConfig> = $props();
	const text = $derived(config.text ?? '');
	// One size in px (owner's call, 2026-10-01: Small / Medium / Large, which followed the tile, are gone).
	const fontSize = $derived(`calc(${config.textSize ?? 16}px * var(--text-scale, 1))`);
	const WEIGHT: Record<string, number> = { regular: 400, bold: 700, black: 800 };
	const SPACING: Record<string, number> = { tight: 1.2, normal: 1.5, loose: 1.9 };
	const checklist = $derived(config.showAs === 'checklist');
	// A view to read when there is something to show in it (ticks, a link, **bold**); a plain note is written
	// in straight away, as always.
	const reads = $derived(checklist || (config.rich !== false && hasRich(text)));
	// One cell (UI review #2, 2026-11-23): always the spot, its words big, or the note's icon when empty (its
	// placeholder was cut to "Write").
	const one = $derived(size.w <= 2 && size.h <= 2);
	const compact = $derived(one || size.width < 90 || size.height < 60);
	// Words only when they can be 10 px or more (UI review #8); else the icon, and the words when it is opened.
	const oneWords = $derived(one && Math.min(size.width, size.height) * 0.15 >= 10);

	let editing = $state(false);
	let area = $state<HTMLTextAreaElement>();
	function write(e: MouseEvent) {
		if ((e.target as Element).closest('a, input, button')) return; // a link, a tick, Clear ticked
		editing = true;
		requestAnimationFrame(() => area?.focus());
	}
	const save = (t: string) => setValue?.('text', t);

	let spot = $state<HTMLElement>();
	let grown = $state(false);
	let field = $state<HTMLTextAreaElement>();
	const unit = $derived(size.width / Math.max(1, size.w)); // px per half-cell
	function openNote() {
		grown = true;
		requestAnimationFrame(() => field?.focus());
	}

	let lid = $state<HTMLElement>();
	let modal = $state<Modal>();
	let reading = $state(false);
	function openWindow() {
		reading = true;
		modal?.open();
	}
</script>

{#snippet writing(cls: string)}
	<textarea
		class={cls}
		data-hold-drag
		aria-label="Note"
		spellcheck={config.spellcheck !== false}
		bind:this={area}
		value={text}
		oninput={(e) => save(e.currentTarget.value)}
		onblur={() => (editing = false)}
		style:text-align={config.align}
	></textarea>
{/snippet}

{#if config.closed}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="closed" bind:this={lid} title="Double-click to open" ondblclick={openWindow} onkeydown={(e) => e.key === 'Enter' && openWindow()}>
		<Icon name="lock" />
		<span class="lid-name">{name || 'Note'}</span>
	</div>
{:else if compact}
	<button class="line" class:one style:--one={one ? `${Math.min(size.width, size.height)}px` : undefined} bind:this={spot} title="Open the note" aria-label={one && (!text.trim() || !oneWords) ? 'Open the note' : undefined} onclick={openNote}>{#if one && (!text.trim() || !oneWords)}<Icon name="note" />{:else}<span>{firstLine(text)}</span>{/if}</button>
	{#if grown}
		<GrowOut anchor={spot!} w={Math.max(size.w, Math.ceil(300 / unit))} h={Math.max(size.h, Math.ceil(220 / unit))} text={tile?.text ?? 'var(--text)'} onclose={() => (grown = false)}>
			<textarea class="note grown" aria-label="Note" spellcheck={config.spellcheck !== false} bind:this={field} value={text} oninput={(e) => save(e.currentTarget.value)}></textarea>
		</GrowOut>
	{/if}
{:else}
	<div
		class="box"
		style:font-size={fontSize}
		style:font-weight={WEIGHT[config.weight ?? 'regular'] ?? 400}
		style:line-height={SPACING[config.lineSpacing ?? 'normal'] ?? 1.5}
		style:color={config.textColour ? paint(config.textColour, 'currentColor', tile?.roles) : undefined}
		style:font-family={config.font && FONTS[config.font] ? FONTS[config.font] : undefined}
	>
		{#if !reads || editing}
			{@render writing('note')}
		{:else}
			<!-- Reading: links open, ticks tick; a click anywhere else writes. -->
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<div class="read gro-interactive" data-hold-drag style:text-align={config.align} onclick={write}>
				{#if checklist}
					{#each items(text) as item, i (i)}
						<label class="item" class:done={item.done}><input type="checkbox" checked={item.done} onchange={() => save(toggle(text, i))} /><span>{@html rich(item.label)}</span></label>
					{/each}
					{#if items(text).some((x) => x.done)}<button class="clear" onclick={() => save(clearDone(text))}>Clear ticked</button>{/if}
				{:else}
					{@html rich(text)}
				{/if}
				{#if !text.trim()}<span class="empty">Click to write</span>{/if}
			</div>
		{/if}
	</div>
{/if}

<!-- The window for a hidden note, always there (moved to the page's top level; taking it away breaks the tile). -->
<div use:toBody>
	<Modal bind:this={modal} title={name || 'Note'} tile={() => lid?.getBoundingClientRect()} onclosed={() => (reading = false)}>
		{#if reading}
			<textarea
				class="note window"
				aria-label="Note"
				spellcheck={config.spellcheck !== false}
				value={text}
				oninput={(e) => save(e.currentTarget.value)}
				style:font-size={fontSize}
				style:font-weight={WEIGHT[config.weight ?? 'regular'] ?? 400}
				style:line-height={SPACING[config.lineSpacing ?? 'normal'] ?? 1.5}
				style:font-family={config.font && FONTS[config.font] ? FONTS[config.font] : undefined}
				style:text-align={config.align}
			></textarea>
		{/if}
	</Modal>
</div>

<style>
	/* ==highlight==: the tile's Accent, as in Text, not the browser's marker. */
	.read :global(mark) {
		background: none;
		color: var(--tile-accent, currentColor);
	}

	.closed {
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.4em;
		cursor: default;
		user-select: none;
		opacity: 0.8;
	}

	.lid-name {
		font-weight: 700;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* The name band says it already. */
	:global(.frame.has-header) .lid-name {
		display: none;
	}

	.note.window {
		min-height: 60vh;
		padding: 4px;
	}

	.box {
		height: 100%;
	}

	.note {
		display: block;
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		margin: 0;
		padding: 0;
		border: 0;
		resize: none;
		color: inherit;
		background: transparent;
		font: inherit;
		line-height: inherit;
	}

	.read {
		box-sizing: border-box;
		height: 100%;
		overflow: auto;
		white-space: pre-wrap;
		overflow-wrap: break-word; /* a word is broken only when it is wider than the tile */
		cursor: text;
	}

	.read :global(a) {
		color: inherit;
		text-decoration: underline;
		text-underline-offset: 2px;
	}

	.item {
		display: flex;
		align-items: baseline;
		gap: 0.5em;
		cursor: default;
	}

	.item input {
		flex: none;
		width: 0.9em;
		height: 0.9em;
		margin: 0;
		accent-color: var(--tile-accent-2, var(--tile-accent, var(--accent))); /* Mixed: the second accent */
		cursor: pointer;
	}

	.item.done span {
		text-decoration: line-through;
		opacity: 0.55;
	}

	.clear {
		all: unset;
		margin-top: 0.4em;
		font-size: calc(11px * var(--text-scale, 1));
		opacity: 0.7;
		cursor: pointer;
		text-decoration: underline;
	}

	.empty {
		opacity: 0.5;
	}

	.line {
		all: unset;
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		padding: 0 0.4em;
		display: flex;
		align-items: center;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-size: calc(13px * var(--text-scale, 1));
		cursor: text;
	}

	/* One cell: the words fill the tile (up to three lines), or the icon does. */
	.line.one {
		justify-content: center;
		white-space: normal;
		text-align: center;
		padding: 0 0.2em;
		font-size: calc(var(--one) * 0.15);
		font-weight: 600;
		line-height: 1.15;
	}

	.line.one span {
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}

	.line.one :global(svg.i) {
		width: calc(var(--one) * 0.55);
		height: calc(var(--one) * 0.55);
		opacity: 0.6;
	}

	.note.grown {
		flex: 1;
		font-size: calc(14px * var(--text-scale, 1));
	}

	.note:focus {
		outline: 1px dashed color-mix(in srgb, currentColor 40%, transparent);
	}
</style>
