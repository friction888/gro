// What the page offers to app modules (Search, Settings): unlike every other module, which sees only its own
// settings, these need the whole dashboard and a few of the page's actions (DECISIONS, "App modules").
import { getContext, setContext } from 'svelte';
import type { Board } from '#lib/board.js';
import type { Look } from '#lib/theme.js';
import type { Dashboard } from '#lib/schema.js';
import type { OwnModule } from '#lib/modules/own.js';

export type App = {
	/** The whole dashboard, folders included. */
	board: () => Board;
	/** The dashboard changed as a whole (Settings → Phone), saved like any edit. */
	setBoard: (b: Board) => void;
	/** Show a module: open the folders it is in (outermost first), then point it out. */
	reveal: (path: string[], id: string) => void;
	/** Open the Settings window. */
	/** `from`: the tile it was opened from, which the window grows out of. */
	openSettings: (from?: DOMRect) => void;
	/** The owner's name from Settings, for {name} in a Text. */
	yourName: () => string;
	/** The dashboard's look, and changing it (Palettes: "Set in gro"). */
	look: () => Look;
	setLook: (change: Partial<Look>) => void;
	/** The dashboard as it stands, unsaved changes included (a snapshot keeps this; the Settings tile). */
	current: () => Dashboard | null;
	/** Several dashboards (owner, 2026-10-12): which one is shown, and going to another (saving first). */
	dashboard: () => string;
	/** `animation`: grow (from `from`), slide, fade, pop or none; the Dashboards tile's own when not given. */
	switchTo: (id: string, how?: { animation?: string; speed?: number; from?: DOMRect; dashboard?: Dashboard }) => void;
	/** Every dashboard (name, icon, colour), kept by the page so it shows at once; and replacing it after a change. */
	dashboards: () => DashboardInfo[];
	setDashboards: (list: DashboardInfo[]) => void;
	/** New module, from a "+" (owner, 2026-10-21): the new one lands beside module `near` (where it is), else at the first free spot. */
	newModule: (near?: string) => void;
	/** Open a window from a click (owner, 2026-10-21): `settings`, `new` (New module) or `folder:<dashboard>:<path>`. */
	openWindow: (target: string, from?: DOMRect) => void;
	/** Every folder on every dashboard (as far as loaded), for the click's list and Settings → Folders. */
	folders: () => { value: string; dash: string; dashName: string; path: string[]; title: string; hidden: boolean }[];
	/** A folder's tile on its board, or none (hidden). `path`: the folder's, outermost first, on this dashboard. */
	setFolderShown: (path: string[], shown: boolean) => void;
	/** Save a link to board's Landing board (owner, 2026-10-23; one board for every tile). False when gro could not. */
	/** `picture`: one of gro's addresses for it (kept in the picture store for the card); `about`: where it is from. */
	saveToBoard: (url: string, title: string, extra?: { picture?: string; about?: string }) => Promise<boolean>;
	/** Send to… (owner, 2026-10-30): another module's values changed (a tool taking what one sent it), saved with the dashboard. */
	setValues: (id: string, patch: Record<string, string>) => void;
	/** A new tile of `kind` at the first free spot on the dashboard, `w` × `h` half-cells (motion's Send to → a new tile). Its id. */
	addTile: (kind: string, values: Record<string, string | number | boolean>, w: number, h: number, name?: string) => string;
	/** Your own modules (My modules, owner 2026-10-27): the list, keeping one, taking in a file, deleting one. */
	ownModules: () => OwnModule[];
	keepOwn: (m: OwnModule) => Promise<OwnModule | null>;
	importOwn: (text: string) => Promise<OwnModule>;
	deleteOwn: (id: string) => Promise<void>;
};
/** `colour`: a module colour (paint.ts). */
export type DashboardInfo = { id: string; name: string; icon?: string; colour?: string; show?: 'icon' | 'text' };

const KEY = Symbol('gro app');
export const setApp = (app: App) => setContext(KEY, app);
/** The page's actions, or undefined where there is no page (tests, previews). */
export const getApp = () => getContext<App | undefined>(KEY);
