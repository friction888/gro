<script lang="ts">
	// Modules: add a module (a preset and its form, which writes the code) or edit one. Simple tab: two
	// columns, the preset's own fields beside "This module" (docs/DECISIONS.md, Module settings):
	// background, tile shape, corners, lock, hide on phone. Advanced tab: the code the form wrote,
	// editable; editing it locks the Simple form until "Start over from Simple". Everything here is local
	// until Save; Cancel discards it all.
	import { tick, untrack } from 'svelte';
	import Icon, { type IconName } from '#lib/Icon.svelte';
	import { iconColourOn, pairsOf, tileLook, type Look } from '#lib/theme.js';
	import PaintField from '#lib/modules/PaintField.svelte';
	import { DEFAULT_MODULE_LOOK, type Module, type ModuleLook } from '#lib/schema.js';
	import { ModuleConfig, kindName, moduleName } from '#lib/modules/index.js';
	import { folderConfig } from '#lib/board.js';
	import { ABOUT, ALSO_CALLED, pairFor, paperLook, FOLDER_DEFAULTS, FOLDER_FIELDS, TYPE_ICONS, categorised, ownPicture, safeUrl, template, type Code, type Values } from '#lib/modules/simple.js';
	import { fileName, iconOf, OWN_ICONS, toFile, type OwnModule } from '#lib/modules/own.js';
	import { ask } from '#lib/ask.svelte.js';
	import { TEXT_WORDS } from '#lib/modules/simple/basics.js';
	import { keepPicture } from '#lib/pictures.js';
	import TileFields from '#lib/modules/TileFields.svelte';
	import TopicsField from '#lib/modules/TopicsField.svelte';
	import BillsField from '#lib/modules/BillsField.svelte';
	import YouTubeField from '#lib/modules/YouTubeField.svelte';
	import Warning from '#lib/Warning.svelte';
	import BackupsField from '#lib/modules/BackupsField.svelte';
	import DashListField from '#lib/modules/DashListField.svelte';
	import EntitiesField from '#lib/modules/EntitiesField.svelte';
	import AiModelField from '#lib/modules/AiModelField.svelte';
	import GoogleField from '#lib/modules/GoogleField.svelte';
	import WindowField from '#lib/modules/WindowField.svelte';
	import DisksField from '#lib/modules/DisksField.svelte';
	import DotsField from '#lib/modules/DotsField.svelte';

	let {
		existing,
		look,
		onsave,
		oncancel,
		ontitle,
		onwide,
		onfolder,
		solidOff,
		notePaper,
		own = [],
		onown,
		onimport,
		ondeleteown
	}: {
		existing?: Module; // undefined: a new module
		look: Look;
		onsave: (config: ModuleConfig, moduleLook: ModuleLook) => void;
		oncancel: () => void;
		/** The window's title: the kind being made or edited (Bookmark, Clock…), or Module once hand-edited. */
		ontitle?: (title: string) => void;
		/** Whether the Type list is showing (the window is then wider). */
		onwide?: (wide: boolean) => void;
		/** Given for a new module where a folder may go (owner's call, 2026-10-01): Folder is then a Type.
		 * And for editing a folder: its name, tile and what its closed tile shows (`cover`). */
		onfolder?: (title: string, moduleLook: ModuleLook, cover: Values) => void;
		/** Set when the module's group decides its Solid: why, shown under the greyed-out slider. */
		solidOff?: string;
		/** The Paper a new Note starts with on this dashboard (For future). */
		notePaper?: string;
		/** Your own modules (My modules, owner 2026-10-27), and keeping one (new or changed) on gro's server. */
		own?: OwnModule[];
		onown?: (m: OwnModule) => Promise<OwnModule | null>;
		/** Import module (a `.gro-module` file's text; New module's footer) and deleting one (its card in Advanced). */
		onimport?: (text: string) => Promise<OwnModule>;
		ondeleteown?: (id: string) => Promise<void>;
	} = $props();
	// Folder is not a Simple preset (a folder holds its own board, not code), so it is a choice of its own.
	let asFolder = $state(existing?.type === 'folder');

	const parsed = existing?.type === 'module' ? ModuleConfig.safeParse(existing.config) : undefined;

	let tab = $state<'simple' | 'advanced'>('simple');
	let name = $state(''); // empty: named automatically (see moduleName)
	let templateId = $state('note');
	// A new module starts with no kind chosen (owner, 2026-10-08): only Type shows until one is picked.
	let picked = $state(false); // set below for a module that exists
	let values = $state<Values>(structuredClone(template('note')!.defaults));
	let code = $state<Code>(template('note')!.generate(template('note')!.defaults));
	let edited = $state(false);
	let error = $state('');
	// Two sides (owner, 2026-10-27): a new module first shows only Type; a click on a kind turns to that kind's
	// settings (as Advanced does), "Type" turns back. A double click places the kind at once, as it starts.
	let choosing = $state(untrack(() => !existing));
	$effect(() => onwide?.(choosing));
	// The Type list (owner, 2026-10-29): the categories down the left, one category's kinds on the right, a search
	// over every kind (names, what each does, older names) on top.
	let category = $state('Basics');
	let query = $state('');
	type Kind = { key: string; name: string; icon: IconName; title: string; pressed: boolean; pick: () => void; make?: boolean };
	const kinds = $derived.by(() => {
		const groups: { name: string; list: Kind[] }[] = categorised().map((c) => ({
			name: c.name,
			list: c.ids
				.filter((id) => id !== 'folder' || onfolder)
				.map((id): Kind => (id === 'folder' ? { key: 'folder', name: 'Folder', icon: 'folder', title: 'A folder: its own small dashboard in a window.', pressed: asFolder, pick: pickFolder } : { key: id, name: template(id)!.name, icon: TYPE_ICONS[id] ?? 'code', title: ABOUT[id] ?? '', pressed: picked && !asFolder && templateId === id, pick: () => pickKind(id) }))
		}));
		if (onown) groups.push({ name: 'My modules', list: [...own.map((m): Kind => ({ key: 'own:' + m.id, name: m.name, icon: iconOf(m), title: m.description || m.name, pressed: ownId === m.id, pick: () => pickOwn(m) })), { key: 'make', name: 'Make module', icon: 'plus', title: 'Write your own module, in HTML, CSS and JavaScript or TypeScript.', pressed: making, pick: pickMake, make: true }] });
		return groups.filter((g) => g.list.length);
	});
	const words = (k: Kind) => `${k.name} ${k.title} ${ALSO_CALLED[k.key] ?? ''}`.toLowerCase();
	const shownKinds = $derived(query.trim() ? kinds.flatMap((g) => g.list).filter((k) => query.toLowerCase().split(/\s+/).filter(Boolean).every((w) => words(k).includes(w))) : (kinds.find((g) => g.name === category) ?? kinds[0])?.list ?? []);
	let body = $state<HTMLElement>();
	let clickWait: ReturnType<typeof setTimeout> | undefined;
	function turn(to: boolean) {
		choosing = to;
		if (body) body.scrollTop = 0;
	}
	function choose(pick: () => void) {
		clearTimeout(clickWait);
		clickWait = setTimeout(() => (pick(), turn(false)), 250); // waits to see whether it is a double click
	}
	function place(pick: () => void) {
		clearTimeout(clickWait);
		pick();
		turn(false); // a kind that needs something first (a bookmark's address) shows what is missing
		void save();
	}
	// One of My modules: its code is that one's (all copies run it); Save keeps a change to it for every copy.
	let ownId = $state('');
	const ownEntry = $derived(own.find((m) => m.id === ownId));
	// Save as my module: its name (the module's Name to start), icon and a line about it.
	let tileCard = $state<HTMLElement>(); // the Tile card, for the footer's Tile button
	let ownIcon = $state<string>('code');
	let ownAbout = $state('');

	if (parsed?.success) {
		picked = true;
		({ name, code, edited } = parsed.data);
		// Name and Header text were once two fields; now one. A name that was only the kind ("Note") is none.
		name = existing!.look.headerText?.trim() || (parsed.data.name === kindName(existing!) ? '' : parsed.data.name);
		// A bookmark had a Title as well as a Name; now the Name is its title. A Header had a Text; now its Name.
		if (parsed.data.simple?.template === 'bookmark') name ||= String(parsed.data.simple.values.title ?? '');
		if (parsed.data.simple?.template === 'header') name ||= String(parsed.data.simple.values.text ?? '');
		if (parsed.data.simple?.template === 'timer') name ||= String(parsed.data.simple.values.title ?? '');
		if (parsed.data.simple && template(parsed.data.simple.template)) {
			templateId = parsed.data.simple.template;
			const stored = parsed.data.simple.values as Values;
			// Letter is no longer a choice (owner's call): such a bookmark opens as Site's (it still falls back to its letter).
			const t = template(parsed.data.simple.template)!;
			const fresh: Values = { ...t.defaults, ...stored, ...(stored.iconSource === 'letter' ? { iconSource: 'auto' } : {}) };
			values = fresh;
			// Not edited: its code is the preset's, written fresh (it is not kept in the dashboard; slim).
			if (!parsed.data.edited) code = t.generate(fresh);
		} else tab = 'advanced';
	}
	if (parsed?.success && parsed.data.own) {
		ownId = parsed.data.own;
		const m = untrack(() => own).find((o) => o.id === ownId);
		if (m) {
			code = $state.snapshot(m.code) as Code;
			edited = true;
			tab = 'advanced';
		}
	}
	if (parsed && !parsed.success) picked = true; // a module that cannot be read still opens
	if (existing?.type === 'folder') {
		picked = true;
		const c = folderConfig(existing);
		name = c.title;
		values = { ...FOLDER_DEFAULTS, showName: existing.look.header, ...(c.cover as Values), arrange: c.arrange ?? 'free' }; // shown in a header strip before it had its own
	}

	/** How a new module of a kind starts in Tile: a header strip for kinds that fill their tile, and the kind's own look. */
	const startLook = (id: string) => ({ header: !!template(id)?.header, ...template(id)?.look });
	let moduleLook = $state<ModuleLook>({ ...(existing?.look ?? { ...DEFAULT_MODULE_LOOK, ...startLook(templateId) }), headerText: undefined });
	function setModuleLook(change: Partial<ModuleLook>) {
		moduleLook = { ...moduleLook, ...change };
	}

	// Its accent pair as on the board (In turns needs its place there: the first pair here).
	const moduleTile = $derived(tileLook(look, moduleLook, pairFor({ type: asFolder ? 'folder' : 'module', look: moduleLook, config: { simple: { template: templateId } } }, 0, look.pairs, pairsOf(look).length)));

	// Simple form: every change rewrites the code, unless the code was edited in Advanced.
	function changed() {
		if (asFolder) return; // a folder has no code
		if (templateId === 'bookmark') values.title = name.trim(); // a bookmark's title is its Name
		if (templateId === 'header') values.text = name.trim(); // and so is a header's text
		if (templateId === 'timer') values.title = name.trim(); // and a timer's or countdown's words under it
		if (!edited) code = template(templateId)!.generate($state.snapshot(values));
	}

	function pickTemplate(next: string) {
		picked = true;
		templateId = next;
		values = structuredClone(template(next)!.defaults);
		// A freshly picked type sets its own header default (owner's call); once the module exists, its
		// header is only ever changed below, by hand.
		if (!existing) setModuleLook({ background: DEFAULT_MODULE_LOOK.background, solid: undefined, texture: undefined, ...startLook(next) });
		// A new Note starts on this dashboard's Paper (For future; owner, 2026-10-23).
		if (!existing && next === 'note' && notePaper && notePaper !== 'palette') (values.paper = notePaper), setModuleLook(paperLook(notePaper));
		changed();
	}

	function pickFolder() {
		[picked, asFolder, values] = [true, true, structuredClone(FOLDER_DEFAULTS)];
	}
	function pickKind(id: string) {
		const was = asFolder;
		[asFolder, ownId, making] = [false, '', false];
		if (!picked || was || edited || templateId !== id) (edited = false), pickTemplate(id);
	}

	function startOver() {
		edited = false;
		ownId = '';
		making = false;
		changed();
	}

	// Make module (owner, 2026-10-27): the last tile under My modules opens Advanced with a small working example;
	// Save keeps it in My modules (under its Name, icon and line) and places it.
	const STARTER: Code = {
		html: '<div class="hello"><b id="msg">Hello</b><small>Change me in Advanced</small></div>',
		css: '.hello { height: 100%; display: grid; place-content: center; text-align: center; gap: 4px; }\nb { font-size: calc(var(--h) / 5); }\nsmall { opacity: 0.7; }',
		js: "// gro.values, gro.set(key, value), gro.fetch(url) and gro.size: see docs/MAKING-A-MODULE.md\ndocument.querySelector('#msg').textContent = 'Hello, ' + new Date().toLocaleDateString();"
	};
	let making = $state(false);
	function pickMake() {
		[picked, asFolder, ownId, making, edited, tab] = [true, false, '', true, true, 'advanced'];
		[code, name, values] = [structuredClone(STARTER), '', {}];
		turn(false);
	}
	// Import module (New module's footer): a `.gro-module` file taken in, then picked.
	let importFile = $state<HTMLInputElement>();
	async function importOwnFile(f: File) {
		try {
			const m = await onimport!(await f.text());
			making = false;
			pickOwn(m);
			turn(false);
			error = '';
		} catch (e) {
			error = e instanceof Error ? e.message : 'gro could not take that file.';
		}
	}
	// A copy's My module card: Export as a file, or Delete it from My modules (asked; its copies then say so).
	function exportOwn(m: OwnModule) {
		const a = document.createElement('a');
		a.href = URL.createObjectURL(new Blob([toFile(m)], { type: 'application/json' }));
		a.download = fileName(m);
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 1000);
	}
	async function deleteOwnModule(m: OwnModule) {
		if (!(await ask(`Delete “${m.name}”?`, 'Its copies on your dashboards stop working (they say so). Export it first to keep it.', 'Delete'))) return;
		await ondeleteown?.(m.id);
		oncancel();
	}
	let ownName = $state('');

	/** One of My modules picked as the Type: its code, run as it is kept. */
	function pickOwn(m: OwnModule) {
		[picked, asFolder, ownId, code, edited] = [true, false, m.id, $state.snapshot(m.code) as Code, true];
		tab = 'simple';
		// Its own name, and its own settings from nothing (not a Note's, which a new module starts as underneath).
		[name, values, making] = [m.name, {}, false];
	}
	/** Save as my module: kept on gro's server under the Name, and this module becomes one of its copies. */
	let savingOwn = $state(false);
	async function saveAsOwn() {
		const n = name.trim().split('\n')[0]!.slice(0, 40);
		if (!n) return void (error = 'Give it a Name first: that is what it is called in My modules.');
		savingOwn = true;
		const kept = await onown?.({ id: `m-${crypto.randomUUID().slice(0, 8)}`, name: n, icon: ownIcon, description: ownAbout.trim().slice(0, 300), code: $state.snapshot(code), imported: false, created: Date.now() });
		savingOwn = false;
		if (kept) [ownId, error] = [kept.id, ''];
		else error = 'gro could not keep it. Try again.';
	}

	const config = $derived<ModuleConfig>({ name, code, simple: { template: templateId, values: values as Record<string, unknown> }, edited, ...(ownId ? { own: ownId } : {}) });
	const autoName = $derived(moduleName({ id: '', type: 'module', look: DEFAULT_MODULE_LOOK, config: { ...config, name: '' } }));

	// A picture of the owner's own for an icon: shrunk to at most 128 px and kept in gro's picture store, the
	// module holding its address (src/lib/pictures.ts), so it is never fetched from the internet again.
	const PICTURE_SIZE = 128;
	const PHOTO_SIZE = 1200;
	let pictureUrl = $state('');
	let pictureError = $state('');
	// Choosing File (as a bookmark's icon) opens the computer's file picker at once (owner's call).
	let filePicker = $state<HTMLInputElement>();

	// A Text's marks (owner, 2026-10-23): the words picked in its box get **bold**, *italic* or ==highlight== round
	// them; with none picked, the marks go in with the cursor between them, ready to type.
	// New module opens to find a kind: typing its name goes straight into the search (UI review, 2026-11-22); not on
	// touch, where it would raise the keyboard.
	const findFirst = (el: HTMLInputElement) => void (!matchMedia('(pointer: coarse)').matches && setTimeout(() => el.focus({ preventScroll: true })));
	let wordsBox = $state<HTMLTextAreaElement>();
	async function markWords(mark: string) {
		const box = wordsBox;
		if (!box) return;
		const [from, to] = [box.selectionStart, box.selectionEnd];
		name = name.slice(0, from) + mark + name.slice(from, to) + mark + name.slice(to);
		changed();
		await tick(); // the box holds the new words
		box.focus();
		box.setSelectionRange(from + mark.length, to + mark.length);
	}
	async function shrink(blob: Blob): Promise<string> {
		const src = URL.createObjectURL(blob);
		try {
			const img = new Image();
			img.src = src;
			await img.decode();
			const [w, h] = [img.naturalWidth || PICTURE_SIZE, img.naturalHeight || PICTURE_SIZE];
			// A Picture module's photo is the whole tile: kept at up to 1200 px, as WebP so it stays small.
			const most = templateId === 'picture' ? PHOTO_SIZE : PICTURE_SIZE;
			const s = Math.min(1, most / Math.max(w, h));
			const c = document.createElement('canvas');
			c.width = Math.max(1, Math.round(w * s));
			c.height = Math.max(1, Math.round(h * s));
			c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
			return templateId === 'picture' ? c.toDataURL('image/webp', 0.85) : c.toDataURL('image/png');
		} finally {
			URL.revokeObjectURL(src);
		}
	}
	// A picture still on its way to gro's picture store: Save waits for it.
	let storing: Promise<unknown> = Promise.resolve();
	function setPicture(key: string, blob: Blob | Promise<Blob>) {
		return (storing = setPictureNow(key, blob));
	}
	async function setPictureNow(key: string, blob: Blob | Promise<Blob>) {
		pictureError = '';
		try {
			const b = await blob;
			// Icon / Logo / Pic keeps an SVG as it is, so it can be drawn in its Colour (`logoSvg`).
			const svg = templateId === 'picture' && b.type === 'image/svg+xml';
			values[key] = await keepPicture(svg ? b : await shrink(b));
			if (templateId === 'picture') values.logoSvg = svg;
			changed();
		} catch {
			pictureError = 'That is not a picture gro can use.';
		}
	}
	/** The address box works for URL. */
	const byAddress = () => values.iconSource === 'picture' || (values.face === 'logo' && values.logo === 'own');
	async function pictureFromUrl(key: string) {
		pictureError = '';
		const r = await fetch('/api/picture?url=' + encodeURIComponent(pictureUrl.trim())).catch(() => null);
		if (!r?.ok) return void (pictureError = (await r?.json().catch(() => null))?.message ?? 'No picture at that address.');
		await setPicture(key, r.blob());
	}

	// Icons from the installed sets (Icon, as a bookmark's icon): searched on gro's server as you type.
	type Found = { set: string; name: string; label: string; mono: boolean };
	/** The letters in a name's longest word: the type squares size a name so that word fits on one line. */
	const longestWord = (name: string) => Math.max(...name.split(/\s+/).map((w) => w.length));
	const SET_NAMES: Record<string, string> = { all: 'All sets', own: 'Own', lucide: 'Lucide', phosphor: 'Phosphor', brands: 'Brand logos', apps: 'Apps' };
	const PHOSPHOR_STYLES = ['regular', 'thin', 'light', 'bold', 'fill', 'duotone'];
	let iconQuery = $state('');
	let iconSet = $state('all');
	let iconWeight = $state('regular');
	let iconResults = $state<Found[]>([]);
	$effect(() => {
		if (templateId === 'picture' ? values.face !== 'icon' : values.iconSource !== 'icon') return;
		const [q, set] = [iconQuery, iconSet];
		const wait = setTimeout(async () => {
			const r = await fetch(`/api/icons?q=${encodeURIComponent(q)}&set=${set}`).catch(() => null);
			if (r?.ok) iconResults = await r.json();
		}, 150);
		return () => clearTimeout(wait);
	});
	const iconSrc = (r: Found) => `/api/icons/${r.set}/${r.name}${r.set === 'phosphor' ? `?weight=${iconWeight}` : ''}`;
	const iconKey = (r: Found) => `${r.set}:${r.name}${r.set === 'phosphor' ? `:${iconWeight}` : ''}`;
	/** The picked icon is kept in gro's picture store (SVG as it is, an app's PNG shrunk), so it works offline. */
	function pickIcon(r: Found) {
		return (storing = pickIconNow(r));
	}
	async function pickIconNow(r: Found) {
		pictureError = '';
		const got = await fetch(iconSrc(r)).catch(() => null);
		if (!got?.ok) return void (pictureError = 'That icon could not be fetched (app icons need the internet).');
		const blob = await got.blob();
		values.iconPicture = await keepPicture(blob.type === 'image/svg+xml' ? blob : await shrink(blob));
		values.iconMono = r.mono;
		values.iconName = iconKey(r);
		changed();
	}

	// Connections, for a field that picks one (Settings → Connections); fetched once when the window opens.
	let connections = $state<{ id: string; kind: string; name: string }[]>([]);
	$effect(() => {
		if (!fields.some((f) => f.kind === 'connection')) return;
		fetch('/api/connections')
			.then((r) => (r.ok ? r.json() : []))
			.then((list) => (connections = list))
			.catch(() => {});
	});

	/** What Auto means for a colour: an icon is white or almost black; a picture's frame is the Accent;
	 * text is the tile's text colour. */
	/** What Auto is for each colour, as its module works it out (shown on the Auto circle). */
	const autoColour = (key: string) =>
		key === 'iconColour' ? iconColourOn(moduleTile.on)
		: key === 'colour' || (key === 'textColour' && values.appearance === 'led') ? moduleTile.roles.primary! // an LED sign
		: key === 'textColour' && values.appearance === 'neon' ? moduleTile.accent // a neon sign's tube
		: key === 'buttons' ? `color-mix(in srgb, ${moduleTile.text} 18%, ${moduleTile.on})`
		: ['frameColour', 'ringColour', 'barColour', 'dieColour'].includes(key) ? moduleTile.accent
		: moduleTile.text;

	const NO_PICTURE: Record<string, string> = { icon: 'Icon: pick one from the list, or pick another kind.', file: 'Icon: choose a file, or pick another icon.' };
	const noPicture = () => NO_PICTURE[String(values.iconSource)] ?? 'Icon: give a web address and press Get, or pick another icon.';

	async function save() {
		await storing;
		if (asFolder) {
			if (values.show === 'own' && !values.iconPicture) return void (error = noPicture());
			return onfolder?.(name.trim() || 'Folder', { ...$state.snapshot(moduleLook), header: false }, $state.snapshot(values));
		}
		if (!edited) {
			const badUrl = template(templateId)!.fields.find((f) => f.kind === 'url' && !safeUrl(String(values[f.key] ?? '')));
			if (badUrl) return void (error = `${badUrl.label}: enter a full web address (https://…).`);
			// Icon / Logo / Pic: a picture is needed for a Picture, an Icon and Your own logo, not for gro's logo.
			if (templateId === 'picture') {
				const face = String(values.face ?? 'pic');
				const needs = face === 'pic' || face === 'icon' || (face === 'logo' && values.logo === 'own');
				if (needs && !values.iconPicture) return void (error = face === 'icon' ? 'Icon: pick one from the list.' : face === 'logo' ? 'Your own logo: choose a file or give its address.' : values.iconSource === 'file' ? 'Picture: choose a file.' : 'Picture: give a web address and press Get.');
			} else if (ownPicture(values) && !values.iconPicture) return void (error = noPicture());
		}
		// Make module: kept in My modules first, then placed as one of its copies.
		if (making && !ownId) {
			const n = name.trim().split('\n')[0]!.slice(0, 40) || 'My module';
			const kept = await onown?.({ id: `m-${crypto.randomUUID().slice(0, 8)}`, name: n, icon: ownIcon, description: ownAbout.trim().slice(0, 300), code: $state.snapshot(code), imported: false, created: Date.now() });
			if (!kept) return void (error = 'gro could not keep it. Try again.');
			[ownId, name] = [kept.id, n];
		}
		const result = ModuleConfig.safeParse($state.snapshot(config));
		if (!result.success) return void (error = 'Something in this module is not valid.');
		// One of My modules: a change to its code (or its name, in its card) is kept for every copy.
		const renamed = ownEntry && ownName.trim() && ownName.trim() !== ownEntry.name ? ownName.trim().slice(0, 40) : '';
		if (ownEntry && (renamed || JSON.stringify(ownEntry.code) !== JSON.stringify($state.snapshot(code)))) {
			if (!(await onown?.({ ...ownEntry, name: renamed || ownEntry.name, code: $state.snapshot(code) }))) return void (error = 'gro could not keep the change to this module. Try again.');
		}
		// A bookmark shows its name under the icon, never in a header strip.
		onsave(result.data, { ...$state.snapshot(moduleLook), header: isBookmark ? false : moduleLook.header });
	}


	// One "Show" switch beside the Name (owner's call): a bookmark shows its name under the icon; any other
	// module shows it in a header strip along its top.
	$effect(() => ontitle?.(!picked ? 'New module' : asFolder ? 'Folder' : edited ? 'Module' : (template(templateId)?.name ?? 'Module')));
	// A bookmark, a Text and a folder show their Name themselves (under the icon, as the words themselves, or with the
	// icons), so Show switches that, not the band. Every other module, Timer and Countdown too (owner, 2026-10-21), has
	// the band.
	const isBookmark = $derived(((templateId === 'bookmark' || templateId === 'header') && !edited) || asFolder);
	const fields = $derived(asFolder ? FOLDER_FIELDS : template(templateId)!.fields.filter((f) => f.key !== 'showName'));
	// Fields in runs of the same `group` (owner, 2026-11-25: busy windows read cleaner in groups); a group none of whose
	// fields apply folds to its greyed name (still shown, never hidden), and opens when one applies.
	const sections = $derived(
		fields.reduce<{ name?: string; fields: typeof fields }[]>((out, f) => {
			const last = out.at(-1);
			if (last && last.name === f.group) last.fields.push(f);
			else out.push({ name: f.group, fields: [f] });
			return out;
		}, [])
	);
	const folded = (fs: typeof fields) => fs.every((f) => f.active && !f.active(values));
	const shown = $derived(isBookmark ? values.showName !== false : moduleLook.header);
	function show(on: boolean) {
		if (isBookmark) {
			values.showName = on;
			changed();
		} else setModuleLook({ header: on });
	}
</script>

<input type="file" accept="image/*" hidden aria-label="Picture file" bind:this={filePicker} onchange={(e) => { const file = e.currentTarget.files?.[0]; if (file) setPicture('iconPicture', file); e.currentTarget.value = ''; }} />

<div class="body" bind:this={body}>
	{#if error}<Warning role="alert">{error}</Warning>{/if}

	{#if tab === 'simple'}
		{#if edited && !choosing}
			<section class="card">
				<div class="name-row">
					<label class="name"><span class="caption">Name</span><input class="input" placeholder={autoName} bind:value={name} oninput={changed} /></label>
					<label class="switch"><input type="checkbox" checked={shown} onchange={(e) => show(e.currentTarget.checked)} /><span class="track"></span>Show</label>
				</div>
				{#if ownEntry}
					<p class="locked">One of My modules: <b>{ownEntry.name}</b>{ownEntry.imported ? ', from a file (it runs sealed off)' : ''}. Its code is in Advanced; a change there changes every copy.</p>
					{#if !existing}<button class="btn" onclick={() => turn(true)}>Pick another kind</button>{/if}
				{:else}
					<p class="locked">This module's code was edited in Advanced, so the Simple form no longer applies.</p>
					<button class="btn" onclick={startOver}>Start over from Simple (discards the code edits)</button>
				{/if}
			</section>
		{:else}
			<!-- Only for a new module (owner, 2026-10-08): every kind at once, in categories, each alphabetical. A module
			     being edited keeps its kind, so Edit has no Type. -->
			{#if choosing}
			<section class="card chooser">
				<input class="input find" type="search" aria-label="Search kinds" placeholder="Search every kind…" use:findFirst bind:value={query} />
				<div class="cats" role="group" aria-label="Categories">
					{#each kinds as g (g.name)}<button aria-pressed={!query.trim() && category === g.name} onclick={() => ((category = g.name), (query = ''))}>{g.name}<small>{g.list.length}</small></button>{/each}
				</div>
				<div role="group" aria-label="Type" class="types">
					{#each shownKinds as k (k.key)}
						<button class:make={k.make} aria-pressed={k.pressed} title={k.title} onclick={() => (k.make ? k.pick() : choose(k.pick))} ondblclick={() => !k.make && place(k.pick)}><Icon name={k.icon} /><span style:--word={longestWord(k.name)}>{k.name}</span></button>
					{:else}
						<p class="none">No kind of module matches “{query.trim()}”.</p>
					{/each}
				</div>
			</section>
			{/if}
			{#if picked && !choosing}
			<!-- Named once its type is chosen (owner's call): the name comes first among the type's settings. -->
			<section class="card">
				<div class="name-row">
					{#if templateId === 'header' && !asFolder}
						<!-- A Text's words may run over several lines (owner, 2026-10-21): Enter starts a new one. -->
						<label class="name"><span class="caption">Name</span><textarea class="input words" rows={Math.min(6, name.split('\n').length)} placeholder={autoName} bind:this={wordsBox} bind:value={name} oninput={changed}></textarea></label>
					{:else}
						<label class="name"><span class="caption">Name</span><input class="input" placeholder={asFolder ? 'Folder' : autoName} bind:value={name} oninput={changed} /></label>
					{/if}
					<label class="switch"><input type="checkbox" checked={shown} onchange={(e) => show(e.currentTarget.checked)} /><span class="track"></span>Show</label>
				</div>
				{#if asFolder && !existing}<p class="note">A folder opens as a small dashboard of its own. Drop modules onto it to put them in.</p>{/if}
				{#if asFolder && existing}
					<!-- Hidden (owner, 2026-10-21): no tile on its board; opened from a click (Icon / Logo / Pic) or Settings → Folders. -->
					<label class="switch"><input type="checkbox" aria-label="On the dashboard" checked={!moduleLook.hidden} onchange={(e) => setModuleLook({ hidden: !e.currentTarget.checked })} /><span class="track"></span>{moduleLook.hidden ? 'Hidden' : 'Visible'}</label>
					{#if moduleLook.hidden}<p class="note">Hidden: open it from Settings → Folders, or from a click on an Icon / Logo / Pic.</p>{/if}
				{/if}
				{#if templateId === 'header' && !asFolder}
					<div class="marks" role="group" aria-label="Marks">
						<button class="btn small ghost" title="Bold: **words**" onclick={() => markWords('**')}><b>B</b></button>
						<button class="btn small ghost" title="Italic: *words*" onclick={() => markWords('*')}><i>I</i></button>
						<button class="btn small ghost" title="Highlight, in the tile's Accent: ==words==" onclick={() => markWords('==')}>Highlight</button>
					</div>
					<p class="note">Pick words and press B, I or Highlight (or type **bold**, *italic*, ==highlight==). Words in braces fill themselves in: {TEXT_WORDS.join(', ')}.</p>
				{/if}
				{#each sections as sec, si (si)}
				{@const fold = !!sec.name && folded(sec.fields)}
				<div class={sec.name ? 'sub' : 'flat'} class:folded={fold}>
				{#if sec.name}<h4>{sec.name}</h4>{/if}
				{#each fold ? [] : sec.fields as f (f.key)}
					<fieldset class="field" disabled={!!f.active && !f.active(values)}>
					{#if f.kind === 'checkbox'}
						<label class="switch"><input type="checkbox" bind:checked={values[f.key] as boolean} onchange={changed} /><span class="track"></span>{f.label}</label>
					{:else if f.kind === 'select' && f.options.length <= 4}
						<div class="line"><span class="caption">{f.label}</span>
							<div class="seg" role="group" aria-label={f.label}>
								{#each f.options as [v, l] (v)}<button aria-pressed={values[f.key] === v} onclick={() => { values[f.key] = v; changed(); if (f.look) setModuleLook(f.look(v)); if (v === 'file' || (v === 'own' && f.key === 'logo')) filePicker?.click(); }}>{l}</button>{/each}
							</div>
						</div>
					{:else if f.kind === 'select'}
						<label><span class="caption">{f.label}</span>
							<select class="input" aria-label={f.label} bind:value={values[f.key]} onchange={() => { changed(); if (f.look) setModuleLook(f.look(String(values[f.key]))); }}>
								{#each f.options as [v, l] (v)}<option value={v}>{l}</option>{/each}
							</select>
						</label>
					{:else if f.kind === 'range'}
						<label class="line"><span class="caption">{f.label} <span class="value">{values[f.key]}{f.unit ?? ''}</span>{#if f.hint}<small>{f.hint}</small>{/if}</span>
							<input class="slider" type="range" aria-label={f.label} min={f.min} max={f.max} step={f.step ?? 1} value={Number(values[f.key] ?? f.min)} oninput={(e) => { values[f.key] = +e.currentTarget.value; changed(); }} />
						</label>
					{:else if f.kind === 'colour'}
						<PaintField label={f.label} value={values[f.key]} auto={autoColour(f.key)} roles={moduleTile.roles} onchange={(v) => { values[f.key] = v; changed(); }} />
					{:else if f.kind === 'iconset'}
						<div class="iconset">
							<div class="picture-row">
								<input class="input" type="search" aria-label="Search icons" placeholder="Search icons…" bind:value={iconQuery} />
								<select class="input narrow" aria-label="Icon set" bind:value={iconSet}>
									{#each Object.entries(SET_NAMES) as [v, l] (v)}<option value={v}>{l}</option>{/each}
								</select>
								<select class="input narrow" aria-label="Phosphor style" title="Phosphor style" bind:value={iconWeight} disabled={iconSet !== 'all' && iconSet !== 'phosphor'}>
									{#each PHOSPHOR_STYLES as w (w)}<option value={w}>{w[0]!.toUpperCase() + w.slice(1)}</option>{/each}
								</select>
							</div>
							<div class="icon-grid" role="group" aria-label="Icons">
								{#each iconResults as r (r.set + r.name)}
									<button aria-pressed={values.iconName === iconKey(r)} aria-label={r.label} title="{r.label} · {SET_NAMES[r.set]}" onclick={() => pickIcon(r)}>
										{#if r.mono}<i class="mono" style:mask-image="url({iconSrc(r)})"></i>{:else}<img src={iconSrc(r)} alt="" loading="lazy" onerror={(e) => ((e.currentTarget as HTMLImageElement).style.visibility = 'hidden')} />{/if}
									</button>
								{:else}
									<p class="note">No icons match.</p>
								{/each}
							</div>
						</div>
					{:else if f.kind === 'picture'}
						<div class="picture">
							<div class="picture-row">
								{#if values[f.key]}<img class="preview" src={String(values[f.key])} alt="Icon in use" />{/if}
								<!-- URL: the address box and Get, greyed out for File (whose picker opens from the File choice); the Logo's Your own has both. -->
								<input class="input" type="url" aria-label="Picture address" placeholder="https://…/logo.png" disabled={!byAddress()} bind:value={pictureUrl} onkeydown={(e) => e.key === 'Enter' && pictureFromUrl(f.key)} />
								<button class="btn small" disabled={!byAddress() || !pictureUrl.trim()} onclick={() => pictureFromUrl(f.key)}>Get</button>
							</div>
							{#if pictureError}<p class="note" role="alert">{pictureError}</p>{/if}
						</div>
					{:else if f.kind === 'connection'}
						{@const mine = connections.filter((c) => [f.service].flat().includes(c.kind))}
						<label class="line"><span class="caption">{f.label}{#if !mine.length}<small>None yet: add one in Settings → Connections.</small>{/if}</span>
							<select class="input" aria-label={f.label} bind:value={values[f.key]} onchange={changed} disabled={!mine.length}>
								<option value="">{mine.length ? 'Pick one…' : 'None'}</option>
								{#each mine as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
							</select>
						</label>
					{:else if f.kind === 'topics'}
						<TopicsField topics={values.topics} countries={values.countries} span={values.span} kinds={values.kinds} amount={values.amount} onset={(k, v) => { values[k] = v; changed(); }} />
					{:else if f.kind === 'channels'}
						<YouTubeField channels={values.channels} onset={(k, v) => { values[k] = v; changed(); }} />
					{:else if f.kind === 'checkin'}
						<BackupsField address={values.address} onset={(k, v) => { values[k] = v; changed(); }} />
					{:else if f.kind === 'bills'}
						<BillsField bills={values.bills} onset={(k, v) => { values[k] = v; changed(); }} />
					{:else if f.kind === 'dashlist'}
						<DashListField roles={moduleTile.roles} auto={moduleTile.accent} onset={(k, v) => { values[k] = v; changed(); }} />
					{:else if f.kind === 'aimodel'}
						<AiModelField connection={values.connection} model={values.model} onset={(k, v) => { values[k] = v; changed(); }} />
					{:else if f.kind === 'entities'}
						<EntitiesField connection={values.connection} entities={values.entities} onset={(k, v) => { values[k] = v; changed(); }} />
					{:else if f.kind === 'disks'}
						<DisksField names={values.names} hidden={values.hidden} only={values.only} face={values.face} onset={(k, v) => { values[k] = v; changed(); }} />
					{:else if f.kind === 'window'}
						<WindowField label={f.label} value={values[f.key]} self={existing?.id} onset={(v) => { values[f.key] = v; changed(); }} />
					{:else if f.kind === 'google'}
						<GoogleField value={values[f.key]} onset={(v) => { values[f.key] = v; changed(); }} />
					{:else if f.kind === 'chips'}
						<!-- Several short choices as chips (DESIGN, Controls: quick buttons); each click puts one in or takes it out. -->
						{@const on = String(values[f.key] ?? '').split(',').filter(Boolean)}
						<div class="group" role="group" aria-label={f.label}>
							<span class="caption">{f.label}{#if f.hint}<small>{f.hint}</small>{/if}</span>
							<div class="chips">
								{#each f.options as [v, l] (v)}<button class="chip" aria-pressed={on.includes(v)} onclick={() => { values[f.key] = (on.includes(v) ? on.filter((x) => x !== v) : [...on, v]).join(','); changed(); }}>{l}</button>{/each}
							</div>
						</div>
					{:else if f.kind === 'help'}
						<!-- Instructions fold away (owner, 2026-10-19): only the title and an arrow until clicked. -->
						<details class="help" role="note" aria-label={f.label}>
							<summary><span class="caption">{f.label}</span><Icon name="down" /></summary>
							<p>{f.intro}</p>
							{#if f.steps.length}<ol>
								{#each f.steps as [text, link], i (i)}<li>{text}{#if link} <a href={link} target="_blank" rel="noreferrer">{new URL(link).hostname.replace(/^www\./, '')} ↗</a>{/if}</li>{/each}
							</ol>{/if}
						</details>
					{:else if f.kind === 'dots'}
						<DotsField value={values[f.key]} label={f.label} onset={(v) => { values[f.key] = v; changed(); }} />
					{:else if f.kind === 'clear'}
						{@const empty = values[f.key] === template(templateId)?.defaults[f.key]}
						<div class="line"><span class="caption">{f.label}{#if f.hint}<small>{empty ? 'Empty' : f.hint}</small>{/if}</span>
							<button class="btn small" disabled={empty} onclick={() => { values[f.key] = template(templateId)!.defaults[f.key]!; changed(); }}>Clear</button>
						</div>
					{:else if f.kind === 'textarea'}
						<label><span class="caption">{f.label}</span><textarea class="input" rows="4" bind:value={values[f.key]} oninput={changed}></textarea></label>
						{#if f.hint}<p class="note">{f.hint}</p>{/if}
					{:else}
						<label><span class="caption">{f.label}{#if f.hint}<small>{f.hint}</small>{/if}</span><input class="input" type={f.kind === 'url' ? 'url' : f.kind === 'date' ? 'date' : 'text'} bind:value={values[f.key]} oninput={changed} /></label>
					{/if}
					</fieldset>
				{/each}
				</div>
				{/each}
			</section>
			{/if}
		{/if}

		{#if picked && !choosing}
		<section class="card" bind:this={tileCard}>
			<h3>Tile</h3>
			<TileFields background={moduleLook.background} radius={moduleLook.radius} solid={moduleLook.solid} space={moduleLook.space} pair={moduleLook.pair} inner {solidOff} {look} onchange={(c) => setModuleLook(c as Partial<ModuleLook>)} />
			<label class="switch"><input type="checkbox" checked={moduleLook.locked} onchange={(e) => setModuleLook({ locked: e.currentTarget.checked })} /><span class="track"></span>Lock in place</label>
			<label class="switch"><input type="checkbox" checked={moduleLook.hidePhone} onchange={(e) => setModuleLook({ hidePhone: e.currentTarget.checked })} /><span class="track"></span>Hide on phone</label>
		</section>
		{/if}
	{:else}
		<section class="card">
			<Warning><strong>Code here runs inside your dashboard.</strong> It can read, change and delete your
				modules and snapshots, and send them to other websites. Only use code you wrote yourself or fully
				trust; never paste code from strangers. If a module freezes the dashboard, open it with
				<code>?safe</code> at the end of the address (for example <code>localhost:5173/?safe</code>): Advanced
				modules are then switched off, so you can fix or remove it.</Warning>
			<p class="hint">
				The module's CSS stays inside it (<code>:host</code> is the module's box) and its code has its own
				names; <code>document.querySelector</code> finds elements inside the module. Errors are shown in the
				module. Its size is in the CSS variables <code>--w</code> and <code>--h</code>, and in
				<code>gro.size</code> with a <code>gro:size</code> event when it changes. <code>gro.set(key, value)</code>
				saves a value, read back from <code>gro.values</code>. Pressing on text fields or anything with the class
				<code>gro-interactive</code> stays in the module; pressing anywhere else drags it. Editing here locks
				the Simple form.
			</p>
			<!-- The script's language (owner, 2026-10-27): TypeScript is translated before it runs (script.ts). -->
			<div class="line"><span class="caption">Script in</span>
				<div class="seg" role="group" aria-label="Script in">
					<button aria-pressed={code.lang !== 'ts'} onclick={() => ((code.lang = undefined), (edited = true))}>JavaScript</button>
					<button aria-pressed={code.lang === 'ts'} onclick={() => ((code.lang = 'ts'), (edited = true))}>TypeScript</button>
				</div>
			</div>
			{#each ['html', 'css', 'js'] as const as k (k)}
				<label><span class="caption">{k === 'js' ? (code.lang === 'ts' ? 'TS' : 'JS') : k.toUpperCase()}</span><textarea class="input code" rows={k === 'css' ? 8 : 6} spellcheck="false" bind:value={code[k]} oninput={() => (edited = true)}></textarea></label>
			{/each}
		</section>
		{#if ownEntry}
			<section class="card" aria-label="My module">
				<h3>My module</h3>
				<p class="hint">{ownEntry.imported ? 'From a file: it runs sealed off, reaching gro only through gro.values, gro.set, gro.fetch, gro.size and gro.open. ' : ''}Save keeps a change to its code, or its name, for every copy; each copy keeps its own settings.</p>
				<label><span class="caption">Name in My modules</span><input class="input" maxlength="40" value={ownName || ownEntry.name} oninput={(e) => (ownName = e.currentTarget.value)} /></label>
				<div class="own-actions">
					<button class="btn small" onclick={() => exportOwn(ownEntry)}><Icon name="download" />Export</button>
					<button class="btn small ghost" onclick={() => deleteOwnModule(ownEntry)}><Icon name="trash" />Delete from My modules</button>
				</div>
			</section>
		{:else if making}
			<!-- Make module: what it is called and wears in My modules; Save keeps it there and places it. -->
			<section class="card" aria-label="Make module">
				<h3>Make module</h3>
				<p class="hint">Change the example above into your own. Save keeps it in My modules (New module), to place again and to share, and puts it here. How to write one: docs/MAKING-A-MODULE.md.</p>
				<label><span class="caption">Name</span><input class="input" maxlength="40" placeholder="My module" bind:value={name} /></label>
				<div class="group">Icon</div>
				<div class="own-icons" role="group" aria-label="Icon">
					{#each OWN_ICONS as i (i)}<button aria-pressed={ownIcon === i} aria-label={i} onclick={() => (ownIcon = i)}><Icon name={i} /></button>{/each}
				</div>
				<label><span class="caption">What it does</span><input class="input" maxlength="300" placeholder="A line for the Type list" bind:value={ownAbout} /></label>
			</section>
		{:else if onown}
			<!-- Save as my module (owner, 2026-10-27): kept under the Name, in New module's Type list, shareable as a file. -->
			<section class="card" aria-label="Save as my module">
				<h3>Save as my module</h3>
				<p class="hint">Keep this module under its Name, with an icon, to place again from New module (every copy runs this code), and to share as a file.</p>
				<div class="group">Icon</div>
				<div class="own-icons" role="group" aria-label="Icon">
					{#each OWN_ICONS as i (i)}<button aria-pressed={ownIcon === i} aria-label={i} onclick={() => (ownIcon = i)}><Icon name={i} /></button>{/each}
				</div>
				<label><span class="caption">What it does</span><input class="input" maxlength="300" placeholder="A line for the Type list" bind:value={ownAbout} /></label>
				<button class="btn primary" disabled={savingOwn} onclick={saveAsOwn}><Icon name="star" />Save as my module</button>
			</section>
		{/if}
	{/if}
</div>

<footer>
	{#if choosing && onimport}
		<!-- Import module (owner, 2026-10-27): a `.gro-module` file into My modules, where Advanced is in Edit. -->
		<input type="file" accept=".gro-module,application/json" hidden aria-label="Module file to import" bind:this={importFile} onchange={(e) => { const f = e.currentTarget.files?.[0]; if (f) importOwnFile(f); e.currentTarget.value = ''; }} />
		<button class="btn ghost small" onclick={() => importFile?.click()}><Icon name="download" />Import module</button>
	{:else if choosing}
		<span></span>
	{:else}
		<div class="sides">
			{#if !existing}<button class="btn ghost small" onclick={() => ((tab = 'simple'), turn(true))}><Icon name="back" />Type</button>{/if}
			{#if asFolder}<span></span>
			{:else if tab === 'simple'}
				<button class="btn ghost small" onclick={() => (tab = 'advanced')}><Icon name="code" />Advanced</button>
				<!-- The Tile card is often below the fold (UI review, owner 2026-11-23): one press to it. -->
				<button class="btn ghost small" onclick={() => tileCard?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><Icon name="chevron" />Tile</button>
			{:else if !making}
				<button class="btn ghost small" onclick={() => (tab = 'simple')}><Icon name="back" />Simple</button>
			{/if}
		</div>
	{/if}
	<!-- Nothing to save on the Type list: Cancel and Save come with a kind (UI review #5); Esc and ✕ close it. -->
	{#if picked && !choosing}
		<div class="actions">
			<button class="btn" onclick={oncancel}>Cancel</button>
			<button class="btn primary" onclick={save}>Save</button>
		</div>
	{/if}
</footer>

<style>
	/* A Text's words: as many lines as written. */
	textarea.words {
		resize: vertical;
		font: inherit;
		line-height: 1.4;
	}

	.sides {
		display: flex;
		gap: 4px;
	}

	.body {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 4px 16px 12px;
		overflow-y: auto;
	}

	footer {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 10px 16px 14px;
	}

	.actions {
		margin-left: auto;
		display: flex;
		gap: 8px;
	}

	h3 {
		font-size: calc(15px * var(--text-scale, 1));
	}

	.name-row {
		display: flex;
		align-items: center;
		gap: 16px;
	}

	.name-row .name {
		flex: 1;
	}

	/* One field of a type's settings. Not usable right now (a picture address while the icon is the site's
	   own): still shown, greyed out. */
	fieldset.field {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	fieldset.field:disabled {
		opacity: 0.4;
	}

	/* A group of a type's settings: its name, then its fields, on a shade of its own (no lines). Folded: only its
	   greyed name. Ungrouped fields sit in the card as they always have. */
	.flat {
		display: contents;
	}

	.sub {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 12px 14px 14px;
		border-radius: var(--radius-sm);
		background: color-mix(in srgb, var(--text) 6%, transparent); /* a shade of the card, lighter than its fields' wells */
	}

	.sub h4 {
		margin: 0;
		font-size: calc(1em - 1px);
		font-weight: 700;
	}

	.sub.folded {
		padding-block: 10px;
		opacity: 0.4;
	}

	.picture {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.picture-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.picture-row .input {
		flex: 1;
		min-width: 0;
	}

	.picture-row :disabled {
		opacity: 0.4;
		pointer-events: none;
	}

	.iconset {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.input.narrow {
		flex: none;
		width: auto;
	}

	/* The icons found: a grid of small wells, the chosen one ringed in the accent colour. */
	.icon-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(38px, 1fr));
		gap: 4px;
		max-height: 210px;
		overflow-y: auto;
	}

	.icon-grid button {
		all: unset;
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		border-radius: var(--radius-sm);
		background: var(--well);
		cursor: pointer;
	}

	.icon-grid button:hover {
		background: color-mix(in srgb, var(--text) 12%, var(--well));
	}

	.icon-grid button[aria-pressed='true'] {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}

	.icon-grid button:focus-visible {
		outline: 2px solid var(--focus);
	}

	.icon-grid .note {
		grid-column: 1 / -1;
	}

	.icon-grid .mono,
	.icon-grid img {
		width: 22px;
		height: 22px;
	}

	.icon-grid .mono {
		background: currentColor;
		mask: center / contain no-repeat;
	}

	.icon-grid img {
		object-fit: contain;
	}

	.preview {
		width: 34px;
		height: 34px;
		object-fit: contain;
	}

	/* Type: one button per kind, its icon over its word. The chosen one is filled, like a segmented picker. */
	/* The Type list (owner, 2026-10-29): a search over every kind on top; the categories down the left, the kinds of
	   the one picked on the right, so nothing scrolls far. On a phone the categories are a row to swipe. */
	.chooser {
		display: grid;
		grid-template-columns: 11rem minmax(0, 1fr);
		align-items: start;
		gap: 12px 16px;
	}

	.find {
		grid-column: 1 / -1;
	}

	.cats {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.cats button {
		all: unset;
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 8px;
		padding: 8px 10px;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}

	.cats button:hover {
		background: var(--well);
	}

	.cats button[aria-pressed='true'] {
		background: var(--text);
		color: var(--base);
		font-weight: 700;
	}

	.cats button:focus-visible {
		outline: 2px solid var(--focus);
	}

	.cats small {
		opacity: 0.6;
		font-variant-numeric: tabular-nums;
	}

	.none {
		grid-column: 1 / -1;
		margin: 8px 0;
		color: var(--page-muted);
	}

	/* Four columns of square cards with big icons (owner, 2026-10-29). The window keeps one size whatever category
	   is shown: room for the fullest, Home Lab with the kinds on TODO, 18, so five rows of four. A card is 8.75rem,
	   smaller on a screen too short for five rows of those. */
	.chooser {
		--card: min(8.75rem, calc((80vh - 15rem) / 5));
	}

	.chooser .types {
		grid-template-columns: repeat(4, var(--card));
		grid-auto-rows: var(--card);
		align-content: start;
		height: calc(5 * var(--card) + 4 * 6px);
	}

	.chooser .types button {
		aspect-ratio: 1;
		box-sizing: border-box;
		justify-content: center;
		gap: 10px;
		padding: 10px 8px;
		font-size: calc(13px * var(--text-scale, 1));
	}

	.chooser .types button :global(svg.i) {
		width: 40px;
		height: 40px;
	}

	@media (max-width: 640px) {
		.chooser {
			grid-template-columns: minmax(0, 1fr);
		}

		.chooser .types {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			grid-auto-rows: auto;
			height: auto;
		}

		.cats {
			flex-direction: row;
			overflow-x: auto;
			scrollbar-width: none;
		}

		.cats button {
			flex: none;
		}
	}

	/* At most five in a row (owner, 2026-10-15; six before), so each square is larger; fewer on a narrow window. */
	.types {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(max(72px, calc((100% - 4 * 6px) / 5)), 1fr));
		gap: 6px;
	}

	.types button {
		all: unset;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		min-width: 0;
		container-type: inline-size;
		padding: 10px 4px 8px;
		border-radius: var(--radius-sm);
		background: var(--well);
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
		cursor: pointer;
	}

	.types button :global(svg.i) {
		width: 22px;
		height: 22px;
	}

	/* The whole name, on two lines if it must (Disk Monitor), broken only between words (owner, 2026-10-15); a
	   word too long for its square (Subscriptions) is set just small enough to fit: its letters (--word) at about
	   0.62 em each, the width of a monospace letter. */
	.types button span {
		max-width: 100%;
		text-align: center;
		line-height: 1.2;
		font-size: min(1em, calc(100cqi / (var(--word) * 0.62)));
	}

	.types button:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}

	.types button:hover {
		color: var(--text);
	}

	.types button[aria-pressed='true'] {
		background: var(--text);
		color: var(--base);
		font-weight: 700;
	}

	.types button:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}

	label:not(.switch) {
		display: flex;
		flex-direction: column;
		gap: 5px;
	}

	label.name {
		flex-direction: row;
		align-items: center;
		gap: 10px;
	}

	label.name .input {
		flex: 1;
	}

	/* A setting on one row: its name on the left, its control on the right (stronger than the column labels above). */
	.line,
	label.line:not(.switch) {
		display: flex;
		flex-direction: row;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}


	.code {
		font-family: ui-monospace, monospace;
		font-size: calc(12px * var(--text-scale, 1));
		line-height: 1.5;
	}

	.locked,
	.marks {
		display: flex;
		gap: 6px;
	}

	/* Make module: always the last tile under My modules, a dashed outline round it (owner, 2026-10-27). */
	.types button.make {
		background: transparent;
		outline: 1.5px dashed var(--page-muted);
		outline-offset: -1.5px;
	}

	.own-actions {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}

	/* Save as my module: its icon picked from gro's own, the chosen one filled (DESIGN, quick buttons). */
	.own-icons {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.own-icons button {
		all: unset;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 8px;
		background: var(--well);
		color: var(--page-muted);
		cursor: pointer;
	}

	.own-icons button[aria-pressed='true'] {
		background: var(--text);
		color: var(--base);
	}

	.own-icons button:focus-visible {
		outline: 2px solid var(--focus);
	}

	/* Several short choices (a field of kind `chips`): the picked ones filled with the text colour (DESIGN). */
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 6px;
	}

	.chip {
		all: unset;
		padding: 4px 10px;
		border-radius: 999px;
		background: var(--well);
		color: var(--page-muted);
		font-size: calc(12px * var(--text-scale, 1));
		cursor: pointer;
	}

	.chip[aria-pressed='true'] {
		background: var(--text);
		color: var(--base);
		font-weight: 700;
	}

	.chip:focus-visible {
		outline: 2px solid var(--focus);
	}

	.note {
		margin: 0;
		font-size: calc(12px * var(--text-scale, 1));
		color: var(--page-muted);
	}

	/* How to set a kind up: a well a step off the card, numbered steps. */
	.help {
		display: grid;
		gap: 6px;
		padding: 12px 14px;
		border-radius: var(--radius-sm);
		background: var(--well);
		font-size: calc(13px * var(--text-scale, 1));
		line-height: 1.5;
	}

	.help p,
	.help ol {
		margin: 0;
	}

	.help summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		list-style: none;
		cursor: pointer;
	}

	.help summary::-webkit-details-marker {
		display: none;
	}

	.help summary :global(svg) {
		flex: none;
		width: 16px;
		height: 16px;
		color: var(--page-muted);
		transition: transform 150ms ease-out;
	}

	.help[open] summary :global(svg) {
		transform: rotate(180deg);
	}

	.help summary:focus-visible {
		outline: 2px solid var(--focus);
		outline-offset: 4px;
		border-radius: 2px;
	}

	.help ol {
		padding-left: 1.3em;
		display: grid;
		grid-template-columns: minmax(0, 1fr); /* long addresses wrap instead of widening a phone's window */
		overflow-wrap: anywhere;
		gap: 4px;
	}

	.help a {
		margin-left: 0.4em;
		color: var(--accent);
		white-space: nowrap;
	}
</style>
