// Simple tab: presets. Every module is the same kind of thing; a preset is a form (fields and defaults)
// plus a generator that writes the module's code, which the Advanced tab then shows and can edit.
// Presets with a component in ModuleView's `DIRECT` are drawn directly as long as their code is not
// edited; edited code runs in Advanced.svelte. Pure TypeScript.
//
// The place other code imports from; the parts live in simple/ by job:
// - types.ts: a preset's form and code (Code, Values, Field, Template)
// - urls.ts: links and pictures made safe (escape, safeUrl, isPicture…)
// - kinds.ts: each kind's facts (KINDS: icon, category, about…), the lists built from them, pairFor
// - basics.ts, today.ts, creative.ts, homelab.ts, tools.ts, media.ts: the presets, by New module's category
// - templates.ts: every preset in order (templates, template, categorised)
// - storage.ts: how a dashboard is stored (slim, fill) and a module made from a preset (preset)

export type { Code, Values, Field, Template } from '#lib/modules/simple/types.js';
export { escape, safeUrl, isPicture, ownPicture, monoIcon } from '#lib/modules/simple/urls.js';
export { FOLDER_FIELDS, FOLDER_DEFAULTS, PAPER, paperLook } from '#lib/modules/simple/basics.js';
export { KINDS, type KindId, TYPE_ICONS, ABOUT, ALSO_CALLED, CLICK_KINDS, growsOf, CATEGORIES, pairFor } from '#lib/modules/simple/kinds.js';
export { templates, template, categorised } from '#lib/modules/simple/templates.js';
export { slim, fill, preset } from '#lib/modules/simple/storage.js';
