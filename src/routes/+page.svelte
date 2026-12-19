<script lang="ts" module>
	import Warning from '#lib/Warning.svelte';
	import { send } from '#lib/send.js';
	import { findShortcut } from '#lib/shortcuts.js';
	import { sizing } from '#lib/sizing.svelte.js';
	import type { DashboardInfo } from '#lib/app.js';
	import type { Dashboard as Stored } from '#lib/schema.js';
	// Switching dashboards with an animation: going from "/" to "/d/<id>" makes a new page, so what tells the
	// animation that the new dashboard is on screen lives here, shared by both.
	let landed: (() => void) | null = null;
	// The dashboards' names (and icons, colours), kept so the Dashboards tile shows them at once.
	let known: DashboardInfo[] = [];
	// Dashboards already seen or fetched in the background, so a switch shows the next one at once (owner,
	// 2026-10-12: switching took too long). Each is fetched fresh again behind it.
	const cache = new Map<string, Stored>();
	/** A key pressed while writing (a field, a list, editable text): the page's own keys stay out of it. */
	const typingIn = (e: Event) => (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
</script>

<script lang="ts">
	import { ask } from '#lib/ask.svelte.js';
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import BoardView from '#lib/BoardView.svelte';
	import Icon from '#lib/Icon.svelte';
	import { applyLook, DEFAULT_LOOK, FONTS, type Look } from '#lib/theme.js';
	import { DEFAULT_MODULE_LOOK, type ModuleLook } from '#lib/schema.js';
	import { addModule, hideModule, showModule, boardAt, bring, canNest, detach, duplicate, editGroup, FOLDER_ROW, MAX_DEPTH, ungroup, findModule, intoFolder, merge, moveOut, placementsAt, removeModule, updateModule, writeAt, moduleConfig, folderConfig, switching, type Board, type Bp } from '#lib/board.js';
	import { breakpointFor, clamp, collisions, dropIntent, FOLDER_DWELL, freeSpot, GROUP_DWELL, mergeGroup, ROW_UNITS } from '#lib/layout.js';
	import type { Intent } from '#lib/Grid.svelte';
	import { kindName, type ModuleConfig } from '#lib/modules/index.js';
	import Editor from '#lib/modules/Editor.svelte';
	import GroupEditor from '#lib/GroupEditor.svelte';
	import ForeignFolder from '#lib/ForeignFolder.svelte';
	import { setApp } from '#lib/app.js';
	import Modal from '#lib/Modal.svelte';
	import Settings from '#lib/Settings.svelte';
	import { zoom } from '#lib/zoom.js';
	import { isPicture, paperLook, safeUrl, template, type Values } from '#lib/modules/simple.js';
	import { linkPiece } from '#lib/modules/pinboard.js';
	import { paperAll, notOwn, textFits, type Dash } from '#lib/saving.js';
	import type { OwnModule } from '#lib/modules/own.js';
	import { keepPicture } from '#lib/pictures.js';
	import type { Dashboard, Group, Module, Placement } from '#lib/schema.js';

	// The dashboard is loaded from the server and saved back shortly after every change. Several dashboards
	// (owner, 2026-10-12): "/" shows Home, "/d/<id>" another; the Dashboards tile, the menu and Alt+1… switch.
	const dashId = $derived(page.url.searchParams.get('d') || 'home');
	let dash = $state<Dashboard | null>(null);
	let saveError = $state('');
	const board: Board = $derived(dash ? { modules: dash.modules, layouts: dash.layouts, groups: dash.groups } : { modules: [], layouts: { lg: [], md: [], sm: [], xl: [] }, groups: [] });
	const goo = $derived(dash?.settings.goo ?? 20);
	// The look (docs/DECISIONS.md, Design): applied to the page, and kept in this browser so the next visit
	// starts in the right colours before the dashboard has loaded.
	const look = $derived(dash?.settings.look ?? DEFAULT_LOOK);
	$effect(() => {
		if (dash) applyLook(look, dash.id);
		try {
			if (dash) localStorage.setItem(dash.id === 'home' ? 'gro-look' : `gro-look:${dash.id}`, JSON.stringify(look));
		} catch {
			// storage blocked: the look still applies, it just is not remembered
		}
	});

	// The dashboard the address names ("/?d=<id>"): shown at once when already kept, and fetched fresh behind it;
	// the undo steps belong to the dashboard they were made on.
	const show = (d: Dashboard) => {
		if (dash?.id !== d.id) forgetSteps();
		dash = d;
		saveError = '';
		tick().then(() => (landed?.(), (landed = null))); // a switch's animation can show it now
	};
	$effect(() => {
		const id = dashId;
		const kept = cache.get(id);
		if (kept && dash?.id !== id) show(kept);
		(async () => {
			const res = await fetch(`/api/dashboard?d=${encodeURIComponent(id)}`).catch(() => null);
			if (id !== dashId) return;
			if (res?.ok) {
				const fresh: Dashboard = await res.json();
				cache.set(id, fresh);
				// Behind a kept copy: only when it changed elsewhere and nothing here is waiting to be saved.
				if (dash?.id !== id || (!saveTimer && JSON.stringify(fresh) !== JSON.stringify(dash))) show(fresh);
				prefetch();
			} else if (res?.status === 404) return void goto('/', { replace: true }); // a deleted dashboard: Home
			else saveError = `Could not load the dashboard (${res?.status ?? 'no answer'}).`;
		})();
	});
	/** As many dashboards as `count`: empty ones added ("Dashboard 3", with this one's look), or the last ones deleted
	 * after asking (never Home). */
	/** The dashboards as set in a Dashboards tile's Edit (owner, 2026-10-19): new ones made (with this dashboard's
	 * look), names, icons and colours changed, and the ones marked deleted gone, asked first (never Home). */
	async function applyDashes(dashes: Dash[]) {
		const json = (r: Response | null) => (r?.ok ? r.json() : null);
		const patch = (id: string, d: { name: string; icon: string; colour: string; show?: string }) =>
			fetch('/api/dashboards', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, name: d.name.trim() || 'Dashboard', icon: d.icon, colour: d.colour, show: d.show ?? '' }) }).catch(() => null).then(json);
		let list: DashboardInfo[] = dashList;
		for (const d of dashes.filter((x) => !x.gone)) {
			if (!d.id) {
				const made = await json(await fetch('/api/dashboards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: d.name.trim() || 'Dashboard', from: dashId }) }).catch(() => null));
				if (!made) break;
				cache.set(made.id, made);
				list = [...list, { id: made.id, name: made.name }];
				if (d.icon || d.colour || d.show) list = (await patch(made.id, d)) ?? list;
				continue;
			}
			const was = list.find((x) => x.id === d.id);
			if (was && (was.name !== d.name.trim() || (was.icon ?? '') !== d.icon || (was.colour ?? '') !== d.colour || (was.show ?? '') !== (d.show ?? ''))) list = (await patch(d.id, d)) ?? list;
		}
		setDashList(list);
		const going = dashes.filter((d) => d.gone && d.id && d.id !== 'home');
		if (!going.length || !(await ask(`Delete ${going.map((d) => `“${d.name}”`).join(', ')}?`, 'Their tiles, looks and snapshots go for good. Ctrl+Z does not bring them back.', 'Delete'))) return;
		for (const d of going) {
			const l = await json(await send(`/api/dashboards?id=${encodeURIComponent(d.id)}`, 'DELETE').catch(() => null));
			if (l) ((list = l), cache.delete(d.id));
		}
		setDashList(list);
		if (going.some((d) => d.id === dashId)) switchTo('home');
	}

	/** The dashboards not yet kept, fetched one after another while nothing else is going on. */
	let prefetching = false;
	async function prefetch() {
		if (prefetching) return;
		prefetching = true;
		for (const d of dashList) {
			if (cache.has(d.id)) continue;
			const res = await fetch(`/api/dashboard?d=${encodeURIComponent(d.id)}`).catch(() => null);
			if (res?.ok) cache.set(d.id, await res.json());
		}
		prefetching = false;
	}
	let dashList = $state<DashboardInfo[]>(known);
	const setDashList = (l: DashboardInfo[]) => ((dashList = l), (known = l));
	$effect(() => {
		void dashId;
		fetch('/api/dashboards').then((r) => (r.ok ? r.json() : null)).then((l) => l && setDashList(l)).catch(() => {});
	});
	/**
	 * Go to dashboard `id`: what is still to save is saved first, menus and folders close. Animated (owner's calls,
	 * 2026-10-12) as the Dashboards tile's Switching says, or `how.animation`: grow out of `how.from` (else where the
	 * pointer last pressed), slide in the dashboards' order, fade, tiles pop in, or none. Browsers' own page
	 * transitions (View Transitions); none where the browser lacks them or reduced motion is asked for.
	 */
	let lastPress: { x: number; y: number } | null = null;
	let lastTouch = false; // the last press was a finger: the module menu offers Resize (no resize dot to hover)
	let menuTouch = $state(false);
	const tileSwitching = () => switching(board.modules.map(moduleConfig).find((c) => c.simple?.template === 'dashboards'));
	/** Switching speed (owner, 2026-10-19; the Dashboards tile's Edit, 1 slow to 10 fast, 5 as before): how many times
	 * the animation's own length it takes. */
	const SPEEDS = [2.5, 2, 1.6, 1.25, 1, 0.8, 0.65, 0.5, 0.4, 0.3];
	async function switchTo(id: string, how: { animation?: string; speed?: number; from?: DOMRect; dashboard?: Dashboard } = {}) {
		if (id === dashId) return;
		if (how.dashboard) cache.set(id, how.dashboard); // a new dashboard, as gro's server made it
		const animation = how.animation ?? tileSwitching().animation;
		const slow = SPEEDS[Math.round(Math.min(10, Math.max(1, Number(how.speed ?? tileSwitching().speed) || 5))) - 1]!;
		const forward = dashList.findIndex((d) => d.id === id) > dashList.findIndex((d) => d.id === dashId);
		const at = how.from ? { x: how.from.x + how.from.width / 2, y: how.from.y + how.from.height / 2 } : (lastPress ?? { x: innerWidth / 2, y: innerHeight / 2 });
		menuOpen()?.hidePopover();
		if (folderModal?.isOpen()) await folderModal.close();
		if (saveTimer) await save();
		if (dash) cache.set(dash.id, $state.snapshot(dash) as Dashboard); // as it is now, for coming back
		const url = id === 'home' ? '/' : `/?d=${encodeURIComponent(id)}`;
		const still = animation === 'none' || matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (still || !document.startViewTransition) {
			await goto(url, { reset: false });
			return;
		}
		const root = document.documentElement;
		root.dataset.switch = animation === 'slide' ? (forward ? 'slide-next' : 'slide-back') : animation === 'pop' ? 'pop' : animation;
		root.style.setProperty('--switch-x', `${at.x}px`);
		root.style.setProperty('--switch-y', `${at.y}px`);
		root.style.setProperty('--switch-k', String(slow));
		const shown = new Promise<void>((done) => (landed = done));
		const t = document.startViewTransition(async () => {
			if (animation === 'pop') root.dataset.popping = ''; // after the old dashboard's picture is taken
			await goto(url, { reset: false });
			await Promise.race([shown, new Promise((r) => setTimeout(r, 3000))]);
		});
		await t.finished.catch(() => {});
		// Pop: the old dashboard faded out over an empty new one (its tiles hidden, see the styles); now the new
		// tiles come in one after another, with a little bounce.
		if (animation === 'pop') {
			const outside = <T extends Element>(els: NodeListOf<T>) => [...els].filter((el) => !el.closest('dialog'));
			const pop = (el: Element, i: number) =>
				el.animate([{ transform: 'scale(0.4)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)', opacity: 1 }], { duration: 320 * slow, delay: Math.min(i, 20) * 30 * slow, easing: 'ease-out', fill: 'backwards' });
			const tiles = outside(document.querySelectorAll<HTMLElement>('[data-module]'));
			// A tile is its content and its shape on the shape layer (a group's border too): they pop together.
			tiles.forEach((el, i) => {
				pop(el, i);
				for (const s of outside(document.querySelectorAll<SVGPathElement>(`.shapes path[data-shape="${CSS.escape(el.dataset.module ?? '')}"]`))) {
					s.style.transformBox = 'fill-box';
					s.style.transformOrigin = 'center';
					pop(s, i);
				}
			});
			for (const h of outside(document.querySelectorAll('.shapes path.halo'))) h.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 * slow, delay: Math.min(tiles.length, 20) * 30 * slow, fill: 'backwards' });
		}
		delete root.dataset.popping;
		delete root.dataset.switch;
	}

	// Your own modules (My modules, owner 2026-10-27), kept by gro's server: read at start and when coming back to the
	// tab; kept, imported and deleted through it (src/lib/server/mymodules.ts).
	let ownList = $state<OwnModule[]>([]);
	async function loadOwn() {
		const res = await fetch('/api/mymodules').catch(() => null);
		if (res?.ok) ownList = await res.json();
	}
	$effect(() => void loadOwn());
	async function keepOwn(m: OwnModule): Promise<OwnModule | null> {
		const res = await fetch('/api/mymodules', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ module: m }) }).catch(() => null);
		if (!res?.ok) return null;
		const kept: OwnModule = await res.json();
		ownList = [...ownList.filter((o) => o.id !== kept.id), kept];
		return kept;
	}
	/** A `.gro-module` file's text taken in (it runs sealed off); throws gro's reason when it is not one. */
	async function importOwn(text: string): Promise<OwnModule> {
		const res = await fetch('/api/mymodules', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ file: text }) }).catch(() => null);
		if (!res?.ok) throw new Error((await res?.json().catch(() => null))?.message ?? 'gro could not take that file.');
		const kept: OwnModule = await res.json();
		ownList = [...ownList, kept];
		return kept;
	}
	async function deleteOwn(id: string) {
		await send(`/api/mymodules?id=${encodeURIComponent(id)}`, 'DELETE').catch(() => null);
		ownList = ownList.filter((o) => o.id !== id);
	}

	// Coming back to this tab: pick up what changed meanwhile (a bookmark saved with the browser extension),
	// unless this page has a change of its own still to save or a window open.
	async function refresh() {
		void loadOwn();
		if (document.visibilityState !== 'visible' || saveTimer || modulesModal?.isOpen() || settingsModal?.isOpen()) return;
		const res = await fetch(`/api/dashboard?d=${encodeURIComponent(dashId)}`).catch(() => null);
		if (!res?.ok || saveTimer) return;
		const fresh = await res.json();
		if (JSON.stringify(fresh) === JSON.stringify(dash)) return;
		dash = fresh;
		forgetSteps(); // undoing past a bookmark saved from the browser would delete it
	}

	// Undo (Ctrl+Z) and redo (Ctrl+Shift+Z or Ctrl+Y) for the board: moving, deleting, grouping, editing.
	// Changes less than a second apart are one step (typing in a note; a Flow folder packing itself after a
	// change). The last 50 steps, on this page only. Settings (the look) are not part of it.
	const undos: Board[] = [], redos: Board[] = [];
	let lastChange = 0;
	function setBoard(b: Board, record = true) {
		if (record) {
			if (Date.now() - lastChange > 1000 && undos.push($state.snapshot(board)) > 50) undos.shift();
			lastChange = Date.now();
			redos.length = 0;
		}
		dash = { ...dash!, modules: b.modules, layouts: b.layouts, groups: b.groups };
		queueSave();
	}
	function step(from: Board[], to: Board[]) {
		const b = from.pop();
		if (!b) return;
		to.push($state.snapshot(board));
		lastChange = 0;
		menuOpen()?.hidePopover();
		// The open folder is gone in the board stepped to (undoing "put into a folder"): close it.
		try {
			boardAt(b, path);
		} catch {
			path = [];
			folderModal!.close();
		}
		setBoard(b, false);
	}
	const forgetSteps = () => ((undos.length = 0), (redos.length = 0));

	// ---- dashboard menu: right-click (or long press) on an empty area ----
	// Two copies of the menu: one on the page, one inside the folder window (a modal window makes
	// everything outside it unclickable). `menuEl()` is whichever applies right now.
	let pageMenu: HTMLElement;
	let folderMenu = $state<HTMLElement>();
	const menuEl = () => (folderModal?.isOpen() && folderMenu ? folderMenu : pageMenu);
	const menuOpen = () => [pageMenu, folderMenu].find((m) => m?.matches(':popover-open'));
	let menuAt = $state({ x: 0, y: 0 });
	/** Where the menu was opened, as it came in: "New module" puts the module there. */
	let menuPoint = { x: 0, y: 0 };

	// The menu is for the dashboard (null) or for one module, found by id on the board at `path`.
	let menuFor = $state<{ id: string; path: string[] } | null>(null);
	const menuModule = $derived(menuFor ? findModule(board, menuFor.id) : undefined);

	// Keyboard (2026-10-27): a menu takes the focus on its first item; closed, the focus goes back where it was.
	let menuReturn: HTMLElement | null = null;
	function menuClosed(e: Event) {
		if ((e as ToggleEvent).newState !== 'closed' || !menuReturn) return;
		if ((e.currentTarget as HTMLElement).contains(document.activeElement) || document.activeElement === document.body) menuReturn.focus({ preventScroll: true });
		menuReturn = null;
	}
	function place(x: number, y: number) {
		menuPoint = { x, y };
		menuAt = { x: Math.min(x, innerWidth - 280), y };
		menuReturn = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
		menuEl().showPopover();
		tick().then(() => menuEl().querySelector<HTMLElement>('button.item')?.focus({ preventScroll: true }));
		const h = menuEl().getBoundingClientRect().height;
		menuAt = { x: menuAt.x, y: Math.max(8, Math.min(y, innerHeight - h - 8)) };
	}

	function openModuleMenu(path: string[], id: string, x: number, y: number) {
		menuFor = { id, path };
		menuTouch = lastTouch;
		sendAs = null;
		place(x, y);
	}

	// Move to / Duplicate to another dashboard (owner, 2026-10-18): the module, or in a group the whole group, in the
	// menu's second step (the other dashboards). The other dashboard is read fresh, the module added (bring, in its
	// shape), saved, and only then (Move) taken away here; Ctrl+Z brings it back here, the copy there stays.
	let sendAs = $state<{ move: boolean; group: boolean } | null>(null);
	const others = $derived(dashList.filter((d) => d.id !== dashId));
	let sent = $state('');
	let sentTimer: ReturnType<typeof setTimeout> | undefined;
	async function sendTo(target: DashboardInfo) {
		const { id, path } = menuFor!, how = sendAs!;
		menuOpen()?.hidePopover();
		sendAs = null;
		const from = boardAt(board, path);
		const ids = how.group ? (from.groups.find((g) => g.memberIds.includes(id))?.memberIds ?? [id]) : [id];
		const failed = (why: string) => void (saveError = `Not ${how.move ? 'moved' : 'duplicated'} to ${target.name}: ${why}`);
		const res = await fetch(`/api/dashboard?d=${encodeURIComponent(target.id)}`).catch(() => null);
		if (!res?.ok) return failed('it could not be read.');
		const there: Dashboard = await res.json();
		const put = await fetch('/api/dashboard', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...there, ...bring(there, from, ids) }) }).catch(() => null);
		if (!put?.ok) return failed('it could not be saved.');
		cache.set(target.id, await put.json());
		if (how.move) setBoard(writeAt(board, path, ids.reduce(removeModule, from)));
		const what = ids.length > 1 ? 'Group' : 'Module';
		sent = `${what} ${how.move ? 'moved' : 'duplicated'} to ${target.name}`;
		clearTimeout(sentTimer);
		sentTimer = setTimeout(() => (sent = ''), 2500);
	}

	/** Duplicate: a copy right beside it, in the same board (dashboard or folder). */
	function duplicateFromMenu() {
		const { id, path } = menuFor!;
		const inFolder = path.length > 0;
		const layoutBp = inFolder ? folderBp : bp;
		const row = inFolder ? folderRow : ROW_UNITS[bp];
		setBoard(writeAt(board, path, duplicate(boardAt(board, path), layoutBp, id, row)));
		menuOpen()?.hidePopover();
	}

	async function removeFromMenu() {
		const m = menuModule!, { path } = menuFor!;
		menuOpen()?.hidePopover();
		const n = m.type === 'folder' ? folderConfig(m).modules.length : 0;
		const folder = m.type === 'folder';
		const yes = await ask(
			folder ? 'Delete this folder?' : 'Delete this module?',
			`${folder && n ? `The ${n === 1 ? 'module' : `${n} modules`} inside it go too. ` : ''}Ctrl+Z brings ${folder && n ? 'them' : 'it'} back.`,
			'Delete'
		);
		if (yes) setBoard(writeAt(board, path, removeModule(boardAt(board, path), m.id)));
	}

	// In a group: "Ungroup" (the same as holding it still with a mouse; on touch, holding opens this menu).
	const inGroup = $derived(!!menuFor && boardAt(board, menuFor.path).groups.some((g) => g.memberIds.includes(menuFor!.id)));

	function takeOut() {
		const { id, path } = menuFor!;
		setBoard(writeAt(board, path, detach(boardAt(board, path), id)));
		menuOpen()?.hidePopover();
	}

	// ---- Modules: add or edit a module. Zooms from its tile when editing; a new one just appears
	// (there is no tile yet to zoom from). Same dialog either way (owner's call). ----
	type ModulesTarget =
		| { kind: 'new'; path: string[]; bp: Bp; spot: { x: number; y: number; w: number; h: number }; painted?: boolean }
		| { kind: 'edit'; path: string[]; id: string };
	let modulesFor = $state<ModulesTarget | null>(null);
	// The Modules window is titled with the kind of module in it (Bookmark, Clock…), set by the editor.
	let modulesTitle = $state('Modules');
	/** New module's Type list shows: the window is wider (categories beside the kinds). */
	let modulesWide = $state(false);
	let modulesModal = $state<Modal>();

	function openModules(target: ModulesTarget) {
		modulesFor = target;
		modulesModal!.open();
	}

	const closeModules = () => modulesModal!.close();

	// ---- Edit group (owner's call, 2026-10-01): a group's name, background and corners ----
	let groupModal = $state<Modal>();
	let groupFor = $state<{ id: string; path: string[] } | null>(null);
	const editingGroup = $derived(groupFor ? boardAt(board, groupFor.path).groups.find((g) => g.id === groupFor!.id) : undefined);
	function editGroupFromMenu() {
		const { id, path } = menuFor!;
		const g = boardAt(board, path).groups.find((o) => o.memberIds.includes(id));
		menuOpen()?.hidePopover();
		if (!g) return;
		groupFor = { id: g.id, path };
		groupModal!.open();
	}
	/** The group on screen: the box around all its members, which Edit group grows out of. */
	function groupTile() {
		const g = editingGroup;
		const rects = (g?.memberIds ?? []).map((id) => tileOf(id)).filter((r): r is DOMRect => !!r);
		if (!rects.length) return undefined;
		const [l, t] = [Math.min(...rects.map((r) => r.left)), Math.min(...rects.map((r) => r.top))];
		return new DOMRect(l, t, Math.max(...rects.map((r) => r.right)) - l, Math.max(...rects.map((r) => r.bottom)) - t);
	}
	/** Why the module being edited cannot have its own Solid: its group decides (owner's call, 2026-10-01). */
	const solidOff = $derived.by(() => {
		if (modulesFor?.kind !== 'edit') return undefined;
		const g = boardAt(board, modulesFor.path).groups.find((o) => o.memberIds.includes(modulesFor!.kind === 'edit' ? modulesFor!.id : ''));
		if (!g) return undefined;
		if (g.look?.solid !== undefined) return 'Set by its group: change it in Edit group.';
		if (!g.look?.apart) return 'Tiles joined in a group share one Solid: set it in Edit group, or turn on Gap between members there.';
		return undefined;
	});
	function saveGroup(title: string, groupLook: NonNullable<Group['look']>) {
		const { id, path } = groupFor!;
		setBoard(writeAt(board, path, editGroup(boardAt(board, path), id, title, groupLook)));
		groupModal!.close();
	}
	function ungroupAll() {
		const { id, path } = groupFor!;
		setBoard(writeAt(board, path, ungroup(boardAt(board, path), id)));
		groupModal!.close();
	}

	/** A Note's Hide / Show (owner, 2026-10-23): hidden, its tile shows only its name; a double click opens it. */
	const noteOf = (m: Module | undefined) => (m?.type === 'module' && !moduleConfig(m).edited && moduleConfig(m).simple?.template === 'note' ? moduleConfig(m) : undefined);
	function toggleNote() {
		const { id, path } = menuFor!;
		menuOpen()?.hidePopover();
		setBoard(writeAt(board, path, updateModule(boardAt(board, path), id, (m) => {
			const c = moduleConfig(m);
			return { ...m, config: { ...c, simple: { ...c.simple!, values: { ...c.simple!.values, closed: !c.simple!.values?.closed } } } };
		})));
	}

	function editModule() {
		const { id, path } = menuFor!;
		menuOpen()?.hidePopover();
		openModules({ kind: 'edit', id, path });
	}

	/** "New module": a default-sized module where the menu was opened, or below it if that is taken. */
	function addHere() {
		const inFolder = !!folderModal?.isOpen();
		const where = inFolder ? path : [];
		const layoutBp = inFolder ? folderBp : bp;
		const row = inFolder ? folderRow : ROW_UNITS[bp];
		const [ux, uy] = (inFolder ? folderBoard : dashboard)?.toUnits(menuPoint.x, menuPoint.y) ?? [0, 0];
		menuOpen()?.hidePopover();
		const spot = freeSpot(placementsAt(boardAt(board, where), layoutBp), { x: Math.round(ux), y: Math.round(uy), w: 4, h: 4 }, row);
		openModules({ kind: 'new', path: where, bp: layoutBp, spot });
	}

	/** Fast Note (owner, 2026-10-23): a small empty Note where the menu was opened (or below it if that is taken),
	 *  no name band, ready to type in at once; its Paper and the rest in Edit as for any Note. */
	async function addFastNote() {
		const inFolder = !!folderModal?.isOpen();
		const where = inFolder ? path : [];
		const layoutBp = inFolder ? folderBp : bp;
		const row = inFolder ? folderRow : ROW_UNITS[bp];
		const [ux, uy] = (inFolder ? folderBoard : dashboard)?.toUnits(menuPoint.x, menuPoint.y) ?? [0, 0];
		menuOpen()?.hidePopover();
		const note = template('note')!;
		const paper = dash?.settings.notePaper ?? 'palette';
		const values = { ...note.defaults, text: '', paper };
		const made = { id: crypto.randomUUID(), type: 'module' as const, look: { ...DEFAULT_MODULE_LOOK, header: false, ...paperLook(paper) }, config: { name: '', code: note.generate(values), simple: { template: 'note', values }, edited: false } };
		const spot = freeSpot(placementsAt(boardAt(board, where), layoutBp), { x: Math.round(ux), y: Math.round(uy), w: 6, h: 6 }, row);
		setBoard(writeAt(board, where, addModule(boardAt(board, where), layoutBp, made, { moduleId: '', ...spot })));
		await tick();
		requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>(`[data-module="${made.id}"] textarea`)?.focus());
	}

	/** New module from a "+" (owner, 2026-10-21): an empty board's, or the Add module `near`'s, the new one placed
	 *  beside it (else at the first free spot), on the dashboard or in the open folder, wherever that "+" is. */
	function addFrom(where: string[], near?: string) {
		menuOpen()?.hidePopover();
		if (near && !boardAt(board, where).modules.some((m) => m.id === near) && path.length && boardAt(board, path).modules.some((m) => m.id === near)) where = path;
		const inFolder = where.length > 0;
		const layoutBp = inFolder ? folderBp : bp;
		const row = inFolder ? folderRow : ROW_UNITS[bp];
		const ps = placementsAt(boardAt(board, where), layoutBp);
		const at = near ? ps.find((p) => p.moduleId === near) : undefined;
		const spot = freeSpot(ps, { x: at ? at.x + at.w : 0, y: at?.y ?? 0, w: 4, h: 4 }, row);
		openModules({ kind: 'new', path: where, bp: layoutBp, spot });
	}

	const editingModule = $derived(modulesFor?.kind === 'edit' ? findModule(board, modulesFor.id) : undefined);

	/** A new, empty folder from Modules (Type → Folder), where the module would have gone; or a folder edited. */
	function saveFolder(title: string, moduleLook: ModuleLook, values: Values) {
		const target = modulesFor!;
		const { arrange: a, ...cover } = values;
		const arrange = a === 'flow' ? ('flow' as const) : ('free' as const);
		try {
			if (target.kind === 'edit') {
				const was = boardAt(board, target.path).modules.find((m) => m.id === target.id)?.look.hidden ?? false;
				let next = updateModule(boardAt(board, target.path), target.id, (m) => ({ ...m, look: moduleLook, config: { ...folderConfig(m), title, cover, arrange } }));
				// Its tile on the dashboard, or none (hidden; owner, 2026-10-21).
				if (moduleLook.hidden && !was) next = hideModule(next, target.id);
				if (!moduleLook.hidden && was) next = showModule(next, target.id, rowsOf(target.path));
				setBoard(writeAt(board, target.path, next));
			} else {
				const made = { id: crypto.randomUUID(), type: 'folder' as const, look: moduleLook, config: { title, cover, modules: [], layouts: { lg: [], md: [], sm: [], xl: [] }, groups: [], arrange } }; // new folders: Flow to start (owner, 2026-10-06)
				setBoard(writeAt(board, target.path, addModule(boardAt(board, target.path), target.bp, made, { moduleId: '', ...target.spot })));
			}
		} catch {
			// The folder this was meant for is gone; nothing to save.
		}
		closeModules();
	}

	/** A new Text as large as its words (`textFits` in saving.ts), measured on this grid in a canvas. Undefined when
	 * the grid cannot be measured (then it gets the usual size). */
	function textSize(config: ModuleConfig, view: BoardView | undefined): { w: number; h: number } | undefined {
		if (!view) return undefined;
		const per = view.toUnits(100, 0)[0] - view.toUnits(0, 0)[0];
		const unit = per > 0 ? 100 / per : 0; // px in a half-cell
		const ctx = document.createElement('canvas').getContext('2d');
		if (!unit || !ctx) return undefined;
		const measure = (font: string, line: string) => ((ctx.font = font), ctx.measureText(line).width);
		return textFits(config, unit, look.space, measure, FONTS, getComputedStyle(document.body).fontFamily);
	}

	function saveModule(edit: ModuleConfig, moduleLook: ModuleLook) {
		const target = modulesFor!;
		// A Note's Paper For all or For future, and a Dashboards tile's list of dashboards: taken out, applied below.
		const { config, paperFor, dashes } = notOwn(edit);
		try {
			if (target.kind === 'new') {
				const made = { id: crypto.randomUUID(), type: 'module' as const, look: moduleLook, config };
				// "New module": the kind's own starting size where it was asked for (a painted shape keeps its size).
				const want = config.simple?.template === 'header' && !config.edited ? textSize(config, target.path.length ? folderBoard : dashboard) : template(config.simple?.template ?? '')?.size;
				const inFolder = target.path.length > 0;
				const row = inFolder ? (target.bp === 'sm' ? ROW_UNITS.sm : FOLDER_ROW) : ROW_UNITS[target.bp];
				const spot = want && !target.painted ? freeSpot(placementsAt(boardAt(board, target.path), target.bp), { ...target.spot, ...want }, row) : target.spot;
				setBoard(writeAt(board, target.path, addModule(boardAt(board, target.path), target.bp, made, { moduleId: '', ...spot })));
			} else {
				setBoard(writeAt(board, target.path, updateModule(boardAt(board, target.path), target.id, (m) => ({ ...m, config: { ...(m.config as object), ...config }, look: moduleLook }))));
			}
		} catch {
			// The folder this was meant for is gone; nothing to save.
		}
		if (paperFor === 'all' || paperFor === 'future') {
			const paper = String((config.simple!.values as Values).paper ?? 'palette');
			if (paperFor === 'future') dash = { ...dash!, settings: { ...dash!.settings, notePaper: paper as Dashboard['settings']['notePaper'] } };
			else setBoard(paperAll(board, paper), false);
			queueSave();
		}
		if (dashes) applyDashes(dashes);
		// Switching is one for all dashboards: a Dashboards tile's choice goes into the others' too.
		if (config.simple?.template === 'dashboards') {
			const { animation, speed } = switching(config);
			for (const id of [...cache.keys()]) if (id !== dashId) cache.delete(id);
			fetch('/api/dashboards', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ switching: animation, speed, except: dashId }) }).catch(() => {});
		}
		closeModules();
	}

	function openMenu(x: number, y: number) {
		menuFor = null;
		place(x, y);
	}

	// ---- Settings: how the whole dashboard looks, and its snapshots ----
	let settingsModal = $state<Modal>();
	let settingsPanel = $state<Settings>();

	/** The Settings module's tile when Settings was opened from it (else it grows from the menu item). */
	let settingsFrom: DOMRect | undefined;
	function openSettings(from?: DOMRect) {
		settingsFrom = from;
		menuOpen()?.hidePopover();
		settingsModal!.open();
		settingsPanel!.load(); // the snapshot list, fresh each time
	}

	function restoreDashboard(restored: Dashboard) {
		clearTimeout(saveTimer); // a pending save must not overwrite the restored dashboard
		saveTimer = undefined;
		dash = restored;
		forgetSteps();
		settingsModal!.close();
	}

	function setGoo(goo: number) {
		dash = { ...dash!, settings: { ...dash!.settings, goo } };
		queueSave();
	}

	function setAutoSnapshots(autoSnapshots: Dashboard['settings']['autoSnapshots']) {
		dash = { ...dash!, settings: { ...dash!.settings, autoSnapshots } };
		queueSave();
	}

	function setLook(change: Partial<Look>) {
		dash = { ...dash!, settings: { ...dash!.settings, look: { ...look, ...change } } };
		queueSave();
	}

	// Save 300 ms after the last change, and right away when the page is hidden or closed.
	let saveTimer: ReturnType<typeof setTimeout> | undefined;
	function queueSave() {
		clearTimeout(saveTimer);
		saveTimer = setTimeout(save, 300);
	}
	let saving: Promise<void> = Promise.resolve();
	/** The pending save sent now, and the one on its way waited for. */
	async function flush() {
		if (saveTimer) await save();
		await saving;
	}
	function save() {
		if (!saveTimer || !dash) return Promise.resolve();
		clearTimeout(saveTimer);
		saveTimer = undefined;
		return (saving = put());
	}
	async function put() {
		try {
			// `keepalive` lets a save finish while the page closes, but the browser refuses it for more than 64 KB,
			// which a dashboard with pictures passes. So only small saves ask for it; bigger ones are ordinary
			// requests (saves happen 300 ms after a change, so one is rarely still pending when the page closes).
			const body = JSON.stringify(dash);
			const res = await fetch('/api/dashboard', { method: 'PUT', body, keepalive: body.length < 60_000, headers: { 'content-type': 'application/json' } });
			saveError = res.ok ? '' : `Not saved (${res.status}). Your last change is only on this page.`;
		} catch {
			saveError = 'Not saved: the server cannot be reached. Your last change is only on this page.';
		}
	}

	// Which layout the screen shows: desktop, tablet or phone.
	let screenWidth = $state(1280);
	const bp = $derived(breakpointFor(screenWidth, look.ultrawide));
	// Inside a folder (owner's call): 80% x 80% of the screen with 16 columns (the folder's desktop layout),
	// so cells are a little bigger than the dashboard's; on phones nearly full screen, 6 columns (its phone layout).
	const folderBp: Bp = $derived(bp === 'sm' ? 'sm' : 'lg');

	// Open folders, outermost first. Empty when no folder is open.
	let path: string[] = $state([]);
	let folderModal = $state<Modal>();

	// A folder's window grows out of its tile and shrinks back into it (the shared Modal does that).
	// A folder inside a folder has no window of its own: its board zooms inside the one already open.
	let tiles: (DOMRect | undefined)[] = []; // where each open folder's tile was, outermost first
	let stepping = false; // going into or back out of a folder inside a folder
	/** A module's tile on screen: inside the open folder if there is one, else on the dashboard. */
	const tileOf = (id: string) => (folderModal?.isOpen() ? folderModal.element() : document).querySelector(`[data-module="${CSS.escape(id)}"]`)?.getBoundingClientRect();
	/** The window belongs to the outermost open folder's tile. */
	const folderTile = () => (path[0] && tileOf(path[0])) || tiles[0];

	async function open(id: string) {
		if (stepping || folderModal!.isBusy()) return;
		const tile = tileOf(id);
		const nested = folderModal!.isOpen();
		tiles = [...tiles, tile];
		path = [...path, id];
		if (!nested) return folderModal!.open();
		await tick();
		const b = folderModal!.element().querySelector('.folder-board');
		if (b) zoom(b, tile, false);
	}

	const close = () => folderModal!.close();

	// App modules (Search, Settings) get the whole dashboard and these actions (src/lib/app.ts).
	/** Show a module found by Search: open the folders it is in, then point it out with a brief ring. */
	async function reveal(to: string[], id: string) {
		menuOpen()?.hidePopover();
		const inside = path.length <= to.length && path.every((f, i) => to[i] === f);
		if (folderModal!.isOpen() && !inside) await folderModal!.close();
		for (const f of to.slice(folderModal!.isOpen() ? path.length : 0)) {
			await open(f);
			await new Promise((r) => setTimeout(r, 320)); // let the folder finish growing
		}
		await tick();
		const el = (folderModal!.isOpen() ? folderModal!.element() : document).querySelector<HTMLElement>(`[data-module="${CSS.escape(id)}"]`);
		el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
		el?.animate([{ outline: '3px solid var(--accent)', outlineOffset: '3px' }, { outline: '3px solid transparent', outlineOffset: '3px' }], { duration: 1600, easing: 'ease-out' });
	}
	/** A board's row width: the dashboard's desktop row, or a folder's. */
	const rowsOf = (where: string[]) => (where.length ? FOLDER_ROW : ROW_UNITS.lg);

	// ---- Windows opened from a click (owner, 2026-10-21): Settings, New module, or any folder on any dashboard ----
	type FolderRef = { value: string; dash: string; dashName: string; path: string[]; title: string; hidden: boolean };
	function foldersOf(b: Pick<Board, 'modules'>, dash: string, dashName: string, at: string[] = []): FolderRef[] {
		return b.modules.flatMap((m) => {
			if (m.type !== 'folder') return [];
			const f = folderConfig(m);
			const p = [...at, m.id];
			return [{ value: `folder:${dash}:${p.join('/')}`, dash, dashName, path: p, title: f.title || 'Folder', hidden: !!m.look?.hidden }, ...foldersOf(f, dash, dashName, p)];
		});
	}
	/** Every folder: this dashboard's, then the others' (as far as they are loaded; they are fetched in the background). */
	const allFolders = (): FolderRef[] => [
		...foldersOf(board, dashId, dashList.find((d) => d.id === dashId)?.name ?? 'Home'),
		...dashList.filter((d) => d.id !== dashId).flatMap((d) => (cache.has(d.id) ? foldersOf(cache.get(d.id)!, d.id, d.name) : []))
	];
	/** Open a folder of this dashboard by its path, outermost first. */
	async function openPath(to: string[]) {
		menuOpen()?.hidePopover();
		if (folderModal!.isOpen()) await folderModal!.close();
		for (const [i, f] of to.entries()) {
			await open(f);
			if (i < to.length - 1) await new Promise((r) => setTimeout(r, 320));
		}
	}
	/** One of the windows a click can open: `settings`, `new` (New module), or `folder:<dashboard>:<path>`. */
	async function openWindow(target: string, from?: DOMRect) {
		if (target === 'settings') return openSettings(from);
		if (target === 'new') return addFrom([]);
		const m = target.match(/^folder:([^:]+):(.+)$/);
		if (!m) return;
		const [, dash, p] = m as unknown as [string, string, string];
		if (dash === dashId) return openPath(p.split('/'));
		const there = cache.get(dash) ?? (await fetch(`/api/dashboard?d=${encodeURIComponent(dash)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
		if (!there) return;
		cache.set(dash, there);
		foreignFolder!.open(there, p.split('/'));
	}
	/** A folder's tile on its board, or none (Settings → Folders). */
	function setFolderShown(at: string[], shown: boolean) {
		const parent = at.slice(0, -1), id = at.at(-1)!;
		const b = boardAt(board, parent);
		setBoard(writeAt(board, parent, shown ? showModule(b, id, rowsOf(parent)) : hideModule(b, id)));
	}

	// A folder of another dashboard, opened here without going there (ForeignFolder.svelte).
	let foreignFolder = $state<ForeignFolder>();

	/** Save to board (owner, 2026-10-23): a link on board's Landing board, kept by gro's server (one board for every tile). */
	async function saveToBoard(url: string, title: string, extra: { picture?: string; about?: string } = {}) {
		// Its picture, kept in gro's picture store so the card keeps it (and the backup has it); none if it cannot be had.
		let src = '';
		if (extra.picture) {
			const blob = await fetch(extra.picture).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
			if (blob?.type.startsWith('image/')) src = await keepPicture(blob).catch(() => '');
		}
		const kept = isPicture(src) && src.startsWith('/api/images/'); // in the store, never written in as data
		const piece = linkPiece(crypto.randomUUID(), url, title, { src: kept ? src : undefined, about: extra.about });
		const r = await fetch('/api/boards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pieces: [piece], dash: dashId }) }).catch(() => null);
		return !!r?.ok;
	}

	function setValues(id: string, patch: Record<string, string>) {
		setBoard(
			updateModule(board, id, (m) => {
				const c = m.config as { simple?: { template: string; values: Record<string, unknown> } };
				return c.simple ? { ...m, config: { ...c, simple: { ...c.simple, values: { ...c.simple.values, ...patch } } } } : m;
			})
		);
	}

	/** A new tile on the dashboard (motion's Send to → a new tile, owner 2026-11-25): a Simple module of `kind` at the
	 *  first free spot, `w` × `h` half-cells; its id back. */
	function addTile(kind: string, values: Values, w: number, h: number, name = '') {
		const t = template(kind)!;
		const v = { ...t.defaults, ...values };
		const made = { id: crypto.randomUUID(), type: 'module' as const, look: { ...DEFAULT_MODULE_LOOK }, config: { name, code: t.generate(v), simple: { template: kind, values: v }, edited: false } };
		const spot = freeSpot(placementsAt(board, bp), { x: 0, y: 0, w, h }, ROW_UNITS[bp]);
		setBoard(addModule(board, bp, made, { moduleId: '', ...spot }));
		return made.id;
	}

	setApp({ saveToBoard, setValues, addTile, ownModules: () => ownList, keepOwn, importOwn, deleteOwn, newModule: (near) => addFrom([], near), openWindow, folders: allFolders, setFolderShown, board: () => board, setBoard, reveal, openSettings: (from) => openSettings(from), yourName: () => look.yourName, look: () => look, setLook, current: () => dash,
		dashboard: () => dashId,
		switchTo,
		dashboards: () => dashList,
		setDashboards: setDashList
	});

	// Back from a folder inside a folder: its board zooms back into its tile, then the outer folder shows.
	async function back() {
		if (path.length <= 1) return void close();
		if (stepping) return;
		stepping = true;
		const anims = zoom(folderModal!.element().querySelector('.folder-board')!, tiles.at(-1), true);
		await Promise.all(anims.map((a) => a.finished));
		path = path.slice(0, -1);
		tiles = tiles.slice(0, -1);
		stepping = false;
	}

	// Dragging a module out of the open folder onto the dashboard. While the pointer is outside the
	// dialog, the dialog fades and the dashboard shows where the module would land.
	let dashboard = $state<BoardView>();
	let folderBoard = $state<BoardView>(); // the board inside the open folder, for "New module" there
	let dropIn: { target: Placement; ok: boolean; intent?: Intent } | null = $state(null);
	let armTimer: ReturnType<typeof setTimeout> | undefined;
	const outsideDialog = (x: number, y: number) => {
		const r = folderModal!.element().getBoundingClientRect();
		return x < r.left || x > r.right || y < r.top || y > r.bottom;
	};

	// Resting on a dashboard module's edge or centre merges with it or puts it into a folder, with the same
	// waits (600 ms to group, 300 ms into a folder) and previews as on the dashboard; letting go earlier on another
	// module is a block.
	function leave(e: { p: Placement; clientX: number; clientY: number; drop: boolean } | null) {
		if (!e) return void (clearTimeout(armTimer), (dropIn = null));
		const [ux, uy] = dashboard!.toUnits(e.clientX, e.clientY);
		const others = placementsAt(board, bp);
		// Centre the module on the pointer, snapped to half-cells, inside the row.
		const target = clamp({ ...e.p, x: Math.round(ux - e.p.w / 2), y: Math.round(uy - e.p.h / 2) }, ROW_UNITS[bp]);
		const ok = collisions(others, target).length === 0;
		const out = moveOut(board, path, bp, e.p.moduleId, target); // the dashboard with the module on it
		if (!e.drop) {
			const at = { x: ux - e.p.w / 2, y: uy - e.p.h / 2 };
			const hit = dropIntent(others, { ...at, w: e.p.w, h: e.p.h }, { x: ux, y: uy });
			let next: Intent | undefined;
			if (hit?.zone === 'center' && canNest(out, 0, e.p.moduleId, hit.id)) next = { ...hit, armed: false };
			if (hit && hit.zone !== 'center' && look.groupSnap) {
				const m = mergeGroup(others, [e.p], others.find((o) => o.moduleId === hit.id)!, hit.zone, ROW_UNITS[bp], at);
				if (m.ok) next = { ...hit, armed: false, merge: m.targets };
			}
			const cur = dropIn?.intent;
			if (cur && next && cur.id === next.id && cur.zone === next.zone) return void (dropIn = { target, ok, intent: cur });
			clearTimeout(armTimer);
			dropIn = { target, ok, intent: next };
			if (next) armTimer = setTimeout(() => dropIn?.intent?.id === next.id && dropIn.intent.zone === next.zone && (dropIn = { ...dropIn, intent: { ...next, armed: true } }), next.merge ? GROUP_DWELL : FOLDER_DWELL);
			return;
		}
		clearTimeout(armTimer);
		const intent = dropIn?.intent;
		dropIn = null;
		if (intent?.armed && intent.zone === 'center') setBoard(intoFolder(out, e.p.moduleId, intent.id, crypto.randomUUID()));
		else if (intent?.armed && intent.merge) setBoard(merge(out, bp, intent.merge, intent.id, crypto.randomUUID()));
		else if (ok) setBoard(out);
		else return; // blocked: it stays in the folder
		close();
	}

	// The innermost open folder: its title, and how its tiles are arranged (Free or Flow).
	const openFolder = $derived.by(() => {
		const m = path.length ? boardAt(board, path.slice(0, -1)).modules.find((o) => o.id === path.at(-1)) : undefined;
		return m && folderConfig(m);
	});
	const title = $derived(openFolder?.title ?? '');
	const arrange = $derived(openFolder?.arrange ?? 'free');
	// Window fits what is in it (owner, 2026-11-23): the folder's grid as wide as its tiles reach (at least 6 × 4
	// cells), each cell as big as in the full window; not on a phone, where the window is the screen.
	const fit = $derived.by(() => {
		if (!openFolder?.cover?.fit || folderBp === 'sm' || !path.length) return undefined;
		const spots = boardAt(board, path).layouts[folderBp] ?? [];
		const cols = Math.min(FOLDER_ROW, Math.max(12, ...spots.map((p) => p.x + p.w)));
		const rows = Math.max(8, ...spots.map((p) => p.y + p.h));
		const unit = (screenWidth * 0.8 - 24) / FOLDER_ROW;
		return { cols, w: Math.ceil(cols * unit + 24), h: Math.ceil(rows * unit + 76) };
	});
	const folderRow = $derived(folderBp === 'sm' ? ROW_UNITS.sm : (fit?.cols ?? FOLDER_ROW));
</script>

<svelte:head><title>gro</title></svelte:head>
<svelte:window
	bind:innerWidth={screenWidth}
	onpagehide={save}
	onvisibilitychange={() => (document.hidden ? save() : refresh())}
	onfocus={refresh}
	onkeydown={(e) => {
		const key = e.key.toLowerCase();
		if ((e.ctrlKey || e.metaKey) && !e.altKey && (key === 'z' || key === 'y')) {
			// Typing keeps its own undo; a window open over the board (Modules, Group, Settings, a module's own
			// window like Vector Sketch, which has its own undo) is not the board. Only a folder's window is.
			const typing = typingIn(e);
			const windowOpen = [...document.querySelectorAll('dialog[open]')].some((d) => d !== folderModal?.element());
			if (typing || windowOpen || e.defaultPrevented) return;
			e.preventDefault();
			if (key === 'y' || e.shiftKey) step(redos, undos);
			else step(undos, redos);
			return;
		}
		// Alt + a letter: an Icon / Logo / Pic's own shortcut (owner, 2026-10-27), from any dashboard, doing what a click
		// on it does. On this dashboard its tile is clicked; elsewhere its site or window is opened directly.
		if (e.altKey && !e.ctrlKey && !e.metaKey && /^Key[A-Z]$/.test(e.code) && dash) {
			const typing = typingIn(e);
			const hit = typing ? null : findShortcut(e.code, dash, [...cache.values()]);
			if (!hit) return;
			e.preventDefault();
			const tile = hit.dash === dashId ? [...document.querySelectorAll<HTMLElement>(`[data-module="${CSS.escape(hit.module.id)}"] .act`)].find((el) => !el.closest('dialog')) : undefined;
			if (tile) return void tile.click();
			const v = hit.values as { click?: string; href?: string; openIn?: string; win?: string };
			if (v.click === 'site' && v.href) {
				const href = /^[a-z]+:/i.test(v.href.trim()) ? v.href.trim() : `https://${v.href.trim()}`;
				if (safeUrl(href)) window.open(href, v.openIn === 'same' ? '_self' : '_blank', 'noreferrer');
			} else if (v.click === 'open' && !(v.win ?? '').startsWith('module:')) openWindow(v.win || 'settings');
			return;
		}
		// Alt+1 … Alt+9: the dashboards in order (not while typing, not with a window open).
		if (e.altKey && !e.ctrlKey && !e.metaKey && /^Digit[1-9]$/.test(e.code)) {
			const typing = typingIn(e);
			const to = dashList[Number(e.code.slice(5)) - 1];
			if (typing || document.querySelector('dialog[open]') || !to) return;
			e.preventDefault();
			return void switchTo(to.id);
		}
		// The menu key (or Shift+F10) away from any module: the dashboard menu, as a right-click on an empty area.
		if ((e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) && !e.defaultPrevented) {
			const t = e.target as HTMLElement;
			if (t.closest?.('input, textarea, select, [contenteditable], dialog, [popover], .module')) return;
			e.preventDefault();
			return openMenu(innerWidth / 2 - 120, innerHeight / 3);
		}
		if (e.key !== 'Escape' || !menuOpen()) return;
		e.preventDefault(); // close only the menu, not the folder behind it
		menuOpen()!.hidePopover();
	}}
	onpointerdowncapture={(e) => {
		lastPress = { x: e.clientX, y: e.clientY };
		lastTouch = e.pointerType === 'touch';
		const m = menuOpen();
		if (m && !m.contains(e.target as Node)) m.hidePopover();
	}}
/>

{#if dash}
	<BoardView
		bind:this={dashboard}
		{board}
		{goo}
		{look}
		{bp}
		preview={dropIn}
		onchange={setBoard}
		onopen={open}
		onpaint={(r) => openModules({ kind: 'new', path: [], bp, spot: r, painted: true })}
		onmenu={openMenu}
		onmodulemenu={(id, x, y) => openModuleMenu([], id, x, y)}
	/>
	<!-- Nothing on this dashboard: a "+" in the middle to start with (owner, 2026-10-21; not a module: it goes once
	     something is there). -->
	{#if !board.modules.length}
		<button class="empty-add" aria-label="New module" onclick={() => addFrom([])}><Icon name="plus" /><span>New module</span></button>
	{/if}
{/if}

<!-- Dashboard menu. Closes on a press outside it or Esc (a manual popover: the release of the right-click
     or long press that opened it must not close it). -->
{#snippet menuBody()}
	{#if menuModule && sendAs}
		<h2 class="title">{sendAs.move ? 'Move' : 'Duplicate'}{sendAs.group ? ' group' : ''} to</h2>
		<hr />
		<div role="group" aria-label="Dashboards">
			{#each others as d (d.id)}
				<button class="item" onclick={() => sendTo(d)}><Icon name="layers" />{d.name}</button>
			{/each}
		</div>
		<button class="item" onclick={() => (sendAs = null)}><Icon name="back" />Back</button>
	{:else if menuModule}
		<h2 class="title">{kindName(menuModule)}</h2>
		<hr />
		<button class="item" onclick={editModule}><Icon name="code" />Edit</button>
		{#if noteOf(menuModule)}
			{@const closed = !!noteOf(menuModule)?.simple?.values?.closed}
			<button class="item" onclick={toggleNote}><Icon name={closed ? 'unlock' : 'lock'} />{closed ? 'Show' : 'Hide'}</button>
		{/if}
		{#if inGroup}
			<button class="item" onclick={editGroupFromMenu}><Icon name="pencil" />Edit group</button>
			<button class="item" onclick={takeOut}><Icon name="unlink" />Ungroup</button>
		{/if}
		{#if menuTouch && !menuModule.look.locked && !(bp === 'sm' && !folderModal?.isOpen())}
			<button class="item" onclick={() => ((sizing.id = menuFor!.id), menuOpen()?.hidePopover())}><Icon name="maximize" />Resize</button>
		{/if}
		<button class="item" onclick={duplicateFromMenu}><Icon name="copy" />Duplicate</button>
		{#if others.length}
			<button class="item" onclick={() => (sendAs = { move: true, group: false })}><Icon name="forward" />Move to…</button>
			<button class="item" onclick={() => (sendAs = { move: false, group: false })}><Icon name="layers" />Duplicate to…</button>
			{#if inGroup}
				<button class="item" onclick={() => (sendAs = { move: true, group: true })}><Icon name="forward" />Move group to…</button>
				<button class="item" onclick={() => (sendAs = { move: false, group: true })}><Icon name="layers" />Duplicate group to…</button>
			{/if}
		{/if}
		<button class="item danger" onclick={removeFromMenu}><Icon name="trash" />Delete</button>
	{:else}
		<!-- Which dashboard this is, faint, as the module menu names its module (UI review, Also #20). -->
		<h2 class="title faint">{dashList.find((d) => d.id === dashId)?.name ?? 'Home'}</h2>
		<button class="item" onclick={addHere}><Icon name="plus" />New module</button>
		<button class="item" onclick={addFastNote}><Icon name="sticky" />Fast Note</button>
		<button class="item" onclick={() => openSettings()}><Icon name="settings" />Settings</button>
		{#if dashList.length > 1}
			<hr />
			<h2 class="title">Dashboards</h2>
			{#each dashList as d, i (d.id)}
				<button class="item" aria-current={d.id === dashId ? 'page' : undefined} onclick={() => switchTo(d.id)}><Icon name={d.id === dashId ? 'check' : 'layers'} />{d.name}<kbd>Alt {i + 1}</kbd></button>
			{/each}
		{/if}
	{/if}
{/snippet}


<section class="menu panel" popover="manual" bind:this={pageMenu} ontoggle={menuClosed} aria-label={menuModule ? 'Module menu' : 'Dashboard menu'} style:left="{menuAt.x}px" style:top="{menuAt.y}px">
	{@render menuBody()}
</section>

{#if saveError}
	<div class="save-error"><Warning role="alert">{saveError}</Warning></div>
{:else if sent}
	<p class="save-error sent" role="status">{sent}</p>
{/if}

<!-- Folder window: the folder's own board. Same cell size as the dashboard: half its width, half its columns. -->
<Modal bind:this={folderModal} fit={fit ? { w: fit.w, h: fit.h } : undefined} title={title || 'Folder'} noTitle={openFolder?.cover?.windowName === false} tile={folderTile} faded={!!dropIn} onclosed={() => ((path = []), (tiles = []))}>
	{#snippet head()}
		{#if path.length > 1}<button class="btn ghost" onclick={back}><Icon name="back" />Back</button>{/if}
	{/snippet}
	{#if path.length}
		{#key path.join('/')}
			<div class="folder-board">
				<BoardView
					bind:this={folderBoard}
					board={boardAt(board, path)}
					bp={folderBp}
					depth={path.length}
					rowUnits={folderRow}
					{arrange}
					{goo}
					{look}
					outside={outsideDialog}
					onleave={leave}
					onchange={(b) => setBoard(writeAt(board, path, b))}
					onmenu={openMenu}
					onmodulemenu={(id, x, y) => openModuleMenu(path, id, x, y)}
					onpaint={(r) => openModules({ kind: 'new', path, bp: folderBp, spot: r, painted: true })}
					onopen={open}
				/>
				{#if !boardAt(board, path).modules.length}
					<button class="empty-add" aria-label="New module" onclick={() => addFrom(path)}><Icon name="plus" /><span>New module</span></button>
				{/if}
			</div>
		{/key}
	{/if}
	<section class="menu panel" popover="manual" bind:this={folderMenu} ontoggle={menuClosed} aria-label={menuModule ? 'Module menu' : 'Dashboard menu'} style:left="{menuAt.x}px" style:top="{menuAt.y}px">
		{@render menuBody()}
	</section>
</Modal>

<!-- A folder of another dashboard, opened from a click here (owner, 2026-10-21). -->
<ForeignFolder bind:this={foreignFolder} bp={folderBp} {goo} {look} dashName={(id) => dashList.find((d) => d.id === id)?.name} onkeep={(d) => cache.set(d.id, d)} onswitch={(id) => switchTo(id)} />

<!-- Modules: "New module", painting a rectangle, or "Edit" in a module's menu all open this same
     window (owner's call). It grows from the module's tile when editing; a new module has no tile yet. -->
<Modal bind:this={groupModal} title="Group" narrow tile={groupTile} onclosed={() => (groupFor = null)}>
	{#if editingGroup}
		<div class="modal-body">
			<GroupEditor group={editingGroup} {look} onsave={saveGroup} onungroup={ungroupAll} oncancel={() => groupModal!.close()} />
		</div>
	{/if}
</Modal>

<Modal bind:this={modulesModal} title={modulesTitle} narrow wide={modulesWide} tile={() => (modulesFor?.kind === 'edit' ? tileOf(modulesFor.id) : undefined)} onclosed={() => (modulesFor = null)}>
	{#if modulesFor}
		<div class="modal-body">
			<Editor existing={editingModule} {look} notePaper={dash?.settings.notePaper} own={ownList} onown={keepOwn} onimport={importOwn} ondeleteown={deleteOwn} onsave={saveModule} oncancel={closeModules} ontitle={(t) => (modulesTitle = t)} onwide={(w) => (modulesWide = w)} onfolder={(modulesFor?.kind === 'new' ? modulesFor.path.length < MAX_DEPTH : editingModule?.type === 'folder') ? saveFolder : undefined} {solidOff} />
		</div>
	{/if}
</Modal>

<!-- Settings: the whole dashboard's look and its snapshots. -->
<Modal bind:this={settingsModal} title="Settings" tile={() => settingsFrom}>
	<Settings bind:this={settingsPanel} {look} {goo} autoSnapshots={dash?.settings.autoSnapshots ?? 'weekly'} onauto={setAutoSnapshots} dashboard={dash} onlook={setLook} ongoo={setGoo} onrestore={restoreDashboard} {flush} />
</Modal>

<style>
	.save-error {
		position: fixed;
		left: 50%;
		bottom: 1rem;
		translate: -50% 0;
		margin: 0;
		border-radius: var(--radius-sm, 6px);
		box-shadow: var(--float);
	}

	.save-error.sent {
		padding: 10px 14px;
		font-size: calc(13px * var(--text-scale, 1));
		font-weight: 500;
		color: var(--on-primary);
		background: var(--primary);
		border-radius: var(--radius);
	}

	/* Menus, placed where they were opened (overrides the popover's centred default). */
	.menu {
		position: fixed;
		inset: auto;
		margin: 0;
		width: 300px;
		max-height: min(80vh, 640px);
		overflow: auto;
		padding: 10px 12px;
		font-size: calc(13px * var(--text-scale, 1));
	}

	.menu .title {
		margin: 4px 0 10px;
		font-size: calc(16px * var(--text-scale, 1));
		font-weight: 800;
		letter-spacing: -0.02em;
	}

	.menu .title.faint {
		color: var(--page-muted);
	}

	/* Between a menu's sections: space, never a line (DESIGN: separation by shade; owner, 2026-10-24). */
	.menu hr {
		border: 0;
		height: 0;
		margin: 6px 0;
	}

	/* A menu action: icon and text on one line. */
	.item {
		all: unset;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		padding: 7px 8px;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}

	.item:hover,
	.item:focus-visible {
		background: color-mix(in srgb, var(--text) 8%, transparent);
	}

	/* Delete: the words as the others, its bin in Warning's red (UI review, Also #6): the Accent means chosen and on. */
	.item.danger :global(svg.i) {
		color: #ff3b30;
	}

	/* Switching dashboards (switchTo): the browser's page transition, as the Dashboards tile's Switching says. */
	:global(html[data-switch]::view-transition-group(root)) {
		animation-duration: calc(0.42s * var(--switch-k, 1));
		animation-timing-function: cubic-bezier(0.3, 0.7, 0.2, 1);
	}

	:global(html[data-switch='fade']::view-transition-old(root)),
	:global(html[data-switch='pop']::view-transition-old(root)) {
		animation: calc(0.25s * var(--switch-k, 1)) ease both gro-fade-out;
	}

	/* Pop: the new dashboard's tiles stay hidden until they pop in, one by one. */
	:global(html[data-popping] [data-module]),
	:global(html[data-popping] .shapes path) {
		opacity: 0;
	}

	:global(html[data-switch='fade']::view-transition-new(root)),
	:global(html[data-switch='pop']::view-transition-new(root)) {
		animation: calc(0.25s * var(--switch-k, 1)) ease both gro-fade-in;
	}

	:global(html[data-switch='slide-next']::view-transition-old(root)) {
		animation: calc(0.42s * var(--switch-k, 1)) cubic-bezier(0.3, 0.7, 0.2, 1) both gro-out-left;
	}

	:global(html[data-switch='slide-next']::view-transition-new(root)) {
		animation: calc(0.42s * var(--switch-k, 1)) cubic-bezier(0.3, 0.7, 0.2, 1) both gro-in-right;
	}

	:global(html[data-switch='slide-back']::view-transition-old(root)) {
		animation: calc(0.42s * var(--switch-k, 1)) cubic-bezier(0.3, 0.7, 0.2, 1) both gro-out-right;
	}

	:global(html[data-switch='slide-back']::view-transition-new(root)) {
		animation: calc(0.42s * var(--switch-k, 1)) cubic-bezier(0.3, 0.7, 0.2, 1) both gro-in-left;
	}

	/* Grow: the new dashboard opens out of the button pressed, over the old one. */
	:global(html[data-switch='grow']::view-transition-old(root)) {
		animation: none;
	}

	:global(html[data-switch='grow']::view-transition-new(root)) {
		animation: calc(0.45s * var(--switch-k, 1)) cubic-bezier(0.4, 0, 0.2, 1) both gro-grow;
	}

	@keyframes -global-gro-fade-out {
		to {
			opacity: 0;
		}
	}

	@keyframes -global-gro-fade-in {
		from {
			opacity: 0;
		}
	}

	@keyframes -global-gro-out-left {
		to {
			transform: translateX(-100%);
		}
	}

	@keyframes -global-gro-in-right {
		from {
			transform: translateX(100%);
		}
	}

	@keyframes -global-gro-out-right {
		to {
			transform: translateX(100%);
		}
	}

	@keyframes -global-gro-in-left {
		from {
			transform: translateX(-100%);
		}
	}

	@keyframes -global-gro-grow {
		from {
			clip-path: circle(0 at var(--switch-x) var(--switch-y));
		}
		to {
			clip-path: circle(150vmax at var(--switch-x) var(--switch-y));
		}
	}

	/* A dashboard's key in the menu (Alt 2), at the end of its line. */
	.item kbd {
		margin-left: auto;
		font: inherit;
		font-size: calc(11px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	.item[aria-current='page'] {
		font-weight: 700;
	}

	/* An empty dashboard's or folder's "+": in the middle of what is in view, a plain shaded button. */
	.empty-add {
		all: unset;
		position: fixed;
		left: 50%;
		top: 50%;
		translate: -50% -50%;
		z-index: 1;
		display: grid;
		justify-items: center;
		gap: 10px;
		padding: 26px 34px;
		border-radius: var(--radius-lg);
		background: color-mix(in srgb, var(--surface) 70%, transparent);
		color: var(--text);
		font-weight: 700;
		cursor: pointer;
		transition: background 120ms ease-out;
	}

	.empty-add :global(svg) {
		width: 56px;
		height: 56px;
		stroke-width: 1.6;
	}

	.empty-add:hover {
		background: var(--surface);
	}

	.empty-add:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}

	.folder-board .empty-add {
		position: absolute;
	}

	.folder-board {
		position: relative;
		padding: 0 12px 12px; /* room left, right and below, like the title row above (owner, 2026-10-01) */
		flex: 1;
		min-height: 0;
		overflow-y: auto;
	}

	/* Modules fills the window: its own header stays put and its form scrolls. */
	.modal-body {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}
</style>
