import type { ModuleLook } from '#lib/schema.js';
import type { KindId } from '#lib/modules/simple/kinds.js';

// What a preset is made of: its form's fields and values, and the code it writes.

/** `lang`: the script is TypeScript, translated before it runs (owner, 2026-10-27); JavaScript when not set. */
export type Code = { html: string; css: string; js: string; lang?: 'js' | 'ts' };
export type Values = Record<string, string | number | boolean>;
/** `active`: the field is usable only while this is true of the form's values; otherwise it still shows,
 * greyed out (owner's call), so it is clear what else there is. */
/** `hint`: a line of help under the field (textareas), or under a slider's caption (DESIGN, Controls). */
/** `group`: fields next to each other with the same group show under its name in Modules (owner, 2026-11-25). */
export type Field = { key: string; label: string; hint?: string; group?: string; active?: (v: Values) => boolean } & (
	| { kind: 'text' | 'textarea' | 'url' | 'checkbox' | 'date'; optional?: boolean }
	/** `look`: picking a choice also sets the tile (LED Sign's transparent board). */
	| { kind: 'select'; options: [value: string, label: string][]; look?: (value: string) => Partial<ModuleLook> }
	| { kind: 'range'; min: number; max: number; step?: number; unit?: string }
	/** A module colour (PaintField.svelte, paint.ts): Auto, Tile, Primary, Secondary, None or Own, with its Solid; '' for Auto. */
	| { kind: 'colour' }
	/** A small picture kept in the module itself (a data: address), from a web address or a file. */
	| { kind: 'picture' }
	/** An icon from the installed sets (src/lib/server/iconsets.ts), kept in the module like a picture. */
	| { kind: 'iconset' }
	/** One of the owner's connections of this kind, or of any of these kinds (Settings → Connections), by id. */
	| { kind: 'connection'; service: string | string[] }
	/** Ask's model (AiModelField.svelte): `model`, from the `connection` value's own list; '' Automatic. */
	| { kind: 'aimodel' }
	/** News's kinds, topics and countries (TopicsField.svelte): `topics` a JSON list, `countries` like "SE,GB", `kinds` a JSON object, `amount`. */
	| { kind: 'topics' }
	/** Disk Monitor's disks (DisksField.svelte): a name and an on/off switch each, `names` and `hidden` (JSON). */
	| { kind: 'disks' }
	/** Subscriptions' list (BillsField.svelte): `bills` (JSON). */
	| { kind: 'bills' }
	/** YouTube's channels (YouTubeField.svelte): `channels` (JSON). */
	| { kind: 'channels' }
	/** Backups' setup (BackupsField.svelte): gro's address as a backup machine reaches it (`address`) and the lines to paste. */
	| { kind: 'checkin' }
	/** Home Assistant's things (EntitiesField.svelte): `entities` (ids, JSON), from the `connection` value's list. */
	| { kind: 'entities' }
	/** The Dashboards tile's dashboards (DashListField.svelte): how many, and each one's name, icon and colour, as
	 * `dashes` (JSON), applied by the page on Save and never kept in the module. */
	| { kind: 'dashlist' }
	/** The Calendar's Google Calendar (GoogleField.svelte): `google` on or off, and signing in. */
	| { kind: 'google' }
	/** What a click opens (WindowField.svelte): `settings`, `new`, `folder:<dashboard>:<path>` or `module:<id>` (one of
	 * CLICK_KINDS on this dashboard). */
	| { kind: 'window' }
	/** The LED Sign's own mark, drawn dot by dot (DotsField.svelte). */
	| { kind: 'dots' }
	/** A Clear button that puts the value back to its default (Special Characters' Latest). */
	| { kind: 'clear' }
	/** Words only, no value: how to set a kind up (Movies' keys). `intro`, then numbered steps, each maybe a link. */
	| { kind: 'help'; intro: string; steps: [text: string, link?: string][] }
	/** Several of a few short choices, as chips (owner, 2026-10-24: Movies' Mix from): picked ones joined by commas, '' for none. */
	| { kind: 'chips'; options: [value: string, label: string][] }
);
/** `header`: this kind fills its tile (a note's text area), so it starts with a header strip to grab it by. */
/** `size`: where "New module" asks for one, it starts this big (half-cells); otherwise 4 × 4. */
/** `look`: how a new one of this kind starts in Tile (the LED Sign's black board). */
export type Template = { id: KindId; name: string; fields: Field[]; defaults: Values; header?: boolean; look?: Partial<ModuleLook>; size?: { w: number; h: number }; generate: (v: Values) => Code };
