// The two kinds of thing on a board: a module (code, usually from a Simple preset) and a folder (holds a board).
import { z } from 'zod';
import { Group, Layouts, Module } from '#lib/schema.js';
import { moduleConfig } from '#lib/board.js';
import type { ModuleDef } from '#lib/modules/contract.js';
import Folder from '#lib/modules/Folder.svelte';
import ModuleView from '#lib/modules/ModuleView.svelte';
import { template } from '#lib/modules/simple.js';
export { preset } from '#lib/modules/simple.js';

/** What a module is called, for its header strip and menus: the Name typed in Modules, else a bookmark's
 * title, a header's text, a folder's title, or what kind it is. A name equal to the kind ("Note") was
 * filled in automatically before names were optional, so it counts as none. `headerText` is where the
 * name was kept before Name and Header text were one field. */
/** A text's first line with something on it, without **bold**, *italic*, ==highlight== marks or a ticked "[x] ". */
const firstWords = (text: string) =>
	(text.split('\n').find((l) => l.trim()) ?? '')
		.replace(/^\[[ xX]\] ?/, '')
		.replace(/\*\*|==|\*/g, '')
		.trim();

export function moduleName(m: Module): string {
	const c = (m.config ?? {}) as { name?: string; title?: string; simple?: { values?: Record<string, unknown> } };
	const v = c.simple?.values ?? {};
	const own = m.look?.headerText?.trim() || (c.name !== kindName(m) ? c.name?.trim() : '');
	// A Note with no name of its own: its first line, marks taken out (design pass, 2026-10-24); a hidden Note never
	// shows its words in its name (owner, 2026-10-23).
	const text = v.closed ? '' : firstWords(String(v.text ?? ''));
	const fromPreset = String(v.title ?? text) || (v.url ? String(v.url).replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '') : '');
	return (own || fromPreset || c.title || kindName(m)).trim();
}

/** A folder holds its own mini-dashboard: modules plus layouts, the same shape as a dashboard. */
/** A folder: its title and its own board. `arrange`: Free (tiles where they are put) or Flow (they arrange
 * themselves in rows, a Text starting a new one; owner's call, 2026-10-01). `cover`: what its closed tile
 * shows, set in Edit (FOLDER_FIELDS in simple.ts; owner's call, 2026-10-02). */
export const FolderConfig = z.object({ title: z.string(), modules: z.array(Module), layouts: Layouts, groups: z.array(Group).optional(), arrange: z.enum(['free', 'flow']).optional(), cover: z.record(z.string(), z.unknown()).optional() });

/**
 * A module: its name, its code, and the Simple preset and values it came from, if any. `edited` means the
 * code was changed in the Advanced tab, so the Simple form no longer applies (it is locked).
 */
export const ModuleConfig = z.object({
	name: z.string(),
	code: z.object({ html: z.string(), css: z.string(), js: z.string(), lang: z.enum(['js', 'ts']).optional() }),
	simple: z.object({ template: z.string(), values: z.record(z.string(), z.unknown()) }).optional(),
	edited: z.boolean(),
	/** One of the owner's own modules (My modules, owner 2026-10-27): its code is that one's, kept by gro's server. */
	own: z.string().max(60).optional(),
	/** Code from someone else's export file (security review #3, 2026-11-23): it runs sealed off (SealedModule.svelte). */
	sealed: z.boolean().optional()
});

export type ModuleConfig = z.infer<typeof ModuleConfig>;
export type FolderConfig = z.infer<typeof FolderConfig>;
/** What the Header and Bookmark presets draw directly from (their Simple values). */
export type HeaderConfig = {
	text: string;
	showName?: boolean;
	sizeMode?: string;
	textSize?: number;
	align?: string;
	/** Top, middle or bottom of the tile; wrap: onto more lines instead of ending in "…". */
	valign?: string;
	wrap?: boolean;
	weight?: string;
	/** As typed, CAPITALS or lower; letter spacing in % of the size (-3 as before). */
	case?: string;
	spacing?: number;
	textColour?: string;
	font?: string;
	/** Appearance (textlooks.ts): plain, led, flap, neon or typewriter; scroll and its speed (1 to 10). */
	appearance?: string;
	scroll?: boolean;
	speed?: number;
	/** Seconds before the next page (an empty line between pages; flap, neon, typewriter). */
	pageTime?: number;
	/** A Typewriter's letters struck one by one. */
	typing?: boolean;
	/** The LED sign's own: Random mix, the weather's place, Transparent, Ends, the mark between lines. */
	random?: boolean;
	place?: string;
	clear?: string;
	ends?: string;
	mark?: string;
	ownMark?: string;
	markColour?: string;
};
export type BookmarkConfig = {
	url: string;
	title?: string;
	icon?: string;
	iconSource?: string;
	iconPicture?: string;
	iconName?: string;
	iconMono?: boolean;
	iconColour?: string;
	iconSize?: number;
	nameSize?: number;
	showName?: boolean;
	openIn?: string;
};

// ponytail: max sizes left out until a module needs one
const defs: ModuleDef<any>[] = [
	{ type: 'module', name: 'Module', version: 1, sizes: { min: { w: 1, h: 1 }, default: { w: 4, h: 4 } }, config: ModuleConfig, component: ModuleView },
	{ type: 'folder', name: 'Folder', version: 1, sizes: { min: { w: 1, h: 1 }, default: { w: 2, h: 2 } }, config: FolderConfig, component: Folder }
];

export const registry = new Map(defs.map((d) => [d.type, d]));

/** What a module is called in menus: its preset's name ("Bookmark", "Clock"), or "Module" once hand-edited. */
export function kindName(m: Module): string {
	if (m.type === 'folder') return 'Folder';
	const c = moduleConfig(m);
	return (!c.edited && c.simple && template(c.simple.template)?.name) || 'Module';
}

/**
 * Look up a module's kind and validate its config. Stored data is a trust boundary:
 * an unknown kind or a bad config gives an error the grid can show instead of crashing.
 */
export function resolve(m: Module): { def: ModuleDef; config: unknown } | { error: string } {
	const def = registry.get(m.type);
	if (!def) return { error: `Unknown module type "${m.type}"` };
	const parsed = def.config.safeParse(m.config);
	return parsed.success ? { def, config: parsed.data } : { error: `Invalid ${def.name} settings` };
}
