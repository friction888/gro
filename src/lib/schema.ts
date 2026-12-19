// Shared schema: one definition gives both TypeScript types and runtime validation.
// See docs/SPEC.md section 4.
import { PAINT_VALUE } from '#lib/modules/paint.js';
import { z } from 'zod';

export const SCHEMA_VERSION = 5; // 2: every module is the same kind; 3: Timer and Countdown names in the band; 4: Picture and Logo one kind; 5: its Show and Open choices (see src/lib/migrate.ts)

/** Half-cell units, never pixels. */
const unit = z.number().int().nonnegative();
const size = z.number().int().positive(); // minimum 1 half-cell

export const Placement = z.object({
	moduleId: z.string(),
	x: unit,
	y: unit,
	w: size,
	h: size
});

const colour = z.string().regex(/^#[0-9a-f]{6}$/i);

/** What every module can set for itself (src/lib/modules/settings.ts). Anything left out follows the
 * dashboard's Look. Folders have these too. */
const Background = z.union([z.enum(['surface', 'primary', 'secondary', 'primary2', 'secondary2', 'primary3', 'secondary3', 'base', 'text', 'none']), colour]);
const Radius = z.union([z.number().min(0).max(40), z.literal('circle')]);

export const ModuleLook = z
	.object({
		/** A small header strip on the module: its name or `headerText`. It is also a handle to drag by. */
		header: z.boolean().default(false),
		headerText: z.string().max(80).optional(),
		/** Surface (the normal tile), the palette's Primary or Secondary, no tile at all, or your own colour. */
		background: Background.default('surface'),
		/** 0 to 40 px, or `circle` (cut to half the tile, so a square tile is a circle and a long one a
		 * pill); unset follows the dashboard's tile shape. */
		radius: Radius.optional(),
		/** How solid this tile is, 0 to 100 %; unset follows the dashboard's Solid. */
		solid: z.number().min(0).max(100).optional(),
		/** Room between the tile's edge and its content, 0 to 40 px; unset follows Settings → Inner space (owner, 2026-10-27). */
		space: z.number().min(0).max(40).optional(),
		/** A grain drawn on the tile (a Note's Paper and Blackboard; owner, 2026-10-23). */
		texture: z.enum(['paper', 'chalk']).optional(),
		/** On a three-pair palette, the pair this module's accents come from, 1 to 3; unset follows Settings (by kind or in turns). */
		pair: z.number().int().min(1).max(3).optional(),
		/** Cannot be moved or resized by accident. */
		locked: z.boolean().default(false),
		/** Left out of the phone layout. */
		hidePhone: z.boolean().default(false),
		/** A folder with no tile on its board, opened from a click elsewhere or Settings → Folders (owner, 2026-10-21). */
		hidden: z.boolean().default(false)
	})
	.prefault({});

export type ModuleLook = z.infer<typeof ModuleLook>;
/** A module that follows the dashboard in everything. */
export const DEFAULT_MODULE_LOOK: ModuleLook = ModuleLook.parse(undefined);

export const Module = z.object({
	id: z.string(),
	type: z.string(),
	look: ModuleLook,
	// Checked per kind by `resolve` (modules/index.ts: ModuleConfig, FolderConfig); read with `moduleConfig` / `folderConfig` (board.ts).
	config: z.record(z.string(), z.unknown())
});

export const Group = z.object({
	id: z.string(),
	title: z.string().optional(),
	memberIds: z.array(z.string()).min(2),
	/** Edit group (owner's call, 2026-10-01): a background and corners for every member, over their own. */
	look: z
		.object({
			background: Background.optional(),
			radius: Radius.optional(),
			/** How solid every member is, 0 to 100 % (members drawn joined always share one Solid). */
			solid: z.number().min(0).max(100).optional(),
			/** One border around the whole group, px, and its colour (unset: worked out from the tiles). */
			border: z.number().min(0).max(10).optional(),
			borderColour: colour.optional(),
			/** Members sit apart (the dashboard's Gap between them) but still move together. */
			apart: z.boolean().optional(),
			locked: z.boolean().optional(),
			hidePhone: z.boolean().optional()
		})
		.optional()
});

export const Layouts = z.object({
	lg: z.array(Placement),
	md: z.array(Placement),
	sm: z.array(Placement),
	// Ultrawide (owner, 2026-10-27): 32 columns from 2400 px; empty means it follows the desktop layout as it is.
	xl: z.array(Placement).optional()
});

/** How the dashboard looks (src/lib/theme.ts). Missing in older data: filled with the defaults. */
// Tile shape (Square, Rounded, Round, Leaf) became one Corners slider (owner's call, 2026-10-01); a stored
// shape becomes its corners, Leaf its larger one.
const OLD_SHAPES: Record<string, number> = { square: 3, rounded: 12, round: 24, leaf: 18 };
const cornersFromShape = (v: unknown) => {
	const o = v as Record<string, unknown> | undefined;
	return o && o.corners === undefined && typeof o.shape === 'string' ? { ...o, corners: OLD_SHAPES[o.shape] ?? 12 } : v;
};

export const Look = z.preprocess(
	cornersFromShape,
	z
	.object({
		palette: z.string().default('gro'),
		/** Own colours: Base, Surface, Primary, Secondary, Text. Used instead of `palette` when set. */
		custom: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).refine((c) => c.length === 5 || c.length === 8).optional(),
		font: z.string().default('JetBrains Mono'),
		depth: z.enum(['none', 'shadow', 'glow']).default('shadow'),
		/** Blur behind menus and windows, 0 to 20 px. Was on/off until 2026-09-30: on is 8 px. */
		blur: z.preprocess((v) => (typeof v === 'boolean' ? (v ? 8 : 0) : v), z.number().min(0).max(20)).default(8),
		/** Every tile's corners, 0 to 40 px. */
		corners: z.number().min(0).max(40).default(12),
		/** The small dots marking the cells on the page and in folders. */
		dots: z.boolean().default(true),
		/** Your name, for {name} in a Text ("Good morning, {name}"). */
		yourName: z.string().max(60).default(''),
		/** Group snap: a module rested on another's edge joins it in a group. Off: it never joins one. */
		groupSnap: z.boolean().default(true),
		/** A picture behind the dashboard (kept by gro's server, `/api/background`): the time it was set, so a
		 * new one is fetched fresh; unset for the plain Base colour. */
		picture: z.string().optional(),
		/** How much the Base colour covers the picture, 0 to 90 %, so text stays readable. */
		pictureDim: z.number().min(0).max(90).default(30),
		/** Space between a module's edge and its content, 0 to 40 px. */
		space: z.number().min(0).max(40).default(5),
		/** Space between neighbouring tiles, 0 to 20 px, on the dashboard and in folders. */
		gap: z.number().min(0).max(20).default(5),
		/** How solid the tiles are: 100 to 0 %. */
		solid: z.number().min(0).max(100).default(100),
		/** Which palette colour the small coloured parts inside modules use. */
		accent: z.enum(['auto', 'mixed', 'primary', 'secondary']).default('mixed'),
		pairs: z.enum(['kind', 'turns']).default('kind'),
		/** Text size everywhere (menus, windows, labels in modules), 80 to 150 %. Text that grows with its tile
		 * (clock, note) already has its own size. */
		text: z.number().min(80).max(150).default(100),
		/** Every tile's border, 0 to 10 px. 0 means the border only shows when a tile needs one to stand out.
		 * (Was per module until 2026-09-28; old per-module values are dropped when loaded.) */
		border: z.number().min(0).max(10).default(0),
		borderColour: z.union([z.literal('auto'), z.string().regex(/^#[0-9a-f]{6}$/i)]).default('auto'),
		/** What a tile does under the pointer: a ring in the Accent colour, or grow 2 px each side. */
		hover: z.enum(['outline', 'zoom']).default('outline'),
		/** Pointing at a bookmark shows a dot in its corner: green if the site answers, red if not. */
		statusDots: z.boolean().default(false),
		/** How much gro keeps things readable (owner, 2026-11-05): words and graphics, words only, or nothing. */
		readability: z.enum(['help', 'words', 'none']).default('help'),
		/** More columns on a screen 2400 px wide or more (owner, 2026-11-11): off unless turned on. */
		ultrawide: z.boolean().default(false)
	})
	.prefault({})
);

export const Dashboard = z.object({
	id: z.string(),
	name: z.string(),
	/** On the Dashboards tile (owner, 2026-10-12): an icon (one of gro's own, by name) and a colour (a palette role:
	 * primary, secondary, surface, base or text), both optional. */
	icon: z.string().max(40).optional(),
	/** Its buttons' colour in Dashboards tiles: a module colour (paint.ts), '' or unset for Auto. */
	colour: z.string().max(20).regex(PAINT_VALUE).optional(),
	/** What its buttons show (owner, 2026-10-19): the icon only, or the name only; unset for both. */
	show: z.enum(['icon', 'text']).optional(),
	schemaVersion: z.literal(SCHEMA_VERSION),
	/** Gooey: how much a module wobbles when let go, 0 to 30 % (owner's call: more was too much). Was on/off
	 * until 2026-09-30: on is 20; anything above 30 saved on the way is brought down to 30. */
	/** palettes: the owner's saved colour palettes (Settings → Look), loaded from a dropdown.
	 * autoSnapshots: how often gro snapshots the dashboard by itself (Settings → Snapshots).
	 * notePaper: the Paper a new Note starts with on this dashboard (a Note's Edit, For future; owner, 2026-10-23). */
	settings: z.object({ notePaper: z.enum(['palette', 'board', 'paper']).default('palette'), autoSnapshots: z.enum(['off', 'daily', 'weekly', 'monthly']).default('weekly'), palettes: z.array(z.object({ name: z.string().min(1), colours: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).length(5) })).default([]), goo: z.preprocess((v) => (typeof v === 'boolean' ? (v ? 20 : 0) : typeof v === 'number' ? Math.min(v, 30) : v), z.number().min(0).max(30)).default(20), look: Look }),
	modules: z.array(Module),
	layouts: Layouts,
	groups: z.array(Group)
});

export const Snapshot = z.object({
	id: z.string(),
	name: z.string(),
	createdAt: z.iso.datetime(),
	schemaVersion: z.literal(SCHEMA_VERSION),
	dashboard: Dashboard
});

export type Placement = z.infer<typeof Placement>;
export type Module = z.infer<typeof Module>;
export type Group = z.infer<typeof Group>;
export type Layouts = z.infer<typeof Layouts>;
export type Dashboard = z.infer<typeof Dashboard>;
export type Snapshot = z.infer<typeof Snapshot>;
