<script lang="ts">
	// Passwords (owner, 2026-11-02; rules in passwords.ts): a passphrase of random words or a password of characters,
	// as set in Edit, made in the browser and never sent or kept (a new one each time gro opens). A tap on it copies it;
	// New makes another. How strong it is shows under it.
	import Icon from '#lib/Icon.svelte';
	import { copyText } from '#lib/copy.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { cryptoRand, password, passwordBits, passphrase, phraseBits, strength } from '#lib/modules/passwords.js';

	type Config = { mode?: string; words?: number; sep?: string; capitals?: boolean; length?: number; symbols?: boolean };
	let { config }: ModuleProps<Config> = $props();
	const phrase = $derived(config.mode !== 'password');
	const words = $derived(Math.max(3, Math.min(10, Number(config.words) || 5)));
	const length = $derived(Math.max(8, Math.min(64, Number(config.length) || 20)));
	const sep = $derived(config.sep === 'space' ? ' ' : (config.sep ?? '-'));
	const make = () => (phrase ? passphrase(words, sep, config.capitals !== false, cryptoRand) : password(length, config.symbols !== false, cryptoRand));
	let value = $state('');
	// A new one whenever the settings change (and at the start).
	$effect(() => void (value = make()));
	const bits = $derived(phrase ? phraseBits(words) : passwordBits(length, config.symbols !== false));

	let copied = $state(false);
	async function copy() {
		if (!(await copyText(value))) return;
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<div class="passwords">
	<button class="value" style:--chars={Math.max(10, value.length)} title="Copy" aria-label="Copy the {phrase ? 'passphrase' : 'password'}" onclick={copy}>{value}</button>
	<div class="bar">
		<span class="quiet" aria-live="polite">{copied ? 'Copied' : `${strength(bits)} · ${bits} bits`}</span>
		<button class="btn small ghost" aria-label="New {phrase ? 'passphrase' : 'password'}" title="New" onclick={() => (value = make())}><Icon name="reload" /></button>
		<button class="btn small ghost" aria-label="Copy" title="Copy" onclick={copy}><Icon name={copied ? 'check' : 'copy'} /></button>
	</div>
</div>

<style>
	.passwords {
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
		container-type: size;
		padding: 4px 6px;
	}

	.value {
		all: unset;
		flex: 1;
		min-height: 0;
		display: grid;
		place-items: center;
		text-align: center;
		overflow-wrap: anywhere;
		font-family: ui-monospace, 'JetBrains Mono', monospace;
		font-weight: 700;
		/* As big as the tile allows: up to about three lines of it. */
		font-size: min(calc(290cqw / var(--chars)), 22cqh);
		line-height: 1.2;
		cursor: copy;
		user-select: all;
	}

	.value:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
		border-radius: 6px;
	}

	.bar {
		display: flex;
		align-items: center;
		gap: 2px;
	}

	.quiet {
		flex: 1;
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--muted);
	}
</style>
