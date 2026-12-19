<script lang="ts">
	// Send to… (owner, 2026-10-30; rules in sendto.ts), in every creative tool's title row: the other tools on this
	// dashboard (folders included) that can take what this one made, and board. A pick adds it there, kept with the
	// dashboard (a picture first goes to gro's picture store); you stay where you are, a note says where it went.
	// `more`: a second thing to send, listed under its own heading (Inspiration: the picture, and its colours). `round`:
	// an icon alone, for a tile's corner. The list floats above everything (the top layer), so a tile cannot cut it off.
	// Open in… (owner, 2026-11-02): once sent, "Open …" beside the note closes the window you are in and opens the
	// tool that took it (its tile clicked, its folders opened first). In the list, an arrow beside each place sends and
	// opens it at once (owner, 2026-11-02). `to` (owner, 2026-11-16: Inspiration's Add to palette): one kind of tool
	// only, its own icon and words; with just one such tool here a click sends at once, with several the list opens.
	// `tile` (owner, 2026-11-25: motion): "a new tile", last in the list: the picture it makes (an animated SVG) kept
	// in the picture store and shown by a new Icon / Logo / Pic at the first free spot; `ratio` is its width / height.
	import Icon, { type IconName } from '#lib/Icon.svelte';
	import { getApp } from '#lib/app.js';
	import { keepPicture } from '#lib/pictures.js';
	import { receive, takes, TARGETS, type Parcel, type Picture } from '#lib/modules/sendto.js';

	type Source = { label: string; parcel: () => Parcel | null; png?: () => Promise<Blob | null> };
	let { from, parcel, png, label = '', more, round = false, to, icon = 'send', title = 'Send to…', tile }: { from: string; parcel: () => Parcel | null; png?: () => Promise<Blob | null>; label?: string; more?: Source; round?: boolean; to?: string; icon?: IconName; title?: string; tile?: { make: () => Promise<Blob | null>; ratio: number } } = $props();
	const sources = (): Source[] => [{ label, parcel, png }, ...(more ? [more] : [])];
	const app = getApp();
	let open = $state(false);
	let note = $state('');
	let opens = $state<Target | null>(null);
	const say = (words: string, then: Target | null = null) => ((note = words), (opens = then), setTimeout(() => note === words && ((note = ''), (opens = null)), then ? 8000 : 3000));

	type Target = { id: string; template: string; label: string; which: number; path: string[] };
	/** Every tool here that takes a source's parcel, in TARGETS' order; several of a kind told apart by name or number. */
	function targets(which: number): Target[] {
		const { parcel, png } = sources()[which]!;
		const p = parcel();
		if (!p) return [];
		const found = tools();
		const asTile: Target[] = tile && !to && which === 0 ? [{ id: '', template: 'tile', label: 'a new tile', which, path: [] }] : [];
		return [...TARGETS.filter(([template]) => !to || template === to).flatMap(([template, name]) => {
			const how = template.split('-')[0] === from ? null : takes(template, p.kind);
			if (!how || (how === 'picture' && !png)) return [];
			if (template === 'board') return [{ id: '', template, label: name, which, path: [] }];
			// Only where it would change something (letter and weave are recoloured once made; a frame needs a stop-motion layer).
			const kind = template.split('-')[0]; // motion-frame is motion, sketch-print and sketch-poster are draw
			const here = found.filter((f) => f.template === kind && Object.keys(receive(template, f.values, p, { src: '-', w: 1, h: 1 })).length);
			return here.map((f, i) => ({ id: f.id, template, label: f.name || (here.length > 1 ? `${name} ${i + 1}` : name), which, path: f.path }));
		}), ...asTile];
	}
	/** Every Simple module on this dashboard, folders included, with the folders it is in (outermost first). */
	function tools() {
		const found: { id: string; template: string; name: string; values: Record<string, unknown>; path: string[] }[] = [];
		const walk = (mods: unknown[], path: string[]) =>
			mods.forEach((raw) => {
				const m = raw as { id: string; config?: { name?: string; modules?: unknown[]; simple?: { template?: string } } };
				if (Array.isArray(m.config?.modules)) walk(m.config.modules, [...path, m.id]);
				if (m.config?.simple?.template) found.push({ id: m.id, template: m.config.simple.template, name: m.config.name ?? '', values: (m.config.simple as { values?: Record<string, unknown> }).values ?? {}, path });
			});
		walk(app?.current()?.modules ?? [], []);
		return found;
	}

	/** Open in…: the window this is in closes (as Esc does), then the target's tile is clicked, its folders opened first. */
	async function openIt(t: Target) {
		const board = t.template === 'board' ? tools().find((f) => f.template === 'board') : null;
		const id = board ? board.id : t.id, path = board ? board.path : t.path;
		opens = null;
		note = '';
		button?.closest('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true }));
		await new Promise((r) => setTimeout(r, 350));
		if (path.length) {
			app?.reveal(path, id);
			await new Promise((r) => setTimeout(r, 400 + path.length * 320));
		}
		const tiles = [...document.querySelectorAll<HTMLElement>(`[data-module="${CSS.escape(id)}"]`)];
		const tile = tiles.find((el) => el.closest('dialog')?.open) ?? tiles.find((el) => !el.closest('dialog'));
		tile?.querySelector<HTMLElement>('button.open')?.click();
	}
	const canOpen = (t: Target) => t.template !== 'tile' && (t.template !== 'board' || tools().some((f) => f.template === 'board'));
	let groups = $state<{ label: string; list: Target[] }[]>([]);
	let button = $state<HTMLButtonElement>();
	let menu = $state<HTMLElement>();
	let place = $state({ top: 0, right: 0 });
	function toggle() {
		if (open) return menu?.hidePopover();
		groups = sources().flatMap((src, i) => (src.parcel() ? [{ label: src.label, list: targets(i) }] : [])); // nothing to send yet: left out
		if (to && groups.length === 1 && groups[0]!.list.length === 1) return void send(groups[0]!.list[0]!); // the only one: at once
		const r = button!.getBoundingClientRect();
		place = { top: r.bottom + 6, right: Math.max(8, innerWidth - r.right) };
		menu?.showPopover();
	}

	/** The parcel as a picture in gro's picture store, and its size. */
	async function asPicture(png?: () => Promise<Blob | null>): Promise<Picture | null> {
		const blob = await png?.();
		if (!blob) return null;
		const b = await createImageBitmap(blob);
		const src = await keepPicture(blob);
		return { src, w: b.width, h: b.height };
	}
	let busy = $state(false);
	async function send(t: Target, andOpen = false) {
		const src = sources()[t.which]!;
		const p = src.parcel();
		if (!p || busy) return;
		menu?.hidePopover();
		busy = true;
		say('Sending…');
		try {
			if (t.template === 'tile') {
				const blob = await tile!.make();
				if (!blob) return say('It could not be made into a picture.');
				const src = await keepPicture(blob);
				const w = 6, h = Math.max(2, Math.min(12, Math.round(w / tile!.ratio)));
				app?.addTile('picture', { face: 'pic', iconSource: 'file', iconPicture: src }, w, h);
				return say('Added as a new tile on the dashboard.');
			}
			const pic = takes(t.template, p.kind) === 'picture' ? await asPicture(src.png) : undefined;
			if (pic === null) return say('It could not be made into a picture.');
			if (t.template === 'board') {
				// Onto board's Landing board, kept by gro's server.
				const w = 320;
				const piece = { id: crypto.randomUUID(), kind: 'image', w, h: Math.round((w * pic!.h) / pic!.w), src: pic!.src, title: p.name };
				const r = await fetch('/api/boards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pieces: [piece], dash: app?.dashboard() }) }).catch(() => null);
				if (r?.ok && andOpen && canOpen(t)) return void openIt(t);
			return r?.ok ? say('Sent to board (Landing).', canOpen(t) ? t : null) : say('board could not take it.');
			}
			const now = (() => {
				let v: Record<string, unknown> | undefined;
				const walk = (mods: unknown[]) =>
					mods.forEach((raw) => {
						const m = raw as { id: string; config?: { modules?: unknown[]; simple?: { values?: Record<string, unknown> } } };
						if (m.id === t.id) v = m.config?.simple?.values ?? {};
						if (Array.isArray(m.config?.modules)) walk(m.config.modules);
					});
				walk(app?.current()?.modules ?? []);
				return v ?? {};
			})();
			const patch = receive(t.template, now, p, pic);
			if (!Object.keys(patch).length) return say(`${t.label} could not take it.`);
			app?.setValues(t.id, patch);
			if (andOpen) return void openIt(t);
			say(`Sent to ${t.label}.`, t);
		} catch (e) {
			say(`That did not work: ${(e as Error).message}`);
		} finally {
			busy = false;
		}
	}
</script>

{#if app}
	<div class="send">
		{#if round}
			<button bind:this={button} class="round" aria-label={title.replace('…', '')} {title} aria-expanded={open} aria-haspopup="menu" disabled={busy} onclick={toggle}><Icon name={icon} /></button>
		{:else}
			<button bind:this={button} class="btn opens" aria-expanded={open} aria-haspopup="menu" disabled={busy} onclick={toggle}>Send to<Icon name="down" /></button>
		{/if}
		<!-- The note under the button, never in the title row (it covered draw's modes). -->
		{#if note}<span class="toast" aria-live="polite">{note}{#if opens}{@const t = opens}<button class="btn" onclick={() => openIt(t)}>Open {t.label.replace(/, as a frame$/, '')}</button>{/if}</span>{/if}
		<!-- Light dismiss: a click outside or Esc closes it (the browser's popover). -->
		<div bind:this={menu} popover="auto" class="panel menu" role="menu" aria-label="Send to" style:top="{place.top}px" style:right="{place.right}px" ontoggle={(e) => (open = (e as ToggleEvent).newState === 'open')}>
			{#each groups as g, gi (gi)}
				{#if groups.length > 1}<span class="group">{g.label}</span>{/if}
				{#each g.list as t (t.template + t.id)}
					<div class="row">
						<button role="menuitem" onclick={() => send(t)}>{t.label}</button>
						{#if canOpen(t)}<button role="menuitem" class="go" aria-label="{t.label}, and open it" title="Send and open {t.label.replace(/, as a frame$/, '')}" onclick={() => send(t, true)}><Icon name="external" /></button>{/if}
					</div>
				{/each}
				{#if !g.list.length && to}<p class="none">No {TARGETS.find(([t]) => t === to)?.[1] ?? to} on this dashboard to take {g.label.toLowerCase() || 'it'}. Add one to send to it.</p>{:else if !g.list.length}<p class="none">No tool on this dashboard takes {groups.length > 1 ? g.label.toLowerCase() : 'this'}. Add motion, story, draw, print or palette to send to it.</p>{/if}
			{/each}
		</div>
	</div>
{/if}

<style>
	.send {
		position: relative;
	}

	.opens[aria-expanded='true'] :global(svg.i) {
		transform: rotate(180deg);
	}

	.menu {
		position: fixed;
		inset: auto;
		margin: 0;
		min-width: 180px;
		max-height: 70vh;
		overflow-y: auto;
		padding: 6px;
	}

	.menu:popover-open {
		display: flex;
		flex-direction: column;
	}

	.menu .group {
		margin: 8px 12px 2px;
	}

	/* `round` takes its look from where it sits (Inspiration's corner). The note floats under the button. */
	.toast {
		position: absolute;
		top: calc(100% + 6px);
		right: 0;
		padding: 4px 8px;
		border-radius: var(--radius-sm);
		background: var(--panel);
		box-shadow: var(--float);
		z-index: 5;
		font-size: calc(11px * var(--text-scale, 1));
		white-space: nowrap;
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.menu button {
		all: unset;
		padding: 8px 12px;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}

	.menu .row {
		display: flex;
	}

	.menu .row button:first-child {
		flex: 1;
	}

	.menu .go {
		display: grid;
		place-items: center;
		color: var(--page-muted);
	}

	.menu button:hover,
	.menu button:focus-visible {
		background: var(--well);
	}

	.none {
		max-width: 240px;
		margin: 6px 10px;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}
</style>
