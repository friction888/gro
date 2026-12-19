// Bringing stored data up to the current schema version (SPEC: snapshots carry schemaVersion so old ones
// can be migrated). Runs on raw JSON before it is checked against the schema.
import { preset } from '#lib/modules/simple.js';
import { SCHEMA_VERSION } from '#lib/schema.js';
import { freeSpot, ROW_UNITS } from '#lib/layout.js';

type Raw = Record<string, any>;

/**
 * Version 1 → 2: every module is the same kind. Header and bookmark modules become modules made from the
 * Header and Bookmark presets; custom modules become plain modules. Folders are converted inside too.
 */
function modulesV2(modules: Raw[]): Raw[] {
	return modules.map((m) => {
		const c = m.config ?? {};
		if (m.type === 'header') return { ...m, type: 'module', config: preset('header', { text: c.text ?? '' }) };
		if (m.type === 'bookmark') return { ...m, type: 'module', config: preset('bookmark', { title: c.title ?? '', url: c.url ?? '', icon: c.icon ?? '' }) };
		if (m.type === 'custom') return { ...m, type: 'module' };
		if (m.type === 'folder') return { ...m, config: { ...c, modules: modulesV2(c.modules ?? []) } };
		return m;
	});
}

/**
 * ikon made part of draw (owner, 2026-10-29): an ikon module becomes a draw (`sketch`) in Icon mode, its icons
 * kept. Folders inside too. Nothing to do once none is left, so it runs on every load.
 */
/**
 * Kinds dropped (owner, 2026-11-16): weave (once noise and pattern), letter, brand, tune; then Snapshot, Habit
 * tracker, Electricity price, Sun and moon, Since you last looked, Running cost, Messages, Wheel, Coin flip. Their tiles go, with
 * their places in every layout and group, folders inside too. Nothing to do once none is left, so it runs on every load.
 */
const DROPPED = ['noise', 'pattern', 'letter', 'brand', 'tune', 'snapshot', 'habits', 'electricity', 'sky', 'since', 'runcost', 'messages', 'wheel', 'coin'];
const isDropped = (m: Raw) => DROPPED.includes(m?.config?.simple?.template);
const hasDropped = (b: Raw): boolean => (b?.modules ?? []).some((m: Raw) => isDropped(m) || (m.type === 'folder' && hasDropped(m.config)));
function dropTools(b: Raw): Raw {
	const gone = new Set((b.modules ?? []).filter(isDropped).map((m: Raw) => m.id));
	const modules = (b.modules ?? []).filter((m: Raw) => !gone.has(m.id)).map((m: Raw) => (m.type === 'folder' ? { ...m, config: dropTools(m.config ?? {}) } : m));
	const layouts = Object.fromEntries(Object.entries(b.layouts ?? {}).map(([bp, list]) => [bp, (list as Raw[]).filter((p) => !gone.has(p.moduleId))]));
	const groups = (b.groups ?? []).map((g: Raw) => ({ ...g, memberIds: (g.memberIds ?? []).filter((id: string) => !gone.has(id)) })).filter((g: Raw) => g.memberIds.length > 1);
	return { ...b, modules, ...(b.layouts && { layouts }), ...(b.groups && { groups }) };
}

const hasIkon = (b: Raw): boolean => (b?.modules ?? []).some((m: Raw) => m.config?.simple?.template === 'ikon' || (m.type === 'folder' && hasIkon(m.config)));
function ikonToDraw(modules: Raw[]): Raw[] {
	return modules.map((m) => {
		if (m.type === 'folder') return { ...m, config: { ...m.config, modules: ikonToDraw(m.config?.modules ?? []) } };
		const s = m.config?.simple;
		if (s?.template !== 'ikon') return m;
		const { drawings, at, ...rest } = s.values ?? {};
		return { ...m, config: { ...m.config, name: m.config.name === 'ikon' ? 'draw' : m.config.name, simple: { template: 'sketch', values: { ...rest, mode: 'icon', ...(drawings ? { icons: drawings } : {}), ...(at ? { iconAt: at } : {}) } } } };
	});
}

/**
 * Panels were removed (owner's call, 2026-10-01). A board's Panels are taken apart: each part becomes a tile of
 * its own (2 x 2 cells) at the Panel's spot, or the first free spot down from there, on every stored layout.
 * Folders inside are done the same way. Nothing to do once no Panel is left, so it runs on every load.
 */
const isPanel = (m: Raw) => m?.type === 'module' && m.config?.simple?.template === 'panel';
const hasPanel = (b: Raw): boolean => (b?.modules ?? []).some((m: Raw) => isPanel(m) || (m.type === 'folder' && hasPanel(m.config)));
function unpackPanels(b: Raw, rows: Record<string, number>): Raw {
	let modules: Raw[] = (b.modules ?? []).map((m: Raw) => (m.type === 'folder' ? { ...m, config: unpackPanels(m.config ?? {}, { lg: 32, md: 32, sm: 12 }) } : m));
	let layouts: Raw = { ...b.layouts };
	let groups: Raw[] = b.groups ?? [];
	for (const panel of modules.filter(isPanel)) {
		const parts: Raw[] = panel.config.parts ?? [];
		modules = [...modules.filter((m) => m !== panel), ...parts];
		groups = groups.map((g) => ({ ...g, memberIds: g.memberIds.filter((id: string) => id !== panel.id) })).filter((g) => g.memberIds.length > 1);
		for (const bp of Object.keys(layouts)) {
			const was: Raw[] = layouts[bp] ?? [];
			const at = was.find((p) => p.moduleId === panel.id);
			let taken = was.filter((p) => p.moduleId !== panel.id);
			if (was.length) // an empty tablet or phone layout is generated from desktop: it stays empty
				for (const part of parts) {
					const want = { x: at?.x ?? 0, y: at?.y ?? Math.max(0, ...taken.map((p) => p.y + p.h)), w: Math.min(4, rows[bp] ?? 48), h: 4 };
					taken = [...taken, { moduleId: part.id, ...freeSpot(taken as never, want, rows[bp] ?? 48) }];
				}
			layouts = { ...layouts, [bp]: taken };
		}
	}
	return { ...b, modules, layouts, groups };
}

/**
 * Countdown became a module of its own (owner's call, 2026-10-03; it was a kind of Timer), and a Timer again
 * (owner, 2026-11-16) counting down To a date (`counts`). An old Timer set to Countdown becomes such a Timer; one from before there was one date per tile keeps its first date (every year
 * when written without a year) and that date's name. Folders inside too; nothing to do once none is left.
 */
const isTimerCountdown = (m: Raw) => m?.type === 'module' && m.config?.simple?.template === 'timer' && m.config.simple.values?.mode === 'countdown';
const hasTimerCountdown = (b: Raw): boolean => (b?.modules ?? []).some((m: Raw) => isTimerCountdown(m) || (m.type === 'folder' && hasTimerCountdown(m.config)));
function splitCountdowns(b: Raw): Raw {
	const modules = (b.modules ?? []).map((m: Raw) => {
		if (m.type === 'folder') return { ...m, config: splitCountdowns(m.config ?? {}) };
		if (!isTimerCountdown(m)) return m;
		const v = m.config.simple.values;
		const first = String(v.dates ?? '').split('\n').map((l) => l.trim().match(/^(?:(\d{4})-)?(\d{1,2})-(\d{1,2})\s*(.*)$/)).find(Boolean);
		const pad = (n: string) => n.padStart(2, '0');
		const fromList = first ? { date: `${first[1] ?? new Date().getFullYear()}-${pad(first[2]!)}-${pad(first[3]!)}`, yearly: !first[1], title: v.title || first[4] || '' } : {};
		const { mode: _m, dates: _d, seconds: _s, minutes: _n, sound: _o, endsAt: _e, ...rest } = v;
		return { ...m, config: { ...m.config, simple: { template: 'timer', values: { showName: true, ...rest, counts: 'date', ...(v.date ? {} : fromList) } } } };
	});
	return { ...b, modules };
}

/**
 * Kinds merged into others (owner, 2026-11-16), their settings kept: a Countdown (its own kind 2026-10-03 to
 * 2026-11-16) becomes a Timer counting down To a date; a Public IP a Network Monitor with its IP on. Folders
 * inside too; nothing to do once none is left. A Checklist becomes a Note shown as a Checklist; a print a draw.
 */
/** A Checklist's stored items as a Note's lines (`[x] ` before a done one). */
function checkLines(raw: unknown): string {
	try {
		const list = JSON.parse(String(raw || '[]'));
		return Array.isArray(list) ? list.filter((x) => typeof x?.text === 'string').map((x) => (x.done ? `[x] ${x.text}` : x.text)).join('\n') : '';
	} catch {
		return '';
	}
}
const MERGED: Record<string, (v: Raw) => [template: string, values: Raw]> = {
	countdown: (v) => ['timer', { ...v, counts: 'date' }],
	publicip: (v) => ['network', { ip: true, ...(v.blur ? { blur: true } : {}) }],
	// A print (2026-10-28 to 2026-11-16) becomes a draw on its tab's mode (Photo's on Print): its print and poster kept.
	raster: (v) => {
		const { tab, ...rest } = v;
		return ['sketch', { ...rest, mode: tab === 'poster' ? 'poster' : 'print' }];
	},
	// A Checklist (2026-10-29 to 2026-11-16) becomes a Note shown as a Checklist: a line each, done ones ticked.
	checklist: (v) => ['note', { text: checkLines(v.items), showAs: 'checklist' }],
	// An LED Sign (2026-10-07 to 2026-11-30) becomes a Text in its LED sign appearance, scrolling: its lines the
	// Text's words, CAPITALS its Case, Colour its Text colour; the rest kept. Its old defaults first (stored slim).
	led: (raw) => {
		const { lines, caps, colour, ...v }: Raw = { lines: 'Hello {name}!\n{time}  {weather}\n{quote}', colour: 'primary', place: 'Stockholm', speed: 5, ...raw };
		return ['header', { ...v, text: lines, appearance: 'led', scroll: true, textColour: colour, ...(caps && { case: 'upper' }) }];
	}
};
/** Icon was a mode of draw until 2026-11-16: its icons join Shapes' drawings, and the saved ones stay in the icon
 * picker as own icons (`ownIcons`, ownicons.ts), the whole 24 × 24 square framed. */
const hasIcons = (m: Raw) => m?.config?.simple?.template === 'sketch' && 'icons' in (m.config.simple.values ?? {});
function iconsIntoShapes(v: Raw): Raw {
	const list = (raw: unknown): Raw[] => {
		try {
			const x = JSON.parse(String(raw || '[]'));
			return Array.isArray(x) ? x : [];
		} catch {
			return [];
		}
	};
	const { icons, iconAt: _a, ...rest } = v;
	const drawn = list(icons).filter((d) => Array.isArray(d?.shapes) && d.shapes.length);
	const saved = drawn.filter((d) => d.saved && typeof d.id === 'string').map((d) => ({ id: d.id, name: String(d.name ?? ''), kind: 'grid', data: d, box: [0, 0, Number(d.cols) || 24] }));
	const drawings = [...list(v.drawings), ...drawn.map(({ saved: _s, ...d }) => d)];
	return { ...rest, ...(drawings.length && { drawings: JSON.stringify(drawings) }), ...(saved.length && { ownIcons: JSON.stringify([...list(v.ownIcons), ...saved]) }), ...(v.mode === 'icon' && { mode: 'grid' }) };
}
/** A Network Monitor that showed only its Public IP (`show`, a few hours on 2026-11-16) has its IP on instead. */
const showIp = (m: Raw) => m?.config?.simple?.template === 'network' && 'show' in (m.config.simple.values ?? {});
const hasMerged = (b: Raw): boolean => (b?.modules ?? []).some((m: Raw) => m?.config?.simple?.template in MERGED || showIp(m) || hasIcons(m) || (m.type === 'folder' && hasMerged(m.config)));
function mergeKinds(modules: Raw[]): Raw[] {
	return modules.map((m) => {
		if (m.type === 'folder') return { ...m, config: { ...m.config, modules: mergeKinds(m.config?.modules ?? []) } };
		const s = m.config?.simple;
		if (hasIcons(m)) return { ...m, config: { ...m.config, simple: { ...s, values: iconsIntoShapes(s.values) } } };
		if (showIp(m)) {
			const { show, place: _p, provider: _r, ...v } = s.values;
			return { ...m, config: { ...m.config, simple: { ...s, values: { ...v, ...(show === 'ip' && { ip: true }) } } } };
		}
		if (!s || !(s.template in MERGED)) return m;
		const [template, values] = MERGED[s.template]!(s.values ?? {});
		// A Text's words are its Name: an old sign's own name would take them over in Modules.
		return { ...m, config: { ...m.config, ...(s.template === 'led' && { name: '' }), simple: { template, values } } };
	});
}

/**
 * Version 2 → 3 (owner, 2026-10-21): a Timer's and a Countdown's name is the band every module has (Show in Edit),
 * no longer small words of their own under the time or the number. One that showed its name gets the band, so it
 * keeps showing; their own Show (`showName`) goes.
 */
function nameBands(b: Raw): Raw {
	const modules = (b.modules ?? []).map((m: Raw) => {
		if (m?.type === 'folder') return { ...m, config: nameBands(m.config ?? {}) };
		const t = m?.config?.simple?.template;
		if (m?.type !== 'module' || (t !== 'timer' && t !== 'countdown')) return m;
		const { showName, ...values } = m.config.simple.values ?? {};
		const shown = showName !== false && String(values.title ?? '').trim() !== '';
		return { ...m, look: { ...m.look, ...(shown && { header: true }) }, config: { ...m.config, simple: { ...m.config.simple, values } } };
	});
	return { ...b, modules };
}

/** A "+" reaching nearly the whole box, as a one-colour picture (Plus modules become Icon / Logo / Pic showing it). */
export const PLUS_PICTURE = '/plus.svg'; // static/plus.svg

/**
 * Version 3 → 4 (owner, 2026-10-21): Picture and Logo are one kind, Icon / Logo / Pic (stored as `picture`); a Logo
 * becomes one showing gro's logo or its own picture, as it looked; Plus (stored as `add`) becomes one showing a "+"
 * that opens New module; a click that opened Settings is a click that opens a window, Settings.
 */
function oneKindOfPicture(b: Raw): Raw {
	const modules = (b.modules ?? []).map((m: Raw) => {
		if (m?.type === 'folder') return { ...m, config: oneKindOfPicture(m.config ?? {}) };
		const s = m?.config?.simple;
		if (m?.type !== 'module' || !s) return m;
		if (s.template === 'grologo') {
			const { logo, logoColour, ...v } = s.values ?? {};
			const values = { ...v, iconSource: logo === 'file' ? 'file' : 'gro', logo: logo === 'icon' ? 'icon' : 'letters', fit: 'fit', iconSize: 100, ...(logoColour !== undefined && { iconColour: logoColour }), ...(v.click === 'settings' && { click: 'window', win: 'settings' }) };
			return { ...m, config: { ...m.config, simple: { template: 'picture', values } } };
		}
		if (s.template === 'add') {
			const values = { iconSource: 'icon', iconName: 'plus', iconMono: true, iconPicture: PLUS_PICTURE, iconSize: Math.min(100, Number(s.values?.plusSize) || 84), click: 'window', win: 'new' }; // made Open in version 5
			return { ...m, config: { ...m.config, simple: { template: 'picture', values } } };
		}
		return m;
	});
	return { ...b, modules };
}

/**
 * Version 4 → 5 (owner, 2026-10-21, second round): an Icon / Logo / Pic shows a Picture (File or URL), an Icon or a
 * Logo (gro's letters or icon, or Your own: what was a file kept as SVG); and On a click is Nothing, A site or Open,
 * one list (what was A window, and A module as `module:<id>`).
 */
function pictureChoices(b: Raw): Raw {
	const modules = (b.modules ?? []).map((m: Raw) => {
		if (m?.type === 'folder') return { ...m, config: pictureChoices(m.config ?? {}) };
		const s = m?.config?.simple;
		if (m?.type !== 'module' || s?.template !== 'picture') return m;
		const { target, ...v } = s.values ?? {};
		const src = v.iconSource ?? 'file';
		const face = src === 'icon' ? 'icon' : src === 'gro' || (src === 'file' && v.logoSvg) ? 'logo' : 'pic';
		const values = {
			...v,
			face,
			...(src === 'gro' && { iconSource: 'file' }),
			...(face === 'logo' && src !== 'gro' && { logo: 'own' }),
			...(v.click === 'window' && { click: 'open' }),
			...(v.click === 'module' && { click: 'open', win: `module:${target ?? ''}` }),
			...(v.click === 'settings' && { click: 'open', win: 'settings' })
		};
		return { ...m, config: { ...m.config, simple: { ...s, values } } };
	});
	return { ...b, modules };
}

/** A stored dashboard, brought up to the current version. */
export function migrateDashboard(d: Raw): Raw {
	if (d?.schemaVersion === 1) d = { ...d, schemaVersion: 2, modules: modulesV2(d.modules ?? []) };
	if (hasPanel(d)) d = unpackPanels(d, ROW_UNITS);
	if (hasTimerCountdown(d)) d = splitCountdowns(d);
	if (hasIkon(d)) d = { ...d, modules: ikonToDraw(d.modules ?? []) };
	if (hasDropped(d)) d = dropTools(d);
	if (d?.schemaVersion === 2) d = { ...nameBands(d), schemaVersion: 3 };
	if (hasMerged(d)) d = { ...d, modules: mergeKinds(d.modules ?? []) };
	if (d?.schemaVersion === 3) d = { ...oneKindOfPicture(d), schemaVersion: 4 };
	if (d?.schemaVersion === 4) d = { ...pictureChoices(d), schemaVersion: 5 };
	return d;
}

/** A stored snapshot, brought up to the current version (its dashboard too). */
export function migrateSnapshot(s: Raw): Raw {
	if (s?.schemaVersion === SCHEMA_VERSION && s.dashboard?.schemaVersion === SCHEMA_VERSION && !hasPanel(s.dashboard) && !hasTimerCountdown(s.dashboard) && !hasIkon(s.dashboard) && !hasDropped(s.dashboard) && !hasMerged(s.dashboard)) return s;
	return { ...s, schemaVersion: SCHEMA_VERSION, dashboard: migrateDashboard(s.dashboard) };
}
