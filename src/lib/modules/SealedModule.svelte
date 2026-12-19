<script lang="ts">
	// A module from someone else's file (owner, 2026-10-27: imported modules run sealed off): its code runs in a frame
	// of its own (a sandbox without gro's address, so it cannot read gro's page, its keys or your dashboards), and
	// reaches gro only through the helpers sent across as messages: `gro.values` and `gro.set(key, value)` (its own
	// settings), `gro.fetch(url)` (through gro's server, by the same rules as every module), `gro.size` with a
	// `gro:size` event, and `gro.open(url)` for a link (web addresses only). TypeScript is translated first (script.ts).
	// While a module is dragged the frame lets the pointer through (Grid.svelte), so dragging over it is smooth.
	import type { Code } from '#lib/modules/simple.js';
	import { safeUrl } from '#lib/modules/simple.js';
	import { scriptOf } from '#lib/modules/script.js';
	import type { TileLook } from '#lib/theme.js';

	type Size = { w: number; h: number; width: number; height: number };
	let { code, size, values, setValue, tile }: { code: Code; size: Size; values: Record<string, unknown>; setValue?: (key: string, value: string | number | boolean) => void; tile?: TileLook } = $props();

	let frame = $state<HTMLIFrameElement>();
	let doc = $state('');
	let error = $state('');

	// What runs in the frame: the module's own page, gro's helpers first.
	const escape = (s: string) => s.replace(/<\/(script|style)/gi, '<\\/$1');
	// Its own names kept to itself (a module's script may use any name, its \`n\` too).
	const RUNTIME = `(() => {
const pending = new Map(); let n = 0;
const send = (m) => parent.postMessage({ gro: m }, '*');
const gro = window.gro = {
	size: INIT.size, values: INIT.values,
	set(k, v) { gro.values[k] = v; send({ type: 'set', k: String(k), v }); },
	fetch(url, ttl) { return new Promise((ok, no) => { const id = ++n; pending.set(id, { ok, no }); send({ type: 'fetch', id, url: String(url), ttl }); }); },
	open(url) { send({ type: 'open', url: String(url) }); }
};
addEventListener('message', (e) => {
	const m = e.data && e.data.gro; if (!m) return;
	if (m.type === 'fetched') { const p = pending.get(m.id); pending.delete(m.id); if (p) m.error ? p.no(new Error(m.error)) : p.ok(m.body); }
	if (m.type === 'size') { gro.size = m.size; dispatchEvent(new CustomEvent('gro:size', { detail: m.size })); }
	if (m.type === 'values') { gro.values = m.values; dispatchEvent(new CustomEvent('gro:values', { detail: m.values })); }
});
addEventListener('error', (e) => send({ type: 'error', message: String(e.message || e.error) }));
addEventListener('unhandledrejection', (e) => send({ type: 'error', message: String(e.reason && e.reason.message || e.reason) }));
document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href]'); if (a) { e.preventDefault(); gro.open(a.href); } });
})();
`;
	const codeText = $derived(JSON.stringify(code));
	$effect(() => {
		const c: Code = JSON.parse(codeText);
		let stopped = false;
		error = '';
		const font = frame ? getComputedStyle(frame).fontFamily : 'sans-serif';
		scriptOf(c)
			.then((js) => {
				if (stopped) return;
				const init = JSON.stringify({ size: $state.snapshot(size), values: $state.snapshot(values) }).replace(/</g, '\\u003c');
				doc =
					`<!doctype html><meta charset="utf-8">` +
					// First in the document, so gro.fetch is its only way out: no picture requests carrying settings away, no probing
					// the home network (security review #11, 2026-11-23). A later policy in the module's HTML can only narrow it.
					`<meta http-equiv="content-security-policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:">` +
					`<style>html,body{margin:0;height:100%;overflow:hidden;background:transparent;color:${tile?.text ?? 'inherit'};font-family:${font.replace(/[<>]/g, '')};font-size:13px}</style>` +
					`<style>${escape(c.css)}</style>${c.html}` +
					`<script>window.INIT = ${init};${escape(RUNTIME)}<\/script><script>${escape(js)}<\/script>`;
			})
			.catch((e) => (error = e instanceof Error ? e.message : String(e)));
		return () => (stopped = true);
	});

	// Messages from the frame: only from this frame, only these few things.
	async function message(e: MessageEvent) {
		if (!frame || e.source !== frame.contentWindow) return;
		const m = (e.data as { gro?: Record<string, unknown> })?.gro;
		if (!m) return;
		if (m.type === 'set' && typeof m.k === 'string' && ['string', 'number', 'boolean'].includes(typeof m.v) && String(m.v).length <= 100_000) setValue?.(m.k, m.v as string);
		if (m.type === 'open') {
			const url = safeUrl(String(m.url));
			// Never gro's own address: a page of gro opened from the frame would run outside the seal (security review, 2026-11-22).
			if (url && new URL(url, location.href).origin !== location.origin) window.open(url, '_blank', 'noopener');
		}
		if (m.type === 'error') error = String(m.message).slice(0, 300);
		if (m.type === 'fetch') {
			const reply = (r: Record<string, unknown>) => frame?.contentWindow?.postMessage({ gro: { type: 'fetched', id: m.id, ...r } }, '*');
			const res = await fetch(`/api/data?url=${encodeURIComponent(String(m.url))}&ttl=${Number(m.ttl) || 0}`).catch(() => null);
			const text = (await res?.text()) ?? '';
			let body: unknown = text;
			try {
				body = JSON.parse(text);
			} catch {
				// not JSON: the module gets the text as it came
			}
			reply(res?.ok ? { body } : { error: (body as { error?: string })?.error ?? 'Could not fetch that.' });
		}
	}

	// Size and values follow, as events in the frame.
	let sentSize = '';
	$effect(() => {
		const s = { w: size.w, h: size.h, width: size.width, height: size.height };
		const key = JSON.stringify(s);
		if (key === sentSize) return;
		sentSize = key;
		frame?.contentWindow?.postMessage({ gro: { type: 'size', size: s } }, '*');
	});
	$effect(() => {
		const v = $state.snapshot(values);
		frame?.contentWindow?.postMessage({ gro: { type: 'values', values: v } }, '*');
	});
</script>

<svelte:window onmessage={message} />

<div class="sealed">
	{#if doc}<iframe bind:this={frame} title="A module from a file, sealed off" sandbox="allow-scripts" srcdoc={doc}></iframe>{:else}<iframe bind:this={frame} title="A module from a file, sealed off" sandbox="allow-scripts" srcdoc=""></iframe>{/if}
	{#if error}<p class="note error" title={error}>⚠ {error}</p>{/if}
</div>

<style>
	.sealed {
		position: relative;
		height: 100%;
	}

	iframe {
		display: block;
		width: 100%;
		height: 100%;
		border: 0;
		background: transparent;
		color-scheme: normal;
	}

	.note.error {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		margin: 0;
		padding: 4px 6px;
		font-size: 11px;
		color: var(--muted);
		background: color-mix(in srgb, var(--base) 80%, transparent);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
