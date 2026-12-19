<script lang="ts">
	// A module whose code was edited in Advanced. It runs on the page, not in a frame (owner's call: frames
	// drag badly in Brave), so its code can reach everything gro can; the maker warns about that. What keeps
	// mistakes inside the module:
	// - a style wall (shadow DOM): its CSS cannot leak out, the page's cannot leak in;
	// - its code runs in its own function, so its names cannot clash with gro's or other modules';
	//   `document.querySelector` and friends look inside the module only;
	// - errors (when it starts, and in its timers) are shown in the module instead of breaking the page;
	// - timers and window listeners stop when the module goes away (closed folder, removed, code changed).
	// An endless loop still freezes the page: open the dashboard with `?safe` to switch Advanced modules off.
	// Size: CSS variables --w, --h, `gro.size` and a `gro:size` event. Values: `gro.values`, `gro.set(key, value)`
	// and a `gro:values` event. Outside data: `gro.fetch(url)`, which goes through gro's server.
	import { untrack } from 'svelte';
	import type { Code } from '#lib/modules/simple.js';
	import { safeUrl } from '#lib/modules/simple.js';
	import { scriptOf } from '#lib/modules/script.js';

	type Size = { w: number; h: number; width: number; height: number };
	let {
		code,
		size,
		values,
		setValue
	}: { code: Code; size: Size; values: Record<string, unknown>; setValue?: (key: string, value: string | number | boolean) => void } = $props();

	const safe = new URLSearchParams(location.search).has('safe');
	let host = $state<HTMLDivElement>();
	let error = $state('');
	let events: EventTarget | undefined;
	let gro: { size: Size; values: Record<string, unknown>; set: (k: string, v: unknown) => void; fetch: (url: string, ttl?: number) => Promise<unknown> } | undefined;

	const report = (e: unknown) => (error = e instanceof Error ? e.message : String(e));
	const guard = (f: unknown) => (typeof f === 'function' ? (...a: unknown[]) => { try { f(...a); } catch (e) { report(e); } } : f);

	// Only a change in the code itself restarts the module; size and values are sent as events.
	const codeText = $derived(JSON.stringify(code));
	$effect(() => {
		const c: Code = JSON.parse(codeText);
		if (!host || safe) return;
		const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
		root.innerHTML =
			`<style>:host { display: block; height: 100%; overflow: hidden; }</style>` +
			`<style>${c.css}</style>` +
			`<style>:host { background: transparent !important; }</style>` +
			c.html;
		error = '';
		const timers: ReturnType<typeof setTimeout>[] = [];
		const listeners: [string, EventListenerOrEventListenerObject][] = [];
		const target = new EventTarget();
		events = target;
		const g = (gro = {
			size: untrack(() => ({ ...size })),
			values: untrack(() => ({ ...values })),
			set(k: string, v: unknown) {
				g.values[k] = v;
				if (['string', 'number', 'boolean'].includes(typeof v) && String(v).length <= 100_000) setValue?.(String(k), v as string);
			},
			// Outside data: gro fetches the address for the module (https only, no local addresses, cached).
			async fetch(url: string, ttl = 15 * 60 * 1000) {
				const res = await window.fetch(`/api/data?url=${encodeURIComponent(String(url))}&ttl=${Number(ttl) || 0}`);
				const text = await res.text();
				let body: unknown = text;
				try {
					body = JSON.parse(text);
				} catch {
					// not JSON: the module gets the text as it came
				}
				if (!res.ok) throw new Error((body as { error?: string })?.error ?? 'Could not fetch that.');
				return body;
			}
		});
		// `document` for the module: finding elements looks inside the module; everything else is the page's.
		const inside: Record<string, unknown> = {
			querySelector: (s: string) => root.querySelector(s),
			querySelectorAll: (s: string) => root.querySelectorAll(s),
			getElementById: (id: string) => root.getElementById(id),
			get activeElement() { return root.activeElement; }
		};
		const doc = new Proxy(document, {
			get: (d, k) => (k in inside ? inside[k as string] : typeof Reflect.get(d, k) === 'function' ? Reflect.get(d, k).bind(d) : Reflect.get(d, k))
		});
		const on = (type: string, f: EventListenerOrEventListenerObject, o?: AddEventListenerOptions) => {
			if (type.startsWith('gro:')) return target.addEventListener(type, f, o);
			listeners.push([type, f]);
			addEventListener(type, f, o);
		};
		const off = (type: string, f: EventListenerOrEventListenerObject) => (type.startsWith('gro:') ? target : window).removeEventListener(type, f);
		const later = (f: unknown, ms?: number) => (timers.push(setTimeout(guard(f) as () => void, ms)), timers.at(-1));
		const every = (f: unknown, ms?: number) => (timers.push(setInterval(guard(f) as () => void, ms)), timers.at(-1));
		// TypeScript is translated first (script.ts); a module changed or gone meanwhile does not start.
		let stopped = false;
		scriptOf(c)
			.then((js) => {
				if (stopped) return;
				try {
					new Function('gro', 'document', 'root', 'addEventListener', 'removeEventListener', 'setTimeout', 'setInterval', js)(g, doc, root, on, off, later, every);
				} catch (e) {
					report(e);
				}
			})
			.catch(report);
		return () => {
			stopped = true;
			timers.forEach((t) => clearTimeout(t));
			listeners.forEach(([type, f]) => removeEventListener(type, f));
			if (events === target) events = gro = undefined;
		};
	});

	// Size: only when it really changes (while dragging, the module is redrawn every frame).
	let sentSize = '';
	$effect(() => {
		const s = { w: size.w, h: size.h, width: size.width, height: size.height };
		const key = JSON.stringify(s);
		if (key === sentSize || !gro) return;
		sentSize = key;
		gro.size = s;
		events?.dispatchEvent(new CustomEvent('gro:size', { detail: s }));
	});
	$effect(() => {
		const v = $state.snapshot(values);
		if (!gro) return;
		gro.values = { ...v };
		events?.dispatchEvent(new CustomEvent('gro:values', { detail: v }));
	});

	// Links open in a new tab, web addresses only.
	function click(e: MouseEvent) {
		const a = (e.composedPath()[0] as Element).closest?.('a[href]') as HTMLAnchorElement | null;
		if (!a) return;
		e.preventDefault();
		const url = safeUrl(a.href);
		if (url) window.open(url, '_blank', 'noopener');
	}
</script>

<div class="advanced">
	{#if safe}
		<p class="note">Advanced module (off in safe mode)</p>
	{:else}
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div class="host" bind:this={host} onclick={click} style:--w="{size.width}px" style:--h="{size.height}px"></div>
	{/if}
	{#if error}<p class="note error" title={error}>⚠ {error}</p>{/if}
</div>

<style>
	.advanced {
		position: relative;
		height: 100%;
	}

	.host {
		height: 100%;
	}

	.note {
		position: absolute;
		inset: auto 0 0 0;
		margin: 0;
		padding: 0.2em 0.4em;
		font-size: calc(0.75rem * var(--text-scale, 1));
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		opacity: 0.8;
	}

	.error {
		color: var(--danger-text);
	}
</style>
