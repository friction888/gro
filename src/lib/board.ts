// A board: one level of modules, their layouts (desktop, tablet, phone) and groups. The dashboard is a
// board, and so is the inside of every folder, so the same rules apply at every level. Pure TypeScript.
//
// Layouts: desktop (`lg`) is always stored. A tablet or phone layout that is empty is generated from the
// desktop one; the first edit on that screen size stores it, and from then on it is kept as edited.
// Groups are checked (members must touch) against the desktop layout only.
import { bounds, firstFree, freeSpot, generateLayout, joinGroup, leaveGroup, phoneColumn, pruneGroups, repairLayout, ROW_UNITS } from '#lib/layout.js';
import { DEFAULT_MODULE_LOOK, type Group, type Layouts, type Module, type Placement } from '#lib/schema.js';
import type { FolderConfig, ModuleConfig } from '#lib/modules/index.js';
import { notePiece, type Piece } from '#lib/modules/pinboard.js';

export type Bp = keyof Layouts;
export type Board = { modules: Module[]; layouts: Layouts; groups: Group[] };

/** A module's settings by its kind. Stored settings are checked per kind by `resolve` (modules/index.ts) before a
 * module is drawn; these only name what is there. */
export const moduleConfig = (m: Module) => m.config as ModuleConfig;
export const folderConfig = (m: Module) => m.config as FolderConfig;
/** The Dashboards tile's Switching and Switching speed (its preset's defaults: grow, 5). */
export const switching = (c: ModuleConfig | undefined) => ({ animation: String(c?.simple?.values.animation ?? 'grow'), speed: Number(c?.simple?.values.speed ?? 5) });

/** The placements shown at breakpoint `bp`: stored if edited there, otherwise generated from desktop. */
export function placementsAt(b: Board, bp: Bp): Placement[] {
	if (bp === 'lg') return b.layouts.lg;
	if (b.layouts[bp]?.length) return repairLayout(b.layouts[bp], b.layouts.lg, ROW_UNITS[bp], b.groups);
	// Ultrawide: the desktop layout as it is, with room on the right; tablet and phone: laid out again, narrower.
	return bp === 'xl' ? b.layouts.lg : generateLayout(b.layouts.lg, ROW_UNITS[bp], b.groups);
}

/** One line of Settings → Phone: a module, or a whole group (`group` its id), and whether it shows on a phone. */
/** `bunch`: a bookmark or folder on its own, kept together with the others of its kind (one line in Settings → Phone). */
export type PhoneUnit = { ids: string[]; group?: string; bunch?: 'bookmarks' | 'folders'; shown: boolean };

/**
 * The dashboard on a phone (owner, 2026-11-23): every module on the desktop, a group as one, in the order of the
 * stored phone layout (top to bottom), the ones not in it after, in desktop reading order. Off: Hide on phone set
 * on the module, its group, or one of the group's members.
 */
export function phoneUnits(b: Board): PhoneUnit[] {
	const lg = new Map(b.layouts.lg.map((p) => [p.moduleId, p]));
	const sm = new Map(b.layouts.sm.map((p) => [p.moduleId, p]));
	const look = (id: string) => b.modules.find((m) => m.id === id)?.look ?? DEFAULT_MODULE_LOOK;
	const grouped = new Set<string>();
	const units: PhoneUnit[] = [];
	for (const g of b.groups) {
		const ids = g.memberIds.filter((id) => lg.has(id));
		if (!ids.length) continue;
		ids.forEach((id) => grouped.add(id));
		units.push({ ids, group: g.id, shown: !g.look?.hidePhone && !ids.some((id) => look(id).hidePhone) });
	}
	const bunchOf = (id: string) => {
		const m = b.modules.find((o) => o.id === id);
		return m?.type === 'folder' ? 'folders' : (m?.config as ModuleConfig | undefined)?.simple?.template === 'bookmark' ? 'bookmarks' : undefined;
	};
	for (const p of b.layouts.lg) if (!grouped.has(p.moduleId)) units.push({ ids: [p.moduleId], bunch: bunchOf(p.moduleId), shown: !look(p.moduleId).hidePhone });
	// Sort key: stored phone spot first (0), else desktop (1); then y, then x.
	const key = (u: PhoneUnit) => {
		const stored = u.ids.flatMap((id) => sm.get(id) ?? []);
		const box = bounds(stored.length ? stored : u.ids.map((id) => lg.get(id)!));
		return [stored.length ? 0 : 1, box.y, box.x];
	};
	const keys = new Map(units.map((u) => [u, key(u)]));
	const sorted = units.sort((a, c) => {
		const [x, y] = [keys.get(a)!, keys.get(c)!];
		return x[0]! - y[0]! || x[1]! - y[1]! || x[2]! - y[2]!;
	});
	// Every bookmark where the first one is, every folder where the first one is (owner, 2026-11-23).
	return sorted.flatMap((u) => (!u.bunch ? [u] : sorted.find((o) => o.bunch === u.bunch) === u ? sorted.filter((o) => o.bunch === u.bunch) : []));
}

/** What a phone shows: the units switched on, each as wide as the phone, one under another. */
export function phonePlacements(b: Board): Placement[] {
	const lg = new Map(b.layouts.lg.map((p) => [p.moduleId, p]));
	return phoneColumn(phoneUnits(b).filter((u) => u.shown).map((u) => u.ids.map((id) => lg.get(id)!)), ROW_UNITS.sm);
}

/** Settings → Phone changed: the order (stored as the phone layout, every unit in it) and each unit on or off. */
export function setPhone(b: Board, units: PhoneUnit[]): Board {
	const lg = new Map(b.layouts.lg.map((p) => [p.moduleId, p]));
	const sm = phoneColumn(units.map((u) => u.ids.flatMap((id) => lg.get(id) ?? [])), ROW_UNITS.sm);
	const off = new Set(units.filter((u) => !u.shown).flatMap((u) => u.ids));
	const groupOff = new Set(units.filter((u) => u.group && !u.shown).map((u) => u.group));
	const inUnits = new Set(units.flatMap((u) => u.ids));
	return {
		...b,
		layouts: { ...b.layouts, sm },
		modules: b.modules.map((m) => (inUnits.has(m.id) && m.look.hidePhone !== off.has(m.id) ? { ...m, look: { ...m.look, hidePhone: off.has(m.id) } } : m)),
		groups: b.groups.map((g) => (!units.some((u) => u.group === g.id) || !!g.look?.hidePhone === groupOff.has(g.id) ? g : { ...g, look: { ...g.look, hidePhone: groupOff.has(g.id) || undefined } }))
	};
}

/** Store `placements` as the layout for `bp`, and re-check groups if it is the desktop layout. */
function withLayout(b: Board, bp: Bp, placements: Placement[], groups = b.groups): Board {
	const layouts = { ...b.layouts, [bp]: placements };
	return { ...b, layouts, groups: bp === 'lg' ? pruneGroups(groups, placements) : groups };
}

/** Modules moved or resized at `bp`. Members that no longer touch their group leave it. */
export function place(b: Board, bp: Bp, moved: Placement[]): Board {
	const at = new Map(moved.map((p) => [p.moduleId, p]));
	return withLayout(b, bp, placementsAt(b, bp).map((p) => at.get(p.moduleId) ?? p));
}

/** Modules moved to `next` at `bp` (one module or a whole group), against `targetId`: all join its group. */
export function merge(b: Board, bp: Bp, next: Placement[], targetId: string, newId: string): Board {
	const at = new Map(next.map((p) => [p.moduleId, p]));
	const placements = placementsAt(b, bp).map((p) => at.get(p.moduleId) ?? p);
	// The moved modules are one module or one group, so joining the first joins them all.
	return withLayout(b, bp, placements, joinGroup(b.groups, next[0]!.moduleId, targetId, newId));
}

/** Module `id` taken out of its group (press and hold). */
export function detach(b: Board, id: string): Board {
	return { ...b, groups: pruneGroups(leaveGroup(b.groups, id), b.layouts.lg) };
}

/** Every stored layout, changed by `fn`. Tablet and phone layouts that are still generated stay empty. */
function eachLayout(layouts: Layouts, fn: (ps: Placement[], bp: Bp) => Placement[]): Layouts {
	const out = { ...layouts };
	for (const bp of ['lg', 'md', 'sm', 'xl'] as const) if (bp === 'lg' || layouts[bp]?.length) out[bp] = fn(layouts[bp] ?? [], bp);
	return out;
}

const bottom = (ps: Placement[]) => Math.max(0, ...ps.map((p) => p.y + p.h));

/** Add a module to every stored layout: at `p` on `bp`, below everything else on the others. */
function addEverywhere(layouts: Layouts, bp: Bp, p: Placement): Layouts {
	const out = eachLayout(layouts, (ps, key) => [...ps, key === bp ? p : { ...p, x: 0, y: bottom(ps), w: Math.min(p.w, ROW_UNITS[key]) }]);
	// Dropped on a tablet or phone layout that was still generated: that counts as its first edit, so store it.
	if (bp !== 'lg' && !layouts[bp]?.length) {
		const generated = placementsAt({ modules: [], layouts: out, groups: [] }, bp).filter((o) => o.moduleId !== p.moduleId);
		out[bp] = [...generated, p];
	}
	return out;
}

/** A folder's desktop layout is 16 columns (32 half-cells) wide: see the folder modal (owner's call). */
export const FOLDER_ROW = 32;

/**
 * Module `id` (or several: a whole group, `id` as a list) dropped on the centre of `targetId`. Onto a folder:
 * added in its first free spot, reading left to right. Onto any other module: both go into a new folder
 * (id `newId`) that takes the target's place on every layout, side by side. A group keeps its shape and
 * stays a group inside the folder (the caller makes sure it fits the folder's width); a single module
 * wider than a folder is trimmed to fit.
 */
export function intoFolder(b: Board, id: string | string[], targetId: string, newId: string): Board {
	const ids = [id].flat();
	const ms = ids.map((x) => b.modules.find((o) => o.id === x)!), t = b.modules.find((o) => o.id === targetId)!;
	const mps = ids.map((x) => b.layouts.lg.find((o) => o.moduleId === x)!), tp = b.layouts.lg.find((o) => o.moduleId === targetId)!;
	const group = ids.length > 1 ? b.groups.find((g) => ids.every((x) => g.memberIds.includes(x))) : undefined;
	// The moved modules at `spot` (their outline's top-left), keeping their shape; a single one trimmed to the folder.
	const box = bounds(mps);
	const w = ids.length === 1 ? Math.min(box.w, FOLDER_ROW) : box.w;
	const at = (spot: { x: number; y: number }) => mps.map((p) => ({ ...p, w: ids.length === 1 ? w : p.w, x: p.x - box.x + spot.x, y: p.y - box.y + spot.y }));
	let modules: Module[], layouts: Layouts;
	if (t.type === 'folder') {
		const inner = openFolder(b, targetId);
		const placed = at(firstFree(inner.layouts.lg, w, box.h, FOLDER_ROW));
		const next = {
			modules: [...inner.modules, ...ms],
			layouts: placed.reduce((ls, p) => addEverywhere(ls, 'lg', p), inner.layouts),
			groups: group ? [...inner.groups, { ...group, memberIds: ids }] : inner.groups
		};
		({ modules, layouts } = updateFolder(b, targetId, next));
		modules = modules.filter((o) => !ids.includes(o.id));
		layouts = eachLayout(layouts, (ps) => ps.filter((o) => !ids.includes(o.moduleId)));
	} else {
		const first = sideBySide([tp]);
		const placed = at(firstFree(first, w, box.h, FOLDER_ROW));
		const config: FolderConfig = {
			title: 'Folder',
			modules: [t, ...ms],
			layouts: { lg: [...first, ...placed], md: [], sm: [], xl: [] },
			groups: group ? [{ ...group, memberIds: ids }] : [],
			// New folders arrange themselves (Flow, owner 2026-10-06), unless a whole group went in: Flow has no groups.
			...(group ? {} : { arrange: 'flow' as const })
		};
		modules = [...b.modules.filter((o) => !ids.includes(o.id) && o.id !== targetId), { id: newId, type: 'folder', look: { ...DEFAULT_MODULE_LOOK, header: true }, config }];
		layouts = eachLayout(b.layouts, (ps) =>
			ps.filter((o) => !ids.includes(o.moduleId)).map((o) => (o.moduleId === targetId ? { ...o, moduleId: newId } : o))
		);
	}
	const groups = pruneGroups(b.groups.map((g) => ({ ...g, memberIds: g.memberIds.filter((x) => !ids.includes(x) && x !== targetId) })), layouts.lg);
	return { modules, layouts, groups };
}

/** Placements laid out in a fresh folder: first free spot each, left to right, trimmed to the folder width. */
function sideBySide(ps: Placement[]): Placement[] {
	const out: Placement[] = [];
	for (const p of ps) {
		const w = Math.min(p.w, FOLDER_ROW);
		out.push({ ...p, w, ...firstFree(out, w, p.h, FOLDER_ROW) });
	}
	return out;
}

/** The board inside folder `folderId`. */
export function openFolder(b: Board, folderId: string): Board {
	const c = folderConfig(b.modules.find((o) => o.id === folderId)!);
	return { modules: c.modules, layouts: c.layouts, groups: c.groups ?? [] };
}

/** Write `inner` back as the contents of folder `folderId`. */
export function updateFolder(b: Board, folderId: string, inner: Board): Board {
	const modules = b.modules.map((o) => {
		if (o.id !== folderId) return o;
		const config: FolderConfig = { ...folderConfig(o), modules: inner.modules, layouts: inner.layouts, groups: inner.groups };
		return { ...o, config };
	});
	return { ...b, modules };
}

/** The board at the end of a chain of open folders. */
export const boardAt = (b: Board, path: string[]): Board => path.reduce(openFolder, b);

/** Replace the board at the end of `path` with `inner`, writing it back through every folder above. */
export function writeAt(b: Board, path: string[], inner: Board): Board {
	if (!path.length) return inner;
	const [id, ...rest] = path;
	return updateFolder(b, id!, writeAt(openFolder(b, id!), rest, inner));
}

/** Take module `id` out of the folder at `path` and put it on the top-level board at `target` (on layout `bp`). */
export function moveOut(b: Board, path: string[], bp: Bp, id: string, target: Placement): Board {
	const inner = boardAt(b, path);
	const m = inner.modules.find((o) => o.id === id)!;
	const layouts = eachLayout(inner.layouts, (ps) => ps.filter((o) => o.moduleId !== id));
	const left: Board = { modules: inner.modules.filter((o) => o.id !== id), layouts, groups: pruneGroups(leaveGroup(inner.groups, id), layouts.lg) };
	const top = writeAt(b, path, left);
	return { ...top, modules: [...top.modules, m], layouts: addEverywhere(top.layouts, bp, target) };
}

/** Give group `id` a title; an empty title removes it. */
export function renameGroup(b: Board, id: string, title: string): Board {
	const t = title.trim();
	return { ...b, groups: b.groups.map((g) => (g.id !== id ? g : t ? { ...g, title: t } : (({ title: _, ...rest }) => rest)(g))) };
}

/** Edit group: its name, and a background and corners for every member (unset: each member's own). */
export function editGroup(b: Board, id: string, title: string, look: NonNullable<Group['look']>): Board {
	const kept = Object.fromEntries(Object.entries(look).filter(([, v]) => v !== undefined));
	const named = renameGroup(b, id, title);
	return { ...named, groups: named.groups.map((g) => (g.id !== id ? g : Object.keys(kept).length ? { ...g, look: kept } : (({ look: _, ...rest }) => rest)(g))) };
}

/** Ungroup all: the group is gone, its members stay where they are, each with its own look again. */
export const ungroup = (b: Board, id: string): Board => ({ ...b, groups: b.groups.filter((g) => g.id !== id) });

/** Folders nest at most this deep: the dashboard (0) holds folders (1), which may hold folders (2), no deeper. */
export const MAX_DEPTH = 2;

/** How many folder levels a module brings with it: 0 for a plain module, 1 for a folder of plain modules, etc. */
export function height(m: Module): number {
	if (m.type !== 'folder') return 0;
	const c = folderConfig(m);
	return 1 + Math.max(0, ...c.modules.map(height));
}

/**
 * Whether dropping module `id` on the centre of `targetId` (on a board `depth` folders deep) keeps folders
 * within MAX_DEPTH. Onto a folder, the module goes one level down; onto anything else, a new folder is made
 * here and both go one level down.
 */
export function canNest(b: Board, depth: number, id: string | string[], targetId: string): boolean {
	const ids = [id].flat();
	const ms = ids.map((x) => b.modules.find((o) => o.id === x)), t = b.modules.find((o) => o.id === targetId);
	if (!t || ms.some((m) => !m)) return false;
	// A group keeps its shape inside a folder, so it must fit the folder's width.
	if (ids.length > 1 && bounds(b.layouts.lg.filter((p) => ids.includes(p.moduleId))).w > FOLDER_ROW) return false;
	const inside = depth + 1; // the level the modules land on
	return ms.every((m) => (t.type === 'folder' ? inside + height(m!) <= MAX_DEPTH : inside + Math.max(height(m!), height(t)) <= MAX_DEPTH));
}

/** A module anywhere on the board, inside folders too. */
export function findModule(b: Board, id: string): Module | undefined {
	for (const m of b.modules) {
		if (m.id === id) return m;
		if (m.type === 'folder') {
			const found = findModule(openFolder(b, m.id), id);
			if (found) return found;
		}
	}
}

/** Change module `id` wherever it is, inside folders too. */
export function updateModule(b: Board, id: string, fn: (m: Module) => Module): Board {
	let out: Board = { ...b, modules: b.modules.map((m) => (m.id === id ? fn(m) : m)) };
	for (const m of out.modules) if (m.type === 'folder') out = updateFolder(out, m.id, updateModule(openFolder(out, m.id), id, fn));
	return out;
}

/** A new module at `p` on layout `bp`; on the other stored layouts it goes below everything else. */
export function addModule(b: Board, bp: Bp, m: Module, p: Placement): Board {
	return { ...b, modules: [...b.modules, m], layouts: addEverywhere(b.layouts, bp, { ...p, moduleId: m.id }) };
}

/**
 * Duplicate (owner's call, 2026-10-01): a copy of module `id` right beside it on layout `bp`, or the first free
 * spot straight down from there. Not in its group. A folder is copied with everything in it.
 */
export function duplicate(b: Board, bp: Bp, id: string, rowUnits: number): Board {
	const m = b.modules.find((o) => o.id === id);
	const p = placementsAt(b, bp).find((o) => o.moduleId === id);
	if (!m || !p) return b;
	const copy = withNewIds(m);
	const spot = freeSpot(placementsAt(b, bp), { x: p.x + p.w, y: p.y, w: p.w, h: p.h }, rowUnits);
	return addModule(b, bp, copy, { moduleId: copy.id, ...spot });
}

/** A deep copy of plain data (structuredClone refuses the page's live Svelte state). */
const copyOf = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** `m` with a new id, and a folder's whole contents with new ids too (placements and groups follow). */
function withNewIds(m: Module): Module {
	const id = crypto.randomUUID();
	if (m.type !== 'folder') return { ...copyOf(m), id };
	const c = folderConfig(m);
	const ids = new Map<string, string>();
	const modules = c.modules.map((o) => {
		const n = withNewIds(o);
		ids.set(o.id, n.id);
		return n;
	});
	const re = (ps: Placement[]) => ps.map((p) => ({ ...p, moduleId: ids.get(p.moduleId) ?? p.moduleId }));
	const layouts = { lg: re(c.layouts.lg), md: re(c.layouts.md), sm: re(c.layouts.sm), xl: re(c.layouts.xl ?? []) };
	const groups = (c.groups ?? []).map((g) => ({ ...copyOf(g), id: crypto.randomUUID(), memberIds: g.memberIds.map((i) => ids.get(i) ?? i) }));
	return { ...copyOf(m), id, config: { ...c, modules, layouts, groups } };
}

/**
 * Move to / Duplicate to another dashboard (owner, 2026-10-18): modules `ids` of board `from` (one module, or a whole
 * group) added to board `to` as one block, keeping their shapes and places to each other: at the first free spot on
 * its desktop layout, below everything on its other stored layouts. A whole group arrives as the same group (its
 * name and look too). Always with new ids (a folder's contents too), so a module moved there and back, or undone
 * here, never meets itself. Moving is this, then removing them from `from`.
 */
export function bring(to: Board, from: Board, ids: string[]): Board {
	const ps = from.layouts.lg.filter((p) => ids.includes(p.moduleId));
	const mods = ids.map((id) => from.modules.find((m) => m.id === id));
	if (ps.length !== ids.length || mods.some((m) => !m)) return to;
	const box = bounds(ps);
	const spot = firstFree(to.layouts.lg, box.w, box.h, ROW_UNITS.lg);
	const copies = mods.map((m) => withNewIds(m!));
	const idOf = new Map(ids.map((id, i) => [id, copies[i]!.id]));
	// ponytail: on a stored tablet or phone layout a block wider than the row is squeezed to its edge, not rearranged
	const layouts = eachLayout(to.layouts, (taken, key) => {
		const [x0, y0, cols] = key === 'lg' ? [spot.x, spot.y, ROW_UNITS.lg] : [0, bottom(taken), ROW_UNITS[key]];
		return [...taken, ...ps.map((p) => ({ moduleId: idOf.get(p.moduleId)!, x: Math.max(0, Math.min(x0 + p.x - box.x, cols - p.w)), y: y0 + p.y - box.y, w: Math.min(p.w, cols), h: p.h }))];
	});
	const g = ids.length > 1 ? from.groups.find((o) => ids.every((id) => o.memberIds.includes(id))) : undefined;
	const groups = g ? [...to.groups, { ...copyOf(g), id: crypto.randomUUID(), memberIds: ids.map((id) => idOf.get(id)!) }] : to.groups;
	return { ...to, modules: [...to.modules, ...copies], layouts, groups };
}

/** Every place a module can go, for the browser extension's menu: the dashboard (path []) and each folder,
 * folders inside folders after their folder. `depth` is how many folders deep. */
export function places(b: Board, path: string[] = []): { path: string[]; title: string; depth: number }[] {
	const here = path.length ? [] : [{ path, title: 'Dashboard', depth: 0 }];
	return [
		...here,
		...b.modules
			.filter((m) => m.type === 'folder')
			.flatMap((m) => {
				const inner = [...path, m.id];
				return [{ path: inner, title: folderConfig(m).title || 'Folder', depth: inner.length }, ...places(openFolder(b, m.id), inner)];
			})
	];
}

/** Module `m` in the first free spot of the board at `path`, reading left to right (the extension's "Save to"). */
export function addAt(b: Board, path: string[], m: Module, w = 4, h = 4): Board {
	const inner = boardAt(b, path);
	const spot = firstFree(inner.layouts.lg, w, h, path.length ? FOLDER_ROW : ROW_UNITS.lg);
	return writeAt(b, path, addModule(inner, 'lg', m, { moduleId: m.id, ...spot, w, h }));
}

/** Remove module `id` from this board: its placement on every layout, and its group membership. */
export function removeModule(b: Board, id: string): Board {
	const layouts = eachLayout(b.layouts, (ps) => ps.filter((p) => p.moduleId !== id));
	return { modules: b.modules.filter((m) => m.id !== id), layouts, groups: pruneGroups(leaveGroup(b.groups, id), layouts.lg) };
}

/**
 * Hidden folders (owner, 2026-10-21): a folder can have no tile on its board (it is opened from a click elsewhere,
 * or from Settings → Folders). Hiding takes its places out of every layout and its group; showing gives it a tile
 * again at the first free spot of the desktop layout (every other layout follows the desktop one).
 */
export function hideModule(b: Board, id: string): Board {
	const layouts = Object.fromEntries(Object.entries(b.layouts).map(([bp, ps]) => [bp, (ps as Placement[]).filter((p) => p.moduleId !== id)])) as Layouts;
	const modules = b.modules.map((m) => (m.id === id ? { ...m, look: { ...m.look, hidden: true } } : m));
	return { ...b, modules, layouts, groups: pruneGroups(b.groups, layouts.lg) };
}

export function showModule(b: Board, id: string, rowUnits = ROW_UNITS.lg, size = { w: 4, h: 4 }): Board {
	const modules = b.modules.map((m) => (m.id === id ? { ...m, look: { ...m.look, hidden: false } } : m));
	if (b.layouts.lg.some((p) => p.moduleId === id)) return { ...b, modules };
	// The desktop layout, and the tablet's and phone's where they have their own (else they follow the desktop's).
	const add = (ps: Placement[], row: number) => [...ps, { moduleId: id, ...freeSpot(ps, { x: 0, y: 0, w: Math.min(size.w, row), h: size.h }, row) }];
	const layouts = { ...b.layouts, lg: add(b.layouts.lg, rowUnits) };
	for (const bp of ['md', 'sm', 'xl'] as const) if (b.layouts[bp]?.length) layouts[bp] = add(b.layouts[bp], ROW_UNITS[bp]);
	return { ...b, modules, layouts };
}

// board (owner, 2026-10-23): Notes dropped on a board tile, as on a folder, leave the board and land on its Landing board.
const simpleOf = (m: Module | undefined) => (m?.type === 'module' && !moduleConfig(m).edited ? moduleConfig(m).simple : undefined);
/** Whether `id` is a board tile. */
export const isBoard = (b: Board, id: string) => simpleOf(b.modules.find((m) => m.id === id))?.template === 'board';
/** Whether every one of `ids` is a Note (all a dragged group holds must be, or none goes). */
export const allNotes = (b: Board, ids: string[]) => ids.every((id) => simpleOf(b.modules.find((m) => m.id === id))?.template === 'note');

/** The Notes `ids` as pieces for board's Landing board (board's boards are kept by gro's server, one for every tile). */
export const notePieces = (b: Board, ids: string[]): Omit<Piece, 'x' | 'y'>[] => ids.map((id) => notePiece(id, String(simpleOf(b.modules.find((m) => m.id === id))?.values?.text ?? '')));

/** The values of every board tile on the board, folders' too: where its boards were kept before there was one board. */
export function boardValues(b: Board): Record<string, unknown>[] {
	return b.modules.flatMap((m) => (simpleOf(m)?.template === 'board' ? [simpleOf(m)!.values ?? {}] : m.type === 'folder' ? boardValues(openFolder(b, m.id)) : []));
}

/** The first board tile on the board, reading its modules in order, folders' after theirs (the extension's board). */
export function firstBoard(b: Board): string | undefined {
	for (const m of b.modules) {
		if (simpleOf(m)?.template === 'board') return m.id;
		if (m.type === 'folder') {
			const inner = firstBoard(openFolder(b, m.id));
			if (inner) return inner;
		}
	}
}

/** Every Note on the board, in folders too (a Note's Paper For all). */
export function noteIds(b: Board): string[] {
	return b.modules.flatMap((m) => (simpleOf(m)?.template === 'note' ? [m.id] : m.type === 'folder' ? noteIds(openFolder(b, m.id)) : []));
}
