<script lang="ts">
	// Ask (owner, 2026-10-18): quick questions to an AI. A field on top; the answer streams in under it, follow-up
	// questions carry on the same talk until New. Nothing is kept: the talk is gone on reload. Where answers come from
	// and the model are set in Edit (an AI connection: Ollama, Gemini, Claude or ChatGPT); gro's server asks
	// (/api/ask). At 1 × 1: a mark that grows the whole module out (`grows` in simple.ts's KINDS).
	import Icon from '#lib/Icon.svelte';
	import Empty from '#lib/modules/Empty.svelte';
	import { copyText } from '#lib/copy.js';
	import { answerHtml, type Message } from '#lib/modules/ask.js';
	import type { ModuleProps } from '#lib/modules/contract.js';

	type AskConfig = { connection?: string; model?: string; short?: boolean; textSize?: number };
	let { config, size }: ModuleProps<AskConfig> = $props();
	const tiny = $derived(size.w <= 2 && size.h <= 2);

	let q = $state('');
	let talk = $state<Message[]>([]);
	let busy = $state(false);
	let problem = $state('');
	let copied = $state(-1);
	let stop: AbortController | null = null;
	let field = $state<HTMLInputElement>();
	let log = $state<HTMLElement>();

	async function send() {
		const question = q.trim();
		if (!question || busy) return;
		if (!config.connection) return void (problem = 'Pick where answers come from in Edit (add one in Settings → Connections first).');
		const asked: Message[] = [...talk, { role: 'user', content: question }];
		[problem, q, talk, busy] = ['', '', [...asked, { role: 'assistant', content: '' }], true];
		const mine = (stop = new AbortController());
		try {
			const res = await fetch('/api/ask', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ connection: config.connection, model: config.model ?? '', short: config.short !== false, messages: asked }),
				signal: mine.signal
			});
			if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.message || 'No answer came.');
			const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
			for (;;) {
				const { value, done } = await reader.read();
				if (done) break;
				talk[talk.length - 1]!.content += value;
				if (log && log.scrollHeight - log.scrollTop - log.clientHeight < 60) requestAnimationFrame(() => log && (log.scrollTop = log.scrollHeight));
			}
		} catch (e) {
			if (!mine.signal.aborted) {
				problem = e instanceof Error ? e.message : 'No answer came.';
				q = question; // to try again
			}
			if (!talk.at(-1)?.content) talk = talk.slice(0, mine.signal.aborted ? -1 : -2);
		} finally {
			if (stop === mine) [stop, busy] = [null, false];
		}
	}
	function fresh() {
		stop?.abort();
		[talk, problem, busy] = [[], '', false];
		field?.focus();
	}
	async function copy(i: number) {
		if (await copyText(talk[i]!.content)) (copied = i), setTimeout(() => (copied = -1), 1500);
	}
	$effect(() => () => stop?.abort()); // taken away (closed, deleted) while answering
	// Grown out of its 1 × 1 mark: straight into the field.
	$effect(() => {
		if (field?.closest('.grow')) requestAnimationFrame(() => field?.focus()); // once it is shown
	});
</script>

{#if tiny}
	<div class="mark"><Icon name="sparkle" /><span>Ask</span></div>
{:else}
	<div class="ask" style:--ask-text="calc({config.textSize ?? 13}px * var(--text-scale, 1))">
		<form class="field" onsubmit={(e) => (e.preventDefault(), send())}>
			<Icon name="sparkle" />
			<input type="text" aria-label="Ask" placeholder={talk.length ? 'Ask more…' : 'Ask anything…'} bind:value={q} bind:this={field} autocomplete="off" />
			{#if busy}
				<button type="button" aria-label="Stop" title="Stop" onclick={() => stop?.abort()}><Icon name="stop" /></button>
			{:else if talk.length}
				<button type="button" aria-label="New" title="New question" onclick={fresh}><Icon name="plus" /></button>
			{/if}
		</form>
		{#if problem}<p class="problem" role="alert">{problem}</p>{/if}
		<div class="talk" bind:this={log} role="log" aria-label="Answers">
			{#each talk as m, i (i)}
				{#if m.role === 'user'}
					<p class="q">{m.content}</p>
				{:else}
					<div class="a">
						<!-- answerHtml escapes everything the AI writes first (ask.ts) -->
						{@html answerHtml(m.content)}
						{#if busy && i === talk.length - 1}
							{#if !m.content}<span class="thinking" aria-label="Thinking">…</span>{/if}
						{:else if m.content}
							<button class="copy" onclick={() => copy(i)}>{copied === i ? 'Copied' : 'Copy'}</button>
						{/if}
					</div>
				{/if}
			{:else}
				<!-- Nothing asked yet: the shared empty look, the field kept at the top (UI review #3). -->
				<Empty icon="sparkle" text="Answers show here." />
			{/each}
		</div>
	</div>
{/if}

<style>
	.mark {
		height: 100%;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 4px;
		container-type: size;
	}

	/* One cell fills the tile (UI review #2, 2026-11-23). */
	.mark :global(svg.i) {
		width: 58cqmin;
		height: 58cqmin;
		color: var(--tile-accent, currentColor);
	}

	.mark span {
		font-size: 20cqmin;
		font-weight: 600;
	}

	/* Too small for its word at 10 px (UI review #8): the mark alone. */
	@container (max-height: 49px) {
		.mark span {
			display: none;
		}
	}

	.ask {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-height: 0;
		font-size: var(--ask-text);
	}

	.field {
		flex: none;
		display: flex;
		align-items: center;
		gap: 8px;
		height: 38px;
		padding: 0 6px 0 12px;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.field :global(svg.i) {
		flex: none;
		color: var(--tile-accent, currentColor);
	}

	.field input {
		flex: 1;
		min-width: 0;
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		outline: none;
	}

	.field button,
	.copy {
		all: unset;
		box-sizing: border-box;
		cursor: pointer;
	}

	.field button {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: color-mix(in srgb, currentColor 12%, transparent);
	}

	.field button :global(svg.i) {
		width: 14px;
		height: 14px;
		color: inherit;
	}

	.problem {
		margin: 0;
		font-size: 0.9em;
		color: var(--tile-accent, currentColor);
	}

	.talk {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 10px;
		line-height: 1.5;
		overflow-wrap: anywhere;
	}

	.q {
		margin: 0;
		align-self: flex-end;
		max-width: 85%;
		padding: 6px 12px;
		border-radius: 14px;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.a :global(p),
	.a :global(ul),
	.a :global(ol),
	.a :global(pre) {
		margin: 0 0 0.6em;
	}

	/* Room for the numbers ("10.") inside the scrolling talk, which cuts off anything left of it. */
	.a :global(ul),
	.a :global(ol) {
		padding-left: 2.4em;
	}

	.a :global(code) {
		font-family: var(--mono, monospace);
		font-size: 0.92em;
	}

	.a :global(pre) {
		padding: 8px 10px;
		border-radius: 8px;
		overflow-x: auto;
		background: color-mix(in srgb, currentColor 8%, transparent);
	}

	.a :global(a) {
		color: var(--tile-accent, currentColor);
	}

	.thinking {
		animation: breathe 1s ease-in-out infinite alternate;
	}

	.copy {
		font-size: 0.85em;
		opacity: 0.7;
	}

	.copy:hover,
	.copy:focus-visible {
		opacity: 1;
		text-decoration: underline;
	}

	@keyframes breathe {
		from {
			opacity: 0.3;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.thinking {
			animation: none;
		}
	}
</style>
