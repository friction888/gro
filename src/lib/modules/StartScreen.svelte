<script lang="ts" module>
	import type { IconName } from '#lib/Icon.svelte';
	export type StartKind = { id: string; icon: IconName; name: string; about: string; colours?: (string | null)[] };
	export type StartGroup = { name: string; kinds: StartKind[] };
</script>

<script lang="ts">
	// The creative tools' start screen (draw's, owner 2026-11-16; shared with motion and story 2026-11-21): "What do you
	// want to make?", the kinds in groups of cards, each its icon in gro's colours, its name and a line about it.
	// What follows the cards (draw's Made lately) comes as children.
	import type { Snippet } from 'svelte';
	import Icon from '#lib/Icon.svelte';
	import { RAINBOW } from '#lib/modules/draw.js';

	let { groups, hint, onpick, onback, children }: { groups: StartGroup[]; hint: string; onpick: (id: string) => void; onback?: () => void; children?: Snippet } = $props();
</script>

<div class="start">
	<div class="head">
		<h3>What do you want to make?</h3>
		{#if onback}<button class="btn ghost" onclick={onback}><Icon name="back" />Back</button>{/if}
	</div>
	<p class="hint">{hint}</p>
	<div class="groups" style:grid-template-columns={groups.map((g) => `${g.kinds.length}fr`).join(' ')}>
		{#each groups as group (group.name)}
			<section class="card kinds">
				<h4>{group.name}</h4>
				<div class="cards">
					{#each group.kinds as k (k.id)}
						<button class="kind" onclick={() => onpick(k.id)}>
							<span class="art"><Icon name={k.icon} gradient={RAINBOW} colours={k.colours} /></span>
							<b>{k.name}</b><small>{k.about}</small>
						</button>
					{/each}
				</div>
			</section>
		{/each}
	</div>
	{@render children?.()}
</div>

<style>
	.start {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 8px 28px 28px;
		display: flex;
		flex-direction: column;
		/* In the middle of the window when there is room, never cut off when there is not (UI review #7: the cards
		   were a strip at the top over 600 px of nothing); at most 1400 px wide, the cards bigger on a tall window. */
		justify-content: safe center;
		align-items: center;
		gap: 14px;
	}

	.start > :global(*) {
		width: min(100%, 1400px);
	}

	.head {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	h3 {
		flex: 1;
		margin: 0;
		font-size: calc(26px * var(--text-scale, 1));
		font-weight: 800;
	}

	.hint {
		margin: -6px 0 6px;
		color: var(--page-muted);
	}

	.groups {
		display: grid;
		gap: 18px;
	}

	.start :global(h4) {
		margin: 0 0 12px;
		font-size: calc(11px * var(--text-scale, 1));
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--page-muted);
	}

	.cards {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 1fr;
		gap: 12px;
	}

	/* A card, here and in what follows (draw's Made lately). */
	.start :global(:is(.kind, .one)) {
		all: unset;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 0 0 12px;
		border-radius: var(--radius);
		background: var(--well);
		overflow: hidden;
		cursor: pointer;
		transition: transform 0.15s ease-out;
	}

	/* Pointed at: a little bigger (owner, 2026-11-17); the keyboard's focus keeps its ring. */
	.start :global(:is(.kind, .one):hover) {
		transform: scale(1.03);
	}

	.start :global(:is(.kind, .one):focus-visible) {
		box-shadow: inset 0 0 0 2px var(--accent);
	}

	@media (prefers-reduced-motion: reduce) {
		.start :global(:is(.kind, .one)) {
			transition: none;
		}
	}

	.art {
		display: grid;
		place-items: center;
		height: clamp(108px, 18vh, 200px);
		margin-bottom: 8px;
		color: var(--accent);
		background: color-mix(in srgb, var(--text) 5%, var(--well)); /* neutral, a step above the card's foot, so the icons' colours carry it (owner, 2026-11-18) */
	}

	.art :global(svg.i) {
		width: clamp(46px, 8vh, 88px);
		height: clamp(46px, 8vh, 88px);
	}

	.kind b,
	.kind small {
		padding: 0 12px;
	}

	.kind small {
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	@media (max-width: 800px) {
		.groups {
			grid-template-columns: 1fr !important;
		}
	}
</style>
