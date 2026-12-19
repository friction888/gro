<script lang="ts">
	// Edit group (owner's call, 2026-10-01): a group's name, and a background and corners for the whole group
	// over each member's own. Like Modules, nothing changes until Save.
	import { picker } from '#lib/ColourPicker.svelte';
	import Icon from '#lib/Icon.svelte';
	import TileFields from '#lib/modules/TileFields.svelte';
	import { DEFAULT_MODULE_LOOK, type Group } from '#lib/schema.js';
	import { tileLook, type Look } from '#lib/theme.js';

	let {
		group,
		look,
		onsave,
		onungroup,
		oncancel
	}: {
		group: Group;
		look: Look;
		onsave: (title: string, look: NonNullable<Group['look']>) => void;
		/** Ungroup all: every member on its own again. */
		onungroup: () => void;
		oncancel: () => void;
	} = $props();

	// Read once: the window is made fresh each time it opens.
	// svelte-ignore state_referenced_locally
	let title = $state(group.title ?? '');
	// svelte-ignore state_referenced_locally
	let groupLook = $state<NonNullable<Group['look']>>({ ...group.look });
	/** The border colour worked out from the tiles, until one is picked. */
	const autoEdge = $derived(tileLook(look, { ...DEFAULT_MODULE_LOOK, background: groupLook.background ?? 'surface' }).edge);
</script>

<div class="body">
	<section class="card">
		<label class="name"><span class="caption">Name</span><input class="input" placeholder="No name" bind:value={title} /></label>
		<p class="note">Shown on a small tab at the group's top edge. Leave it empty for none.</p>
	</section>
	<section class="card">
		<h3>Tiles</h3>
		<TileFields background={groupLook.background} radius={groupLook.radius} solid={groupLook.solid} {look} follow="Each own" onchange={(c) => (groupLook = { ...groupLook, ...c })} />
		<div class="line"><span class="caption">Border <span class="value">{groupLook.border ?? 0}px</span><small>One line around the whole group</small></span>
			<div class="with-colour">
				<input class="slider" type="range" min="0" max="10" step="1" aria-label="Border" value={groupLook.border ?? 0} oninput={(e) => (groupLook = { ...groupLook, border: +e.currentTarget.value || undefined })} />
				<input type="color" use:picker aria-label="Border colour" value={groupLook.borderColour ?? autoEdge} onchange={(e) => (groupLook = { ...groupLook, borderColour: e.currentTarget.value })} />
			</div>
		</div>
		<label class="switch"><input type="checkbox" checked={!!groupLook.apart} onchange={(e) => (groupLook = { ...groupLook, apart: e.currentTarget.checked || undefined })} /><span class="track"></span>Gap between members</label>
		<label class="switch"><input type="checkbox" checked={!!groupLook.locked} onchange={(e) => (groupLook = { ...groupLook, locked: e.currentTarget.checked || undefined })} /><span class="track"></span>Lock in place</label>
		<label class="switch"><input type="checkbox" checked={!!groupLook.hidePhone} onchange={(e) => (groupLook = { ...groupLook, hidePhone: e.currentTarget.checked || undefined })} /><span class="track"></span>Hide on phone</label>
	</section>
</div>

<footer>
	<button class="btn ghost small" onclick={onungroup}><Icon name="unlink" />Ungroup all</button>
	<div class="actions">
		<button class="btn" onclick={oncancel}>Cancel</button>
		<button class="btn primary" onclick={() => onsave(title, $state.snapshot(groupLook))}>Save</button>
	</div>
</footer>

<style>
	.body {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 16px;
		overflow-y: auto;
	}

	.card {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	h3 {
		font-size: calc(15px * var(--text-scale, 1));
	}

	label.name {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	label.name .input {
		flex: 1;
	}

	.line {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	.with-colour {
		display: flex;
		align-items: center;
		gap: 8px;
	}


	.note {
		margin: 0;
		color: var(--page-muted);
		font-size: calc(12px * var(--text-scale, 1));
	}

	footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 12px 16px 16px;
	}

	.actions {
		display: flex;
		gap: 8px;
	}
</style>
