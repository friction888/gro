<script lang="ts">
	// What a module shows when there is nothing to show yet, or it cannot show anything (design pass, owner 2026-10-24):
	// the kind's icon over one faded line, in the middle of the tile, the same in every module. Too small for the
	// line (sizes check, 2026-10-27): the icon alone, the line on hover and for screen readers. Measured, not a
	// container query: modules place it in boxes of every kind, some of no set height.
	import Icon, { type IconName } from '#lib/Icon.svelte';

	let { icon, text }: { icon: IconName; text: string } = $props();
	let width = $state(0);
	let height = $state(0);
	// The line's height, guessed from its length (about 0.6 em a letter, 1.4 em a line), plus the icon and padding:
	// a guess, not a measure, so hiding the line cannot make it fit and show it again, back and forth.
	const lines = $derived(Math.ceil((text.length * 13 * 0.6) / Math.max(1, width - 13)));
	// The icon grows with a big tile, about a fifth of its shorter side, up to 64 px (UI review #3: 16 px was a dot).
	const iconSize = $derived(`${Math.round(Math.min(64, Math.max(18, Math.min(width, height) * 0.2)))}px`);
	const small = $derived(width > 0 && (width < 110 || height < Math.max(70, 13 + 18 + 6 + lines * 18.2)));
</script>

<p class="empty" class:small style:--icon={iconSize} title={small ? text : undefined} bind:clientWidth={width} bind:clientHeight={height}><Icon name={icon} /><span>{text}</span></p>

<style>
	.empty {
		position: relative;
		height: 100%;
		box-sizing: border-box;
		margin: 0;
		padding: 0.5em;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.5em;
		overflow: hidden;
		text-align: center;
		color: var(--muted);
		font-size: calc(13px * var(--text-scale, 1));
		line-height: 1.4;
	}

	.empty :global(.i) {
		flex: none;
		width: var(--icon, 1.4em);
		height: var(--icon, 1.4em);
		opacity: 0.8;
	}

	.small span {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.small :global(.i) {
		width: min(50%, 2.2em);
		height: auto;
		max-height: 70%;
		aspect-ratio: 1;
	}
</style>
