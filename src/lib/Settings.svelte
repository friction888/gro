<script lang="ts">
	// The dashboard's own settings, in the Settings window: how everything looks, and the snapshots.
	// Settings for one module live in Modules instead (docs/DECISIONS.md, Module and dashboard settings).
	// The look is saved as it changes, like everywhere else; the snapshot list is this window's own work.
	import { copyText } from '#lib/copy.js';
	import { picker } from '#lib/ColourPicker.svelte';
	import { getApp } from '#lib/app.js';
	import { send } from '#lib/send.js';
	import { ask } from '#lib/ask.svelte.js';
	import Icon from '#lib/Icon.svelte';
	import Warning from '#lib/Warning.svelte';
	import { accentChecks, ACCENT_WARN, READABILITY, tileTextCheck, ACCENTS, DEPTHS, HOVERS, FONTS, PALETTE_PARTS, PALETTES, paletteOf, coloursOf, toOnePair, toPairs, tileLook, type Look } from '#lib/theme.js';
	import { DEFAULT_MODULE_LOOK, type Dashboard } from '#lib/schema.js';
	import { version } from '../../package.json';
	import { fixedAddress, KINDS, type ConnectionInfo, type Kind } from '#lib/connections.js';
	import * as bg from '#lib/background.js';
	import { isWorn, themeLook, wearing, type ThemeInfo } from '#lib/themes.js';
	import { takeSnapshot, type SnapshotInfo } from '#lib/snapshots.js';
	import { phoneUnits, setPhone, type PhoneUnit } from '#lib/board.js';
	import { moduleName } from '#lib/modules/index.js';
	import { TYPE_ICONS } from '#lib/modules/simple.js';
	import { flip } from 'svelte/animate';
	import { codeIn } from '#lib/sealing.js';
	import { isNewer, type Release } from '#lib/update.js';


	let {
		look,
		goo,
		autoSnapshots,
		onauto,
		dashboard,
		onlook,
		ongoo,
		onrestore,
		flush
	}: {
		look: Look;
		goo: number;
		/** How often gro snapshots the dashboard by itself. */
		autoSnapshots: Dashboard['settings']['autoSnapshots'];
		onauto: (every: Dashboard['settings']['autoSnapshots']) => void;
		/** The dashboard as it stands, which is what a snapshot keeps (unsaved changes included). */
		dashboard: Dashboard | null;
		onlook: (change: Partial<Look>) => void;
		ongoo: (goo: number) => void;
		onrestore: (restored: Dashboard) => void;
		/** Sends the page's pending save and waits for it, so it can't land after a restore or import and undo it. */
		flush: () => Promise<void>;
	} = $props();

	// Several dashboards (owner, 2026-10-12): pictures and snapshots are this dashboard's own.
	const dashId = $derived(dashboard?.id ?? 'home');
	let snapshots = $state<SnapshotInfo[]>([]);
	// The first five, then five more on each Load more (owner, 2026-10-27).
	let showing = $state(5);
	let snapName = $state('');
	let note = $state('');
	let renaming = $state<string | null>(null);
	let about = $state(false);
	// Check for update (owner, 2026-11-18): gro's latest release on GitHub against this gro's version.
	let update = $state<{ state: 'checking' | 'none' | 'current' | 'error' } | { state: 'new'; release: Release }>();
	const UPDATE_LINES = 'docker compose pull\ndocker compose up -d';
	async function checkUpdate() {
		update = { state: 'checking' };
		try {
			const res = await fetch('/api/update');
			if (!res.ok) throw new Error();
			const { release } = (await res.json()) as { release: Release | null };
			update = !release ? { state: 'none' } : isNewer(release.version, version) ? { state: 'new', release } : { state: 'current' };
		} catch {
			update = { state: 'error' };
		}
	}

	/** Called by the page each time the window opens: the lists are fetched fresh. */
	export async function load() {
		snapName = `Snapshot ${new Date().toLocaleString()}`;
		note = '';
		const res = await fetch(`/api/snapshots?d=${encodeURIComponent(dashId)}`);
		if (res.ok) snapshots = await res.json();
		loadConnections();
		loadThemes();
	}

	// Themes (owner, 2026-10-14): the whole look saved under a name, used again on any dashboard (src/lib/themes.ts).
	let themes = $state<ThemeInfo[]>([]);
	let themeName = $state('');
	let themeNote = $state('');
	async function loadThemes() {
		const res = await fetch('/api/themes').catch(() => null);
		if (res?.ok) themes = await res.json();
	}
	async function saveTheme(e: SubmitEvent) {
		e.preventDefault();
		const name = themeName.trim();
		if (!name) return;
		if (themes.some((t) => t.name === name) && !(await ask(`Replace the theme “${name}”?`, 'It becomes the look this dashboard has now.', 'Replace'))) return;
		const res = await fetch('/api/themes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, look: themeLook(look), dashboard: dashId }) }).catch(() => null);
		themeNote = res?.ok ? `Saved “${name}”.` : ((await res?.json().catch(() => null))?.message ?? 'The theme could not be saved.');
		if (res?.ok) themeName = '';
		loadThemes();
	}
	async function useTheme(t: ThemeInfo) {
		if (!(await ask(`Use the theme “${t.name}”?`, 'This dashboard’s look is replaced: colours, font, tiles and background picture. Save the look you have now as a theme first to keep it.', 'Use'))) return;
		const res = await send(`/api/themes/${t.id}?d=${encodeURIComponent(dashId)}`, 'POST').catch(() => null);
		if (!res?.ok) return void (themeNote = 'The theme could not be used.');
		const used: { look: ThemeInfo['look']; picture?: string } = await res.json();
		onlook(wearing(used.look, used.picture));
		themeNote = '';
	}
	async function deleteTheme(t: ThemeInfo) {
		if (!(await ask(`Delete the theme “${t.name}”?`, 'Dashboards wearing it keep their look.', 'Delete'))) return;
		await send(`/api/themes/${t.id}`, 'DELETE').catch(() => null);
		loadThemes();
	}

	// Connections (owner's call, 2026-10-04): the owner's own services, kept on gro's server with their keys.
	// The key field is never filled in from the server: left blank when editing, the key kept stays.
	let connections = $state<ConnectionInfo[]>([]);
	const blank = () => ({ id: '', kind: 'pihole' as Kind, name: '', url: '', secret: '' });
	let conn = $state(blank());
	let connNote = $state('');
	let connBusy = $state(false);
	const editing = $derived(connections.find((c) => c.id === conn.id));
	async function loadConnections() {
		const res = await fetch('/api/connections').catch(() => null);
		if (res?.ok) connections = await res.json();
	}
	const body = () => JSON.stringify({ id: conn.id || undefined, kind: conn.kind, name: conn.name, url: conn.url, ...(conn.secret || !conn.id ? { secret: conn.secret } : {}) });
	const reason = async (res: Response | null) => (await res?.json().catch(() => null))?.message ?? 'gro could not be reached.';
	async function saveConn(e: SubmitEvent) {
		e.preventDefault();
		connBusy = true;
		const res = await fetch(conn.id ? `/api/connections/${conn.id}` : '/api/connections', { method: conn.id ? 'PUT' : 'POST', headers: { 'content-type': 'application/json' }, body: body() }).catch(() => null);
		connBusy = false;
		if (!res?.ok) return void (connNote = await reason(res));
		connNote = `Saved ${(await res.json()).name}.`;
		conn = blank();
		loadConnections();
	}
	async function testConn() {
		connBusy = true;
		connNote = 'Trying…';
		const res = await fetch('/api/connections/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body() }).catch(() => null);
		connBusy = false;
		connNote = res?.ok ? (await res.json()).message : await reason(res);
	}
	async function removeConn(c: ConnectionInfo) {
		if (!(await ask(`Delete the connection “${c.name}”?`, 'Modules using it show nothing until another one is picked.', 'Delete'))) return;
		await send(`/api/connections/${c.id}`, 'DELETE').catch(() => null);
		if (conn.id === c.id) conn = blank();
		loadConnections();
	}

	/** What is hard to see in the palette (owner, 2026-11-05), each a line of words for its warning, saying what gro
	 * does about it at the Readability chosen. */
	const faintAccents = $derived.by(() => {
		const level = look.readability ?? 'help';
		const words = tileTextCheck(look);
		const text = words < 4.5 ? [`Text is hard to read on the Tile colour (${words}:1, words need 4.5:1). ${level === 'none' ? 'Words on tiles may be hard to read.' : 'gro uses a lighter or darker text on tiles.'}`] : [];
		return [
			...text,
			...[...new Set(accentChecks(look).map((c) => c.name))].flatMap((name) => {
				const faint = accentChecks(look).filter((c) => c.name === name && c.ratio < ACCENT_WARN);
				return faint.length ? [`${name} is hard to see on the ${faint.map((c) => `${c.on} (${c.ratio}:1)`).join(' and ')}: under 3:1. ${level === 'help' ? 'gro uses another of your colours (or a lighter or darker one) for rings and highlights there.' : `Rings and highlights in it may be faint. A lighter or darker colour stands out more.`}`] : [];
			})
		];
	});
	const LEVELS: Record<(typeof READABILITY)[number], [string, string]> = {
		help: ['gro helps', 'Words and rings kept readable: where a colour does not stand out, gro uses another of yours, or a lighter or darker one. The tiles and the background stay as you chose.'],
		words: ['Only words', 'Words kept readable; rings, dots and highlights use your colours exactly.'],
		none: ['None', 'Your colours exactly, everywhere. The warnings under the colours say what is hard to see.']
	};

	// Built-in palettes deleted with × (owner, 2026-11-18): left out for every dashboard, kept on gro's server.
	let hidden = $state<string[]>([]);
	const keepHidden = async (res: Response | null) => {
		if (res?.ok) hidden = await res.json();
	};
	$effect(() => void fetch('/api/palettes').then(keepHidden, () => {}));
	async function deletePalette(name: string) {
		if (!(await ask(`Delete the palette “${name}”?`, 'It is left out of Settings on every dashboard. A look using it keeps its colours. Bring back deleted palettes shows it again.', 'Delete'))) return;
		await keepHidden(await fetch('/api/palettes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, hidden: true }) }).catch(() => null));
	}
	const bringBack = async () => keepHidden(await send('/api/palettes', 'DELETE').catch(() => null));

	// Own palette: start from the palette in use, change one colour. One pair (five colours) or three pairs (eight,
	// the text worked out; owner, 2026-11-18). Saved palettes are gone: Save as theme keeps a look (same day).
	const own = $derived(coloursOf(look));
	const threePairs = $derived(own.length === 8);
	function setOwnColour(i: number, colour: string) {
		const next = [...own];
		next[i] = colour;
		onlook({ custom: next });
	}
	/** The own palette's colours in groups as Settings shows them: a pair's two side by side under one name. */
	const ownGroups = $derived<[name: string, at: number[]][]>(
		threePairs ? [['Background', [0]], ['Tile', [1]], ['Pair 1', [2, 3]], ['Pair 2', [4, 5]], ['Pair 3', [6, 7]]] : PALETTE_PARTS.map((name, i) => [name, [i]])
	);

	// The background picture (src/lib/background.ts, shared with the Settings tile's quick settings).
	let pictureFile = $state<HTMLInputElement>();
	let pictureUrl = $state('');
	let pictureNote = $state('');
	async function pictureFromFile(file: File) {
		pictureNote = 'Putting the picture in…';
		gotPicture(await bg.pictureFromFile(dashId, file));
	}
	async function pictureFromUrl(e: SubmitEvent) {
		e.preventDefault();
		pictureNote = 'Getting the picture…';
		gotPicture(await bg.pictureFromUrl(dashId, pictureUrl.trim()));
	}
	function gotPicture(r: Awaited<ReturnType<typeof bg.pictureFromFile>>) {
		if ('problem' in r) return void (pictureNote = r.problem);
		onlook({ picture: r.set });
		pictureNote = '';
		pictureUrl = '';
	}
	async function removePicture() {
		await bg.removePicture(dashId);
		onlook({ picture: undefined });
	}

	async function snapshot(e: SubmitEvent) {
		e.preventDefault();
		const info = await takeSnapshot(snapName, dashboard);
		if (!info) return void (note = 'Snapshot not saved.');
		snapshots = [info, ...snapshots];
		note = 'Snapshot saved.';
	}

	// Rename in place (Enter saves, Esc cancels) and delete (after a confirmation).
	async function rename(s: SnapshotInfo, name: string) {
		renaming = null;
		if (!name.trim() || name.trim() === s.name) return;
		const res = await fetch(`/api/snapshots/${s.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) });
		if (!res.ok) return void (note = `Not renamed (${res.status}).`);
		snapshots = snapshots.map((x) => (x.id === s.id ? { ...x, name: name.trim() } : x));
	}

	async function remove(s: SnapshotInfo) {
		if (!(await ask(`Delete the snapshot “${s.name}”?`, 'This cannot be undone.', 'Delete'))) return;
		const res = await send(`/api/snapshots/${s.id}`, 'DELETE');
		if (!res.ok) return void (note = `Not deleted (${res.status}).`);
		snapshots = snapshots.filter((x) => x.id !== s.id);
	}

	let importFile = $state<HTMLInputElement>();
	async function importBackup(file: File) {
		if (!(await ask(`Import “${file.name}”?`, 'It brings back everything in the file: dashboards, snapshots, pictures, connections. The dashboard you have now is kept as a snapshot first.', 'Import', false))) return;
		const text = await file.text();
		// Code in it (security review #3): run as the owner's only when they say the file is their own.
		let parsed: unknown = null;
		try {
			parsed = JSON.parse(text);
		} catch {
			/* the server says it is not a gro export */
		}
		const code = codeIn(parsed);
		const own = code > 0 && (await ask('Is this your own file?', `${code === 1 ? 'One module' : `${code} modules`} in it run code of their own. From your own export, they run as before. From anyone else, code could read your keys and change gro, so Cancel runs it sealed off.`, 'Yes, my own'));
		await flush();
		const res = await fetch(`/api/backup${own ? '?own=1' : ''}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: text }).catch(() => null);
		if (!res?.ok) return void (note = (await res?.json().catch(() => null))?.message ?? 'That file could not be imported.');
		onrestore(await res.json());
	}

	async function restore(s: SnapshotInfo) {
		if (!(await ask(`Restore “${s.name}”?`, 'It replaces the dashboard. The one you have now is kept as a snapshot first.', 'Restore', false))) return;
		await flush();
		const res = await send(`/api/snapshots/${s.id}/restore`, 'POST');
		if (!res.ok) return void (note = `Could not restore (${res.status}).`);
		onrestore(await res.json());
	}

	// Folders on this dashboard, nested ones named with the folders they are in ("Work / Clients").
	const app = getApp();

	type FolderRow = { path: string[]; name: string; hidden: boolean };
	function foldersIn(b: { modules?: Dashboard['modules'] } | undefined, at: string[] = [], names: string[] = []): FolderRow[] {
		return (b?.modules ?? []).flatMap((m) => {
			if (m.type !== 'folder') return [];
			const c = m.config as { title?: string; modules?: Dashboard['modules'] };
			const n = [...names, c.title || 'Folder'];
			return [{ path: [...at, m.id], name: n.join(' / '), hidden: !!m.look?.hidden }, ...foldersIn(c, [...at, m.id], n)];
		});
	}
	const folderList = $derived(foldersIn(dashboard ?? undefined));

	// Phone (owner, 2026-11-23): every module on the dashboard, a group as one line, with a switch for the phone; dragged
	// by its handle into the phone's order. Changed at once, like Folders. Bookmarks and folders on their own are one
	// line each (`bunch`), opened with the chevron to switch each one.
	type PhoneRow = { key: string; units: PhoneUnit[]; bunch?: PhoneUnit['bunch'] };
	const rowsOf = (units: PhoneUnit[]): PhoneRow[] =>
		units.reduce<PhoneRow[]>((rows, u) => {
			const last = rows.at(-1);
			if (u.bunch && last?.bunch === u.bunch) last.units.push(u);
			else rows.push({ key: u.bunch ?? u.group ?? u.ids[0]!, units: [u], bunch: u.bunch });
			return rows;
		}, []);
	const phoneList = $derived(app ? rowsOf(phoneUnits(app.board())) : []);
	let lifted = $state.raw<string | null>(null);
	let liftedOrder = $state.raw<PhoneRow[] | null>(null);
	const phoneRows = $derived(liftedOrder ?? phoneList);
	let opened = $state<Record<string, boolean>>({});
	const BUNCH = { bookmarks: { name: 'Bookmarks', icon: TYPE_ICONS.bookmark ?? 'code' }, folders: { name: 'Folders', icon: 'folder' } } as const;
	const moduleOf = (id: string) => app?.board().modules.find((m) => m.id === id);
	function unitName(u: PhoneUnit) {
		const title = u.group && app?.board().groups.find((g) => g.id === u.group)?.title;
		return title || u.ids.map((id) => { const m = moduleOf(id); return m ? moduleName(m) : ''; }).filter(Boolean).join(', ');
	}
	const rowName = (r: PhoneRow) => (r.bunch ? BUNCH[r.bunch].name : unitName(r.units[0]!));
	function unitIcon(u: PhoneUnit) {
		if (u.group) return 'group';
		const m = moduleOf(u.ids[0]!);
		if (m?.type === 'folder') return 'folder';
		return TYPE_ICONS[(m?.config as { simple?: { template?: string } } | undefined)?.simple?.template ?? ''] ?? 'code';
	}
	const keepPhone = (rows: PhoneRow[]) => app?.setBoard(setPhone(app.board(), rows.flatMap((r) => r.units)));
	/** Units switched on or off: `which` of them, or every one in the list. */
	const switchUnits = (which: PhoneUnit[], shown: boolean) =>
		keepPhone(phoneList.map((r) => ({ ...r, units: r.units.map((u) => (which.includes(u) ? { ...u, shown } : u)) })));
	const moveRow = (rows: PhoneRow[], r: PhoneRow, to: number) => {
		const rest = rows.filter((o) => o !== r);
		rest.splice(Math.max(0, Math.min(to, rest.length)), 0, r);
		return rest;
	};
	// Dragging with a pointer (mouse or finger): the line follows the pointer; the list scrolls when it nears an edge.
	function grab(e: PointerEvent, r: PhoneRow) {
		if (e.button !== 0) return;
		e.preventDefault();
		const list = (e.currentTarget as HTMLElement).closest('ul')!;
		let scroller = list.parentElement;
		while (scroller && scroller.scrollHeight <= scroller.clientHeight) scroller = scroller.parentElement;
		lifted = r.key;
		liftedOrder = phoneList;
		let y = e.clientY;
		const follow = () => {
			const lines = [...list.children] as HTMLElement[];
			const at = lines.findIndex((l) => y < l.getBoundingClientRect().bottom);
			const to = at < 0 ? lines.length - 1 : at;
			if (liftedOrder![to] !== r) liftedOrder = moveRow(liftedOrder!, r, to);
		};
		let frame = 0;
		const edge = () => {
			const box = scroller?.getBoundingClientRect();
			if (scroller && box) scroller.scrollBy(0, y < box.top + 48 ? -10 : y > box.bottom - 48 ? 10 : 0);
			follow();
			frame = requestAnimationFrame(edge);
		};
		frame = requestAnimationFrame(edge);
		const move = (ev: PointerEvent) => (y = ev.clientY);
		const up = () => {
			cancelAnimationFrame(frame);
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', up);
			window.removeEventListener('pointercancel', up);
			const order = liftedOrder!;
			lifted = liftedOrder = null;
			if (order.some((o, i) => o !== phoneList[i])) keepPhone(order);
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
		window.addEventListener('pointercancel', up);
	}
	let settingsBody = $state<HTMLElement>();
	let copiedAddr = $state('');
	const cardNames = $derived(['General', 'Themes', 'Colours', 'Background', 'Text', 'Tiles', ...(folderList.length ? ['Folders'] : []), 'Browser', 'Connections', 'Snapshots', ...(phoneRows.length ? ['Phone'] : [])]);
	const jump = (title: string) =>
		[...(settingsBody?.querySelectorAll('.card > h3') ?? [])].find((h) => h.firstChild?.textContent?.trim() === title)?.closest('.card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	// From the keyboard: arrow up and down move the line one step.
	function nudgeRow(e: KeyboardEvent, r: PhoneRow) {
		const step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
		if (!step) return;
		e.preventDefault();
		keepPhone(moveRow(phoneList, r, phoneList.indexOf(r) + step));
	}
</script>

<div class="body" bind:this={settingsBody}>
	<!-- Every card by name, to jump to (owner, 2026-11-23; as style's window lists its cards). -->
	<nav class="toc" aria-label="Cards">
		{#each cardNames as c (c)}<button class="go" onclick={() => jump(c)}>{c}</button>{/each}
	</nav>
	<div class="stack">
	<!-- Cards in the owner's order (2026-10-02): General (first, 2026-11-18), Themes, Colours, Background, Text, Tiles | the browser extension and snapshots. -->
	<section class="card">
		<h3>General</h3>
		<label class="line"><span class="caption">Your name<small>For {'{name}'} in a Text: “Good morning, {'{name}'}”</small></span>
			<input class="input" aria-label="Your name" value={look.yourName} oninput={(e) => onlook({ yourName: e.currentTarget.value })} />
		</label>
		<div class="line"><span class="caption">Blur <span class="value">{look.blur}px</span><small>Blur behind menus and folders</small></span>
			<input class="slider" type="range" min="0" max="20" step="1" aria-label="Blur" value={look.blur} oninput={(e) => onlook({ blur: +e.currentTarget.value })} />
		</div>
		<div class="line"><span class="caption">Gooey <span class="value">{goo}%</span><small>Wobble when a module is let go</small></span>
			<input class="slider" type="range" min="0" max="30" step="1" aria-label="Gooey" value={goo} oninput={(e) => ongoo(+e.currentTarget.value)} />
		</div>
		<label class="switch"><input type="checkbox" checked={look.ultrawide} onchange={(e) => onlook({ ultrawide: e.currentTarget.checked })} /><span class="track"></span><span>Ultrawide<small>On a screen 2400 px wide or more: a third more columns, the desktop layout on the left with room on the right. Off: the desktop layout fills any width.</small></span></label>
	</section>
	<section class="card">
		<h3>Themes</h3>
		<p class="note">The whole look saved under a name: colours, font, tiles, spacing and the background picture. Every dashboard can use it.</p>
		{#if themes.length}
			<ul class="themes" aria-label="Themes">
				{#each themes as t (t.id)}
					{@const colours = coloursOf({ ...look, ...wearing(t.look) } as Look)}
					<li>
						<button class="theme" aria-pressed={isWorn(look, t)} aria-label="Use the theme {t.name}" onclick={() => useTheme(t)}>
							<span class="strip">{#each colours as c, k (k)}<i style:background={c}></i>{/each}</span>
							<span class="tname">{t.name}{#if t.picture}<Icon name="image" />{/if}</span>
						</button>
						{#if t.name !== 'gro theme'}<button class="btn ghost small icon" aria-label="Delete the theme {t.name}" title="Delete" onclick={() => deleteTheme(t)}><Icon name="x" /></button>{/if}
					</li>
				{/each}
			</ul>
		{/if}
		<form class="save-theme" onsubmit={saveTheme}>
			<input class="input" aria-label="Theme name" placeholder="Name this look" maxlength="40" bind:value={themeName} />
			<button class="btn small" disabled={!themeName.trim()}>Save as theme</button>
		</form>
		{#if themeNote}<p class="note" role="status">{themeNote}</p>{/if}
	</section>
	<section class="card">
		<h3>Colours</h3>
		<div class="caption">Palette</div>
		<!-- Each palette a card like a theme's (owner, 2026-11-18): its colours as a strip, its name under. -->
		<!-- gro's own a whole row, never deleted; the others deleted with × (hidden for every dashboard). -->
		<ul class="themes" aria-label="Palettes">
			{#each Object.entries(PALETTES).filter(([name]) => !hidden.includes(name)) as [name, colours] (name)}
				<li class:wide={name === 'gro'}>
					<button class="theme" aria-pressed={!look.custom && look.palette === name} onclick={() => onlook({ palette: name, custom: undefined })}>
						<span class="strip">{#each colours as c, i (i)}<i style:background={c}></i>{/each}</span>
						<span class="tname">{name}</span>
					</button>
					{#if name !== 'gro'}<button class="btn ghost small icon" aria-label="Delete the palette {name}" title="Delete" onclick={() => deletePalette(name)}><Icon name="x" /></button>{/if}
				</li>
			{/each}
		</ul>
		{#if hidden.length}<button class="btn ghost small back" onclick={bringBack}>Bring back deleted palettes ({hidden.length})</button>{/if}
		<div class="caption">Own palette{#if look.custom}{' '}<span class="value">(in use)</span>{/if}</div>
		<div class="seg" role="group" aria-label="Accent pairs">
			<button aria-pressed={!threePairs} onclick={() => onlook({ custom: toOnePair(own) })}>One pair</button>
			<button aria-pressed={threePairs} onclick={() => onlook({ custom: toPairs(own) })}>Three pairs</button>
		</div>
		<div class="own">
			{#each ownGroups as [name, at] (name)}
				<div class="part">
					<span class="beads">{#each at as i (i)}<input type="color" use:picker aria-label="{name}{at.length > 1 ? (i === at[0] ? ', first' : ', second') : ''}" value={own[i]} onchange={(e) => setOwnColour(i, e.currentTarget.value)} />{/each}</span>{name}
				</div>
			{/each}
		</div>
		<!-- Accents hard to see (owner, 2026-11-05): gro uses the colour chosen wherever it shows at all, and warns here,
		     right under the colours, where it is faint (under 3:1, the usual minimum for rings and highlights). -->
		{#each faintAccents as line (line)}
			<Warning>{line}</Warning>
		{/each}
		<div class="line"><span class="caption">Accent</span>
			<div class="seg" role="group" aria-label="Accent">
				{#each ACCENTS as a (a)}<button aria-pressed={look.accent === a} onclick={() => onlook({ accent: a })}>{a[0]!.toUpperCase() + a.slice(1)}</button>{/each}
			</div>
		</div>
		<!-- Three pairs: which pair each module takes (owner, 2026-11-18); greyed out with one pair. -->
		<div class="line" class:off={!threePairs}><span class="caption">Pairs<small>{look.pairs === 'turns' ? 'Each module takes the next pair, round and round.' : 'Time and the day, your own things, and the machine each have a pair.'}</small></span>
			<div class="seg nowrap" role="group" aria-label="Pairs">
				{#each [['kind', 'By kind'], ['turns', 'In turns']] as const as [p, label] (p)}<button aria-pressed={look.pairs === p} disabled={!threePairs} onclick={() => onlook({ pairs: p })}>{label}</button>{/each}
			</div>
		</div>
		<div class="line"><span class="caption">Readability<small>{LEVELS[look.readability ?? 'help'][1]}</small></span>
			<div class="seg nowrap" role="group" aria-label="Readability">
				{#each READABILITY as r (r)}<button aria-pressed={(look.readability ?? 'help') === r} onclick={() => onlook({ readability: r })}>{LEVELS[r][0]}</button>{/each}
			</div>
		</div>
	</section>
	<section class="card">
		<h3>Background</h3>
		<!-- A picture behind the dashboard instead of the plain Base colour (owner's call, 2026-10-01). -->
		<div class="line"><span class="caption">Background picture<small>{look.picture ? 'In use, behind everything' : 'None: the plain Base colour'}</small></span>
			<span class="with-colour">
				<button class="btn small" onclick={() => pictureFile?.click()}>Choose file</button>
				{#if look.picture}<button class="btn ghost small icon" onclick={removePicture} aria-label="Delete background picture" title="Delete the picture"><Icon name="trash" /></button>{/if}
			</span>
		</div>
		<input type="file" accept="image/*" hidden aria-label="Background picture file" bind:this={pictureFile} onchange={(e) => { const f = e.currentTarget.files?.[0]; if (f) pictureFromFile(f); e.currentTarget.value = ''; }} />
		<form class="saved" onsubmit={pictureFromUrl}>
			<input class="input" aria-label="Background picture address" placeholder="Or a picture's web address (https://…)" bind:value={pictureUrl} />
			<button class="btn" disabled={!pictureUrl.trim()}>Get</button>
		</form>
		{#if pictureNote}<p class="note" role="status">{pictureNote}</p>{/if}
		<div class="line" class:off={!look.picture}><span class="caption">Dim <span class="value">{look.pictureDim}%</span><small>The Base colour over the picture</small></span>
			<input class="slider" type="range" min="0" max="90" step="5" aria-label="Dim" disabled={!look.picture} value={look.pictureDim} oninput={(e) => onlook({ pictureDim: +e.currentTarget.value })} />
		</div>
		<label class="switch"><input type="checkbox" checked={look.dots} onchange={(e) => onlook({ dots: e.currentTarget.checked })} /><span class="track"></span>Grid dots</label>
	</section>
	<section class="card">
		<h3>Text</h3>
		<label class="line"><span class="caption">Font</span>
			<select class="input" value={look.font} onchange={(e) => onlook({ font: e.currentTarget.value })}>
				{#each Object.keys(FONTS) as f (f)}<option>{f}</option>{/each}
			</select>
		</label>
		<div class="line"><span class="caption">Text size <span class="value">{look.text}%</span></span>
			<input class="slider" type="range" min="80" max="150" step="5" aria-label="Text size" value={look.text} oninput={(e) => onlook({ text: +e.currentTarget.value })} />
		</div>
	</section>
	<section class="card">
		<h3>Tiles</h3>
		<div class="line"><span class="caption">Corners <span class="value">{look.corners}px</span></span>
			<input class="slider" type="range" min="0" max="40" step="1" aria-label="Corners" value={look.corners} oninput={(e) => onlook({ corners: +e.currentTarget.value })} />
		</div>
		<div class="line"><span class="caption">Depth Shadow</span>
			<div class="seg" role="group" aria-label="Depth Shadow">
				{#each DEPTHS as d (d)}<button aria-pressed={look.depth === d} onclick={() => onlook({ depth: d })}>{d[0]!.toUpperCase() + d.slice(1)}</button>{/each}
			</div>
		</div>
		<div class="line"><span class="caption">Gap <span class="value">{look.gap}px</span><small>Space between tiles, in folders too</small></span>
			<input class="slider" type="range" min="0" max="20" step="1" aria-label="Gap" value={look.gap} oninput={(e) => onlook({ gap: +e.currentTarget.value })} />
		</div>
		<div class="line"><span class="caption">Inner space <span class="value">{look.space}px</span></span>
			<input class="slider" type="range" min="0" max="40" step="1" aria-label="Inner space" value={look.space} oninput={(e) => onlook({ space: +e.currentTarget.value })} />
		</div>
		<div class="line"><span class="caption">Border <span class="value">{look.border}px</span></span>
			<span class="with-colour">
				<input class="slider" type="range" min="0" max="10" step="1" aria-label="Border" value={look.border} oninput={(e) => onlook({ border: +e.currentTarget.value })} />
				<input type="color" use:picker aria-label="Border colour" value={look.borderColour === 'auto' ? tileLook(look, DEFAULT_MODULE_LOOK).edge : look.borderColour} onchange={(e) => onlook({ borderColour: e.currentTarget.value })} />
			</span>
		</div>
		<div class="line"><span class="caption">Hover</span>
			<div class="seg" role="group" aria-label="Hover">
				{#each HOVERS as h (h)}<button aria-pressed={look.hover === h} onclick={() => onlook({ hover: h })}>{h[0]!.toUpperCase() + h.slice(1)}</button>{/each}
			</div>
		</div>
		<label class="switch"><input type="checkbox" checked={look.groupSnap} onchange={(e) => onlook({ groupSnap: e.currentTarget.checked })} /><span class="track"></span><span>Group snap<small>Rest a module on another's edge to join them</small></span></label>
		<label class="switch"><input type="checkbox" checked={look.statusDots} onchange={(e) => onlook({ statusDots: e.currentTarget.checked })} /><span class="track"></span><span>Status dots<small>On a bookmark you point at: green when it answers, red when not</small></span></label>
		<div class="line"><span class="caption">Solid <span class="value">{look.solid}%</span></span>
			<input class="slider" type="range" min="0" max="100" step="5" aria-label="Solid" value={look.solid} oninput={(e) => onlook({ solid: +e.currentTarget.value })} />
		</div>
	</section>
	<!-- Folders (owner, 2026-10-21): every folder on this dashboard, a hidden one (no tile) marked; open one, or give
	     it its tile back. -->
	{#if folderList.length}
		<section class="card" aria-label="Folders">
			<h3>Folders</h3>
			<ul class="folders">
				{#each folderList as f (f.path.join('/'))}
					<li>
						<span class="fname">{f.name}</span>
						<button class="btn small ghost" onclick={() => app?.openWindow(`folder:${dashboard?.id ?? 'home'}:${f.path.join('/')}`)}>Open</button>
						<label class="switch"><input type="checkbox" aria-label="{f.name} on the dashboard" checked={!f.hidden} onchange={(e) => app?.setFolderShown(f.path, e.currentTarget.checked)} /><span class="track"></span>{f.hidden ? 'Hidden' : 'Visible'}</label>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	</div>

	<div class="stack">
	{#snippet addr(a: string)}<button class="addr" title="Copy" onclick={async () => (await copyText(a)) && ((copiedAddr = a), setTimeout(() => copiedAddr === a && (copiedAddr = ''), 1500))}><code>{a}</code><Icon name={copiedAddr === a ? 'check' : 'copy'} /></button>{/snippet}
	<!-- The browser extension (owner's call): right-click a page, or its toolbar button, to save it to gro. -->
	<section class="card">
		<h3>Browser</h3>
		<p class="note">Save the page you are on to gro: right-click it and choose <strong>gro bookmark</strong>, or use the extension's button in the toolbar. Either way you pick the dashboard or one of your folders.</p>
		<a class="btn primary" href="/api/extension?origin={encodeURIComponent(location.origin)}" download>Download extension</a>
		<!-- Steps in plain words, the addresses as buttons that copy them (owner, 2026-11-23: capitals were hard to read;
		     a browser will not open its own brave:// pages from a link). -->
		<ol class="steps">
			<li>Unzip the downloaded file.</li>
			<li>Paste {@render addr('brave://extensions')} into the address bar and turn on <strong>Developer mode</strong> (top right).</li>
			<li>Click <strong>Load unpacked</strong> and choose the unzipped <code>gro-extension</code> folder.</li>
		</ol>
		<p class="note">It already knows this gro's address. If gro moves (to your home server), download it again and repeat.</p>
		<!-- gro in every new tab (TODO 10): Brave's own settings do it, no extension needed. -->
		<div class="caption">gro in every new tab</div>
		<ol class="steps">
			<li>Paste {@render addr('brave://settings/appearance')} into the address bar, turn on <strong>Show home button</strong> and give it this address: {@render addr(location.origin)}</li>
			<li>Paste {@render addr('brave://settings/newTab')} and set <strong>New tab page shows</strong> to <strong>Homepage</strong>.</li>
		</ol>
	</section>


	<section class="card">
		<h3>Connections</h3>
		<p class="note">Your own services, on the home network or through Tailscale, and free services with a key (OMDb and TMDB for Movies). gro keeps their keys on its own server; a module picks one in Edit.</p>
		{#if connections.length}
			<ul class="conns" aria-label="Connections">
				{#each connections as c (c.id)}
					<li>
						<span class="caption">{c.name}<small>{KINDS[c.kind].name} · {c.url}</small></span>
						<button class="btn ghost small icon" onclick={() => ((conn = { id: c.id, kind: c.kind, name: c.name, url: c.url, secret: '' }), (connNote = ''))} aria-label="Edit {c.name}" title="Edit"><Icon name="pencil" /></button>
						<button class="btn ghost small icon" onclick={() => removeConn(c)} aria-label="Delete {c.name}" title="Delete"><Icon name="trash" /></button>
					</li>
				{/each}
			</ul>
		{/if}
		<form class="conn" onsubmit={saveConn} aria-label={editing ? `Edit ${editing.name}` : 'Add a connection'}>
			<label class="line"><span class="caption">Kind</span>
				<select class="input" bind:value={conn.kind} onchange={() => (conn.url = fixedAddress(conn.kind) || ((Object.keys(KINDS) as Kind[]).some((k) => fixedAddress(k) === conn.url) ? '' : conn.url))}>
					{#each Object.entries(KINDS) as [k, v] (k)}<option value={k}>{v.name}</option>{/each}
				</select>
			</label>
			<label class="line"><span class="caption">Name</span><input class="input" placeholder={KINDS[conn.kind].name} bind:value={conn.name} /></label>
			<label class="line"><span class="caption">Address</span><input class="input" placeholder={KINDS[conn.kind].address} bind:value={conn.url} disabled={!!fixedAddress(conn.kind)} autocomplete="off" spellcheck="false" /></label>
			<label class="line"><span class="caption">Key<small>{KINDS[conn.kind].secret}</small></span><input class="input" type="password" placeholder={editing?.hasSecret ? 'Unchanged' : ''} bind:value={conn.secret} autocomplete="new-password" /></label>
			<div class="row">
				{#if editing}<button type="button" class="btn ghost small" onclick={() => ((conn = blank()), (connNote = ''))}>Cancel</button>{/if}
				<button type="button" class="btn small" disabled={connBusy || !conn.url.trim()} onclick={testConn}>Test</button>
				<button class="btn primary small" disabled={connBusy || !conn.url.trim()}>{editing ? 'Save' : 'Add'}</button>
			</div>
			{#if connNote}<p class="note" role="status">{connNote}</p>{/if}
		</form>
	</section>

	<section class="card">
		<h3>Snapshots</h3>
		<div class="line"><span class="caption">Automatic<small>Keeps the last 7; yours are never removed</small></span>
			<div class="seg" role="group" aria-label="Automatic snapshots">
				{#each [['off', 'Off'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']] as const as [v, l] (v)}<button aria-pressed={autoSnapshots === v} onclick={() => onauto(v)}>{l}</button>{/each}
			</div>
		</div>
		<form onsubmit={snapshot}>
			<input class="input" aria-label="Snapshot name" bind:value={snapName} />
			<button class="btn primary">Snapshot this dashboard</button>
		</form>
		{#if note}<p class="note" role="status">{note}</p>{/if}
		{#if snapshots.length}
			<ul aria-label="Earlier snapshots">
				{#each snapshots.slice(0, showing) as s (s.id)}
					<li>
						{#if renaming === s.id}
							<!-- svelte-ignore a11y_autofocus -->
							<input
								class="input"
								aria-label="New name for {s.name}"
								value={s.name}
								autofocus
								onkeydown={(e) => {
									if (e.key === 'Enter') rename(s, e.currentTarget.value);
									if (e.key === 'Escape') (e.stopPropagation(), (renaming = null)); // cancel, keep the window open
								}}
								onblur={(e) => renaming === s.id && rename(s, e.currentTarget.value)}
							/>
						{:else}
							<button class="restore" onclick={() => restore(s)} title="Restore this snapshot">
								<Icon name="restore" />
								<span class="name caption">{s.name}<small>{new Date(s.createdAt).toLocaleString()}</small></span>
							</button>
							<button class="btn ghost small icon" onclick={() => (renaming = s.id)} aria-label="Rename {s.name}" title="Rename"><Icon name="pencil" /></button>
							<button class="btn ghost small icon" onclick={() => remove(s)} aria-label="Delete {s.name}" title="Delete"><Icon name="trash" /></button>
						{/if}
					</li>
				{/each}
			</ul>
			{#if snapshots.length > showing}
				<button class="btn more" onclick={() => (showing += 5)}><Icon name="down" />Load more<small>{snapshots.length - showing} more</small></button>
			{/if}
		{:else}
			<p class="note">No snapshots yet.</p>
		{/if}
		<!-- Export and import (owner's call, 2026-10-01): one file to keep somewhere else. -->
		<div class="line"><span class="caption">Backup file<small>Everything, every dashboard and its snapshots, and your Connections' keys: keep it private, never in a public repo or shared folder</small></span>
			<span class="with-colour">
				<a class="btn small" href="/api/backup" download>Export</a>
				<button class="btn small" onclick={() => importFile?.click()}>Import</button>
			</span>
		</div>
		<input type="file" accept="application/json,.json" hidden aria-label="Backup file to import" bind:this={importFile} onchange={(e) => { const f = e.currentTarget.files?.[0]; if (f) importBackup(f); e.currentTarget.value = ''; }} />
	</section>
	<!-- Phone (owner, 2026-11-23): what a phone shows, in what order; last on the right (owner). -->
	{#if phoneRows.length}
		<section class="card" aria-label="Phone">
			<h3>Phone</h3>
			<p class="note">A phone shows these one under another, in this order, each as wide as the screen; small ones three to a row. Drag a line by its dots to move it.</p>
			<ul class="folders">
				{#each phoneRows as r (r.key)}
					{@const name = rowName(r)}
					<li class="phone-line" class:lifted={r.key === lifted} animate:flip={{ duration: 150 }}>
						<div class="phone-row">
							<button class="grip" aria-label="Move {name}" onpointerdown={(e) => grab(e, r)} onkeydown={(e) => nudgeRow(e, r)}><Icon name="grip" /></button>
							<Icon name={r.bunch ? BUNCH[r.bunch].icon : unitIcon(r.units[0]!)} />
							{#if r.bunch}
								<button class="fname open-bunch" aria-expanded={!!opened[r.key]} onclick={() => (opened[r.key] = !opened[r.key])}>{name} <small>{r.units.filter((u) => u.shown).length} of {r.units.length}</small><span class="chev" class:up={opened[r.key]}><Icon name="chevron" /></span></button>
							{:else}
								<span class="fname">{name}</span>
							{/if}
							<label class="switch"><input type="checkbox" aria-label="{name} on a phone" checked={r.units.some((u) => u.shown)} onchange={(e) => switchUnits(r.units, e.currentTarget.checked)} /><span class="track"></span></label>
						</div>
						{#if r.bunch && opened[r.key]}
							<ul class="folders inside">
								{#each r.units as u (u.ids[0])}
									<li>
										<span class="fname">{unitName(u)}</span>
										<label class="switch"><input type="checkbox" aria-label="{unitName(u)} on a phone" checked={u.shown} onchange={(e) => switchUnits([u], e.currentTarget.checked)} /><span class="track"></span></label>
									</li>
								{/each}
							</ul>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	<button class="btn ghost small about-btn" aria-expanded={about} onclick={() => (about = !about)}><Icon name="info" />About</button>
	{#if about}
		<section class="card about">
			<h3>gro <small>{version}</small></h3>
			<div class="update">
				<button class="btn small" disabled={update?.state === 'checking'} onclick={checkUpdate}><Icon name="download" />{update?.state === 'checking' ? 'Checking…' : 'Check for update'}</button>
				{#if update?.state === 'current'}<span class="note">This is the newest gro.</span>
				{:else if update?.state === 'none'}<span class="note">No releases yet.</span>
				{:else if update?.state === 'error'}<span class="note">GitHub could not be reached. Try again later.</span>{/if}
			</div>
			{#if update?.state === 'new'}
				<div class="newer">
					<p><b>Version {update.release.version} is out.</b> <a href={update.release.url} target="_blank" rel="noreferrer">What changed</a></p>
					{#if update.release.notes}<p class="note notes">{update.release.notes}</p>{/if}
					<p class="note">First export a backup file (Snapshots → Export). Then, in gro's folder on the computer gro runs on:</p>
					<pre>{UPDATE_LINES}</pre>
					<button class="btn small" onclick={() => copyText(UPDATE_LINES)}><Icon name="copy" />Copy</button>
				</div>
			{/if}
			<p class="note">Swedish for "grow". A self-hosted, local-first dashboard where everything is a module.</p>
			<!-- The source, for everyone who uses it over a network (AGPL section 13). -->
			<p class="note">Free and open source under the <a href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noreferrer">GNU AGPL 3.0</a>. Source code: <a href="https://github.com/friction888/gro" target="_blank" rel="noreferrer">github.com/friction888/gro</a>.</p>
			<p class="note">Made with free work by others, thank you: icons from <a href="https://lucide.dev" target="_blank" rel="noreferrer">Lucide</a>, <a href="https://phosphoricons.com" target="_blank" rel="noreferrer">Phosphor</a>, <a href="https://simpleicons.org" target="_blank" rel="noreferrer">Simple Icons</a> and <a href="https://dashboardicons.com" target="_blank" rel="noreferrer">Dashboard Icons</a>; fonts through <a href="https://fontsource.org" target="_blank" rel="noreferrer">Fontsource</a>; weather from <a href="https://open-meteo.com" target="_blank" rel="noreferrer">Open-Meteo</a>; the public address from <a href="https://ipwho.is" target="_blank" rel="noreferrer">ipwho.is</a>; news searched on <a href="https://news.google.com" target="_blank" rel="noreferrer">Google News</a>; calendars read with <a href="https://github.com/kewisch/ical.js" target="_blank" rel="noreferrer">ical.js</a>; movies from <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">TMDB</a> (this product uses the TMDB API but is not endorsed or certified by TMDB), where to watch from <a href="https://www.justwatch.com" target="_blank" rel="noreferrer">JustWatch</a>, scores from <a href="https://www.omdbapi.com" target="_blank" rel="noreferrer">OMDb</a>; articles from <a href="https://www.wikipedia.org" target="_blank" rel="noreferrer">Wikipedia</a> (CC BY-SA). Licences come with each package.</p>
		</section>
	{/if}
	</div>
</div>

<style>
	.folders {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 6px;
	}





	.folders li {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0; /* a long name is cut short, never pushes the switch out of the card */
	}

	/* Phone's drag handle: a finger on it drags the line, never scrolls the window. */
	.grip {
		all: unset;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		cursor: grab;
		touch-action: none;
		color: var(--muted);
	}

	.grip:focus-visible {
		outline: 3px solid var(--focus);
	}

	.lifted {
		opacity: 0.6;
	}

	/* A Phone line: its own row, and under it a bunch's modules when opened. */
	.folders li.phone-line {
		display: block;
	}

	.phone-row {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
	}

	.open-bunch {
		all: unset;
		display: flex;
		align-items: center;
		gap: 6px;
		cursor: pointer;
	}

	.open-bunch:focus-visible {
		outline: 3px solid var(--focus);
	}

	.open-bunch small {
		color: var(--muted);
	}

	.chev {
		display: grid;
		transition: rotate 150ms;
	}

	.chev.up {
		rotate: 180deg;
	}

	.inside {
		margin: 6px 0 4px 66px; /* under the name: past the dots and the icon */
	}

		.fname {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* Two columns, like Modules: the look beside the snapshots; the cards' names on the left to jump to. */
	.body {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: 9rem minmax(0, 1fr) minmax(0, 1fr);
		align-items: start;
		gap: 12px 32px;
		padding: 16px;
		overflow-y: auto;
		font-size: calc(15px * var(--text-scale, 1));
	}

	.toc {
		position: sticky;
		top: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.go {
		all: unset;
		padding: 6px 10px;
		border-radius: var(--radius-sm);
		color: var(--page-muted);
		cursor: pointer;
	}

	.go:hover,
	.go:focus-visible {
		background: var(--well);
		color: var(--text);
	}

	@media (max-width: 800px) {
		.body {
			grid-template-columns: 1fr;
		}

		/* A row of names above the cards, scrolling sideways. */
		.toc {
			z-index: 1;
			flex-direction: row;
			overflow-x: auto;
			scrollbar-width: none;
			margin: -16px -16px 0;
			padding: 8px 16px;
			background: var(--panel);
		}

		.go {
			flex: none;
		}
	}

	section {
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-width: 0;
	}

	h3 {
		font-size: calc(18px * var(--text-scale, 1));
	}

	.card > .btn {
		align-self: flex-start;
	}

	.steps {
		margin: 0;
		padding-left: 1.4em;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.steps li {
		display: list-item;
		padding: 0;
		background: none;
	}

	.steps {
		font-size: calc(13px * var(--text-scale, 1));
		line-height: 1.5;
	}

	/* An address to paste: a chip that copies it. */
	.addr {
		all: unset;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 1px 6px;
		border-radius: var(--radius-sm);
		background: var(--well);
		cursor: pointer;
		vertical-align: baseline;
	}

	.addr:hover,
	.addr:focus-visible {
		outline: 2px solid var(--focus);
	}

	.addr code {
		background: none;
		padding: 0;
	}

	.addr :global(svg.i) {
		width: 12px;
		height: 12px;
		opacity: 0.7;
	}

	.stack {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
	}

	.with-colour {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.caption {
		margin: 0;
	}

	.about-btn {
		align-self: flex-start;
	}

	.about a {
		color: var(--text);
	}

	.update {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 10px;
	}

	.newer {
		display: grid;
		justify-items: start;
		gap: 8px;
		padding: 12px;
		border-radius: 10px;
		background: var(--well);
	}

	.newer p {
		margin: 0;
	}

	.notes {
		white-space: pre-wrap;
		max-height: 12em;
		overflow: auto;
	}

	.newer pre {
		margin: 0;
		font-family: 'JetBrains Mono', monospace;
		font-size: calc(12px * var(--text-scale, 1));
	}

	.about h3 small {
		font-size: calc(12px * var(--text-scale, 1));
		font-weight: 400;
		color: var(--page-muted);
	}

	.line.off {
		opacity: 0.45;
	}

	.line {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	.line select {
		width: 160px;
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	/* Palette swatches: the five colours side by side. */
	.own {
		display: flex;
		gap: 6px;
	}

	/* Readability's choices on one line each, beside their caption. */
	.seg.nowrap {
		flex: none;
	}

	.seg.nowrap button {
		white-space: nowrap;
	}

	.own .part {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 3px;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	/* A pair's two colours side by side, under one name. */
	.beads {
		display: flex;
		gap: 4px;
	}

	.own input {
		box-shadow: var(--bead);
		width: 30px;
		height: 30px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		cursor: pointer;
	}

	/* One width for every slider, so they line up whatever the caption beside them says. */

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	li {
		display: flex;
		align-items: center;
		gap: 2px;
	}

	li .restore {
		all: unset;
		display: flex;
		align-items: center;
		gap: 8px;
		flex: 1;
		min-width: 0;
		padding: 6px 8px;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}

	li .restore:hover,
	li .restore:focus-visible {
		background: color-mix(in srgb, var(--text) 8%, transparent);
	}

	.restore .name {
		display: flex;
		flex-direction: column;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	small,
	.note {
		color: var(--page-muted);
		font-size: calc(11px * var(--text-scale, 1));
	}

	.note {
		margin: 6px 0 0;
	}

	/* Connections: one row each, its name and where it is, Edit and Delete at the end. */
	.conns {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.conns li {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 6px 8px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}

	.conns .caption {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.conn {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.conn .line .input {
		width: 220px;
	}

	.conn .row {
		display: flex;
		justify-content: flex-end;
		gap: 6px;
	}

	.save-theme {
		display: flex;
		flex-direction: row;
		align-items: center;
		gap: 8px;
	}

	.save-theme .btn {
		flex: none;
	}

	/* Themes: each a chip with its five colours and its name; the one this dashboard wears ringed. */
	.themes {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 8px;
	}

	.themes li {
		display: flex;
		align-items: center;
		gap: 2px;
		border-radius: var(--radius-sm);
		background: var(--well);
	}

	.theme {
		all: unset;
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 6px;
		padding: 8px;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}

	.theme:hover,
	.theme:focus-visible {
		background: color-mix(in srgb, var(--accent) 12%, transparent);
	}

	.theme[aria-pressed='true'] {
		box-shadow: 0 0 0 2px var(--accent);
	}

	/* No rim or shadow: it drew a thin line under the colours (owner, 2026-11-18). */
	.strip {
		display: flex;
		height: 18px;
		border-radius: 4px;
		overflow: hidden;
	}

	.themes li.wide {
		grid-column: 1 / -1;
	}

	.back {
		align-self: flex-start;
	}

	.strip i {
		flex: 1;
	}

	.tname {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: calc(13px * var(--text-scale, 1));
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.tname :global(.i) {
		width: 13px;
		height: 13px;
		opacity: 0.7;
	}

	/* A full button under the list (owner, 2026-10-27: the ghost one hardly showed). */
	.more {
		width: 100%;
		justify-content: center;
		gap: 0.5em;
	}

	.more small {
		opacity: 0.7;
	}
</style>
