<script lang="ts">
	// What a click opens (owner, 2026-10-21): Settings, New module, any folder on any dashboard (hidden ones too),
	// grouped by dashboard, opening where you are; and the modules of this dashboard whose tile does one thing when
	// clicked (Dice, Theme switch, färg…), used as if clicked themselves (`module:<id>`).
	import { getApp } from '#lib/app.js';
	import { CLICK_KINDS, template, type Values } from '#lib/modules/simple.js';

	let { label, value, self, onset }: { label: string; value: unknown; self?: string; onset: (v: string) => void } = $props();
	const app = getApp();
	const folders = app?.folders() ?? [];
	const dashes = [...new Set(folders.map((f) => f.dash))].map((d) => ({ id: d, name: folders.find((f) => f.dash === d)!.dashName, folders: folders.filter((f) => f.dash === d) }));
	const modules = (app?.board().modules ?? []).flatMap((m) => {
		const c = m.config as { name?: string; simple?: { template: string; values?: Values } };
		const kind = c.simple?.template ?? '';
		if (m.id === self || m.type === 'folder' || !CLICK_KINDS.includes(kind)) return [];
		const kindName = template(kind)?.name ?? kind;
		return [{ value: `module:${m.id}`, name: c.name?.trim() ? `${c.name.trim()} (${kindName})` : kindName }];
	});
	/** A nested folder's name with the folders it is in ("Work / Clients"). */
	const nameOf = (f: (typeof folders)[number]) => {
		const all = folders.filter((g) => g.dash === f.dash);
		return f.path.map((_, i) => all.find((g) => g.path.join('/') === f.path.slice(0, i + 1).join('/'))?.title ?? 'Folder').join(' / ') + (f.hidden ? ' (hidden)' : '');
	};
</script>

<label><span class="caption">{label}</span>
	<select class="input" aria-label={label} value={String(value || 'settings')} onchange={(e) => onset(e.currentTarget.value)}>
		<option value="settings">Settings</option>
		<option value="new">New module</option>
		{#each dashes as d (d.id)}
			<optgroup label="Folders on {d.name}">
				{#each d.folders as f (f.value)}<option value={f.value}>{nameOf(f)}</option>{/each}
			</optgroup>
		{/each}
		{#if modules.length}
			<optgroup label="Modules on this dashboard">
				{#each modules as m (m.value)}<option value={m.value}>{m.name}</option>{/each}
			</optgroup>
		{/if}
	</select>
</label>

<style>
	label {
		display: grid;
		gap: 6px;
	}
</style>
