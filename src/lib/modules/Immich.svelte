<script lang="ts">
	// Immich, drawn directly (owner, 2026-10-26; rules in immich.ts): photos from the album named in Edit (or at random
	// from the whole library), in a shuffled order, one at a time, each fading into the next every few seconds (Change
	// every), filling the tile or fitting in it; when it was taken, and where, in a corner if asked; a click opens the
	// photo in Immich. The next photo is loaded before it shows. Read on gro's server (/api/immich). Look only.
	import Empty from '#lib/modules/Empty.svelte';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { photoLink, shuffled, type ImmichInfo, type Photo } from '#lib/modules/immich.js';

	type ImConfig = { connection?: string; album?: string; every?: number; fit?: string; date?: boolean };
	let { config }: ModuleProps<ImConfig> = $props();
	let info = $state<ImmichInfo | null>(null);
	let order = $state<Photo[]>([]);
	let at = $state(0);
	let problem = $state('');

	async function load(id: string, album: string) {
		const res = await fetch(`/api/immich?c=${encodeURIComponent(id)}&album=${encodeURIComponent(album)}`).catch(() => null);
		if (!res?.ok) return void (problem = (await res?.json().catch(() => null))?.message ?? 'gro could not be reached.');
		info = await res.json();
		[order, at, problem] = [shuffled(info!.photos), 0, info!.photos.length ? '' : album ? 'That album has no photos yet.' : 'Immich has no photos yet.'];
	}
	$effect(() => {
		const id = config.connection ?? '';
		const album = (config.album ?? '').trim();
		[info, order, problem] = [null, [], ''];
		if (!id) return void (problem = 'Pick an Immich connection in Edit.');
		void load(id, album);
	});

	// Every few seconds the next one, once it has loaded; round the whole list, then a new random handful (no album).
	const src = (p: Photo) => `/api/immich?c=${encodeURIComponent(config.connection ?? '')}&img=${encodeURIComponent(p.id)}`;
	$effect(() => {
		const n = order.length;
		if (n < 2) return;
		const t = setInterval(() => {
			if (document.hidden) return;
			const next = order[(at + 1) % n]!;
			const img = new Image();
			img.onload = () => {
				if (at + 1 >= n && !(config.album ?? '').trim()) void load(config.connection ?? '', '');
				else at = (at + 1) % n;
			};
			img.src = src(next);
		}, Math.max(5, config.every ?? 15) * 1000);
		return () => clearInterval(t);
	});

	const shown = $derived(order[at]);
	const when = (p: Photo) => (p.taken ? new Date(p.taken).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
</script>

<div class="immich">
	{#if problem && !shown}
		<Empty icon="image" text={problem} />
	{:else if !shown}
		<Empty icon="image" text="Asking Immich…" />
	{:else}
		<a class="frame" href={info ? photoLink(info.base, shown.id) : '#'} target="_blank" rel="noreferrer" aria-label="Open the photo in Immich">
			{#key shown.id}
				<img class="photo" class:fit={config.fit === 'fit'} src={src(shown)} alt="" draggable="false" />
			{/key}
			{#if config.date !== false && (shown.taken || shown.place)}<span class="when">{[when(shown), shown.place].filter(Boolean).join(' · ')}</span>{/if}
		</a>
	{/if}
</div>

<style>
	.immich {
		height: 100%;
	}

	.frame {
		position: relative;
		display: block;
		height: 100%;
		border-radius: var(--radius-sm, 6px);
		overflow: hidden;
	}

	/* Each new photo fades in over the last (owner: slowly changing). */
	.photo {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		animation: fade 1.2s ease-in-out;
	}

	.photo.fit {
		object-fit: contain;
	}

	@keyframes fade {
		from {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.photo {
			animation: none;
		}
	}

	.when {
		position: absolute;
		left: 6px;
		bottom: 6px;
		max-width: calc(100% - 12px);
		padding: 2px 8px;
		border-radius: 999px;
		background: color-mix(in srgb, var(--base) 70%, transparent);
		color: var(--text);
		font-size: calc(11px * var(--text-scale, 1));
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
