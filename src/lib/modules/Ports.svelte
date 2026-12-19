<script lang="ts">
	// Ports, drawn directly (owner's calls, 2026-10-12; rules in ports.ts, read on gro's server at /api/ports every
	// 30 s while the tab is shown): "Is port … free?" on top; the server's container ports (through a Docker
	// connection), each with its app, and Close (stops the container, asked first) or Start; then the ports open on
	// the machine gro runs on, with the program holding each; Close ends one of the owner's own programs (asked
	// first), system programs are marked and have none. Any port can be named (the pencil): the owner's name replaces
	// what gro found or guessed, kept with the module (`names`, { "h:631": "Printing" }, JSON). "Only here": bound to this machine, not
	// reachable from the network. A port two containers want is marked.
	import Empty from '#lib/modules/Empty.svelte';
	import { poll } from '#lib/modules/poll.js';
	import { ask } from '#lib/ask.svelte.js';
	import { readJson } from '#lib/modules/convert.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { clashes, guess, portAnswer } from '#lib/modules/ports.js';

	type DockerPort = { port: number; proto: string; target: number; local: boolean; container: string; id: string; stopped: boolean; icon: string | null; guard: boolean };
	type HostPort = { port: number; local: boolean; program: string; pid: number | null };
	let { config, setValue }: ModuleProps<{ connection?: string; host?: boolean; names?: string }> = $props();

	let docker = $state<DockerPort[] | null>(null);
	let host = $state<{ name: string; ports: HostPort[] } | null>(null);
	let problem = $state('');
	let loaded = $state(false);
	let busy = $state('');
	let query = $state('');
	let broken = $state<string[]>([]);

	async function load() {
		const q = new URLSearchParams({ ...(config.connection && { c: config.connection }), ...(config.host !== false && { host: '1' }) });
		const res = await fetch(`/api/ports?${q}`).catch(() => null);
		if (res?.ok) {
			const body = await res.json();
			[docker, host, problem, loaded] = [body.docker, body.host, body.problem, true];
		} else [problem, loaded] = [(await res?.json().catch(() => null))?.message ?? 'gro could not be reached.', true];
	}
	$effect(() => {
		void config.connection, config.host;
		return poll(load, 30_000);
	});

	async function act(p: DockerPort, action: 'stop' | 'start') {
		if (action === 'stop' && !(await ask(`Close port ${p.port}?`, `This stops ${p.container}, and everything it does stops too until you start it again.`, 'Stop container'))) return;
		busy = p.id;
		const res = await fetch('/api/ports', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ c: config.connection, id: p.id, action }) }).catch(() => null);
		if (!res?.ok) problem = (await res?.json().catch(() => null))?.message ?? 'Docker did not answer.';
		busy = '';
		load();
	}

	async function end(p: HostPort) {
		const who = p.program || 'the program';
		if (!(await ask(`Close port ${p.port}?`, `This ends ${who}. Everything it does stops; start it again yourself when you want it back.`, 'End program'))) return;
		busy = `pid${p.pid}`;
		const res = await fetch('/api/ports', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'end', port: p.port, pid: p.pid }) }).catch(() => null);
		if (!res?.ok) problem = (await res?.json().catch(() => null))?.message ?? 'gro could not be reached.';
		busy = '';
		setTimeout(load, 500);
	}

	// Names of the owner's own: "h:<port>" for this machine, "d:<port>/<proto>" for the server.
	const names = $derived(readJson<Record<string, string>>(config.names, {}, (v) => !!v && typeof v === 'object' && !Array.isArray(v)));
	let editing = $state('');
	function rename(key: string, name: string) {
		const next = { ...names, [key]: name.trim() };
		if (!next[key]) delete next[key];
		setValue?.('names', JSON.stringify(next));
		editing = '';
	}
	const hostName = (p: HostPort) => names[`h:${p.port}`] || p.program || (guess(p.port) ? `probably ${guess(p.port)}` : 'unknown program');

	const used = $derived([...(docker ?? []).map((p) => ({ port: p.port, by: names[`d:${p.port}/${p.proto}`] || p.container, stopped: p.stopped })), ...(host?.ports ?? []).map((p) => ({ port: p.port, by: names[`h:${p.port}`] || p.program || 'a program' }))]);
	const twice = $derived(clashes((docker ?? []).map((p) => ({ port: p.port, by: p.container }))));
	const asked = $derived(/^\d{1,5}$/.test(query.trim()) ? Number(query.trim()) : null);
	const answer = $derived(asked && asked <= 65535 ? portAnswer(asked, used) : null);
</script>

{#snippet icon(p: DockerPort)}
	<span class="icon" aria-hidden="true">{#if p.icon && !broken.includes(p.icon)}<img src="/api/icons/apps/{p.icon}" alt="" draggable="false" onerror={() => (broken = [...broken, p.icon!])} />{:else}{p.container.charAt(0).toUpperCase()}{/if}</span>
{/snippet}

{#snippet named(key: string, found: string)}
	{#if editing === key}
		<input class="rename" aria-label="Name for this port" value={names[key] ?? ''} placeholder={found} onkeydown={(e) => { if (e.key === 'Enter') rename(key, e.currentTarget.value); if (e.key === 'Escape') editing = ''; }} onblur={(e) => rename(key, e.currentTarget.value)} {@attach (el) => el.focus()} />
	{:else}
		<button class="pen" aria-label="Rename" title="Name it yourself" onclick={() => (editing = key)}>✎</button>
	{/if}
{/snippet}

<div class="room">
	<label class="ask">
		<input inputmode="numeric" aria-label="Is this port free?" placeholder="Is port … free?" bind:value={query} />
	</label>
	{#if answer && asked}
		<p class="answer" class:free={answer.free} aria-live="polite">
			{#if answer.free}Port {asked} is free{answer.waiting.length ? `, but ${answer.waiting.join(', ')} wants it when started` : ''}.
			{:else}Port {asked} is used by {answer.running.join(', ')}.{/if}
		</p>
	{/if}

	{#if docker}
		<section>
			<h4>Server (Docker)</h4>
			<ul class="rows" aria-label="Server ports">
				{#each docker as p (p.id + p.port + p.proto)}
					<li class="row" class:off={p.stopped} title="{p.container}: {p.port} → {p.target}/{p.proto}">
						<span class="port">{p.port}{#if p.proto !== 'tcp'}<small>{p.proto}</small>{/if}</span>
						{@render icon(p)}
						{#if editing !== `d:${p.port}/${p.proto}`}<span class="name">{names[`d:${p.port}/${p.proto}`] || p.container}{#if names[`d:${p.port}/${p.proto}`]}<em>{p.container}</em>{/if}{#if p.local}<em>only here</em>{/if}{#if twice.includes(p.port)}<em class="clash">wanted twice</em>{/if}</span>{/if}
						{@render named(`d:${p.port}/${p.proto}`, p.container)}
						{#if p.stopped}
							<button class="act" disabled={busy === p.id} onclick={() => act(p, 'start')}>Start</button>
						{:else if !p.guard}
							<button class="act" disabled={busy === p.id} onclick={() => act(p, 'stop')}>Close</button>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	{#if host}
		<section>
			<h4>This machine ({host.name})</h4>
			<ul class="rows" aria-label="This machine's ports">
				{#each host.ports as p (p.port)}
					<li class="row">
						<span class="port">{p.port}</span>
						{#if editing !== `h:${p.port}`}<span class="name">{hostName(p)}{#if !names[`h:${p.port}`] && !p.pid && !p.program}<em>system</em>{/if}{#if p.local}<em>only here</em>{/if}</span>{/if}
						{@render named(`h:${p.port}`, p.program || guess(p.port) || 'what is it?')}
						{#if p.pid}<button class="act" disabled={busy === `pid${p.pid}`} onclick={() => end(p)}>Close</button>{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	{#if problem}<p class="note">{problem}</p>{/if}
	{#if loaded && !docker && !host && !problem}<Empty icon="plug" text="Pick a Docker connection or switch on This machine in Edit." />{/if}
</div>

<style>
	.room {
		height: 100%;
		overflow-y: auto;
		scrollbar-width: thin;
		display: flex;
		flex-direction: column;
		gap: 0.7em;
		font-size: calc(13px * var(--text-scale, 1));
	}

	.ask input {
		box-sizing: border-box;
		width: 100%;
		padding: 0.4em 0.8em;
		border: 0;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 10%, transparent);
		color: inherit;
		font: inherit;
	}

	.ask input::placeholder {
		color: var(--muted);
	}

	.ask input:focus {
		outline: 2px solid var(--tile-accent, currentColor);
	}

	.answer {
		margin: 0;
		font-weight: 700;
		color: var(--status-down);
	}

	.answer.free {
		color: var(--status-up);
	}

	section {
		display: flex;
		flex-direction: column;
		gap: 0.35em;
	}

	h4 {
		margin: 0;
		font-size: 0.8em;
		font-weight: 400;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--muted);
	}

	.rows {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.3em;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 0.6em;
		min-height: 2em;
		padding: 0.25em 0.6em;
		border-radius: var(--radius-sm, 6px);
		background: color-mix(in srgb, currentColor 7%, transparent);
	}

	.row.off {
		opacity: 0.6;
	}

	.port {
		flex: none;
		min-width: 3.2em;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}

	.port small {
		margin-left: 0.2em;
		font-weight: 400;
		font-size: 0.75em;
		color: var(--muted);
	}

	.icon {
		flex: none;
		width: 1.4em;
		height: 1.4em;
		display: grid;
		place-items: center;
		overflow: hidden;
		border-radius: 0.35em;
		background: color-mix(in srgb, currentColor 10%, transparent);
		font-weight: 800;
		font-size: 0.85em;
	}

	.icon:has(img) {
		background: none;
	}

	.icon img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}

	.name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	em {
		margin-left: 0.5em;
		font-style: normal;
		font-size: 0.8em;
		color: var(--muted);
	}

	em.clash {
		color: var(--status-down);
	}

	.pen {
		all: unset;
		flex: none;
		padding: 0 0.3em;
		color: var(--muted);
		cursor: pointer;
		opacity: 0;
	}

	.row:hover .pen,
	.pen:focus-visible {
		opacity: 1;
	}

	.rename {
		flex: 1;
		min-width: 0;
		padding: 0.15em 0.5em;
		border: 0;
		border-radius: 6px;
		background: color-mix(in srgb, currentColor 12%, transparent);
		color: inherit;
		font: inherit;
	}

	.rename:focus {
		outline: 2px solid var(--tile-accent, currentColor);
	}

	.act {
		all: unset;
		flex: none;
		padding: 0.15em 0.7em;
		border-radius: 999px;
		font-size: 0.85em;
		background: color-mix(in srgb, currentColor 12%, transparent);
		cursor: pointer;
	}

	.act:hover,
	.act:focus-visible {
		background: color-mix(in srgb, currentColor 20%, transparent);
	}

	.act:disabled {
		opacity: 0.5;
		cursor: default;
	}

	.note {
		margin: 0;
		font-size: 0.9em;
		color: var(--muted);
	}
</style>
