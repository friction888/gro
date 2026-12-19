// How a dashboard is stored (only what differs from the defaults) and a module made from a preset.
import { DEFAULT_MODULE_LOOK, type ModuleLook } from '#lib/schema.js';
import { template } from '#lib/modules/simple/templates.js';
import type { Code, Values } from '#lib/modules/simple/types.js';

const NO_CODE: Code = { html: '', css: '', js: '' };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Every module and folder in a dashboard (or any part of one, folders' insides too), changed by `f`. */
function eachModule<T>(value: T, f: (o: Record<string, unknown>) => Record<string, unknown>): T {
	const walk = (x: unknown): unknown => {
		if (Array.isArray(x)) return x.map(walk);
		if (!x || typeof x !== 'object') return x;
		const o = Object.fromEntries(Object.entries(x).map(([k, v]) => [k, walk(v)]));
		return typeof o.type === 'string' && o.config && typeof o.config === 'object' ? f(o) : o;
	};
	return walk(value) as T;
}
type Config = { name?: string; edited?: boolean; simple?: { template: string; values?: Values }; code?: Code };

/**
 * A dashboard as it is stored (2026-10-06 and 07): only what differs from gro's own defaults.
 * - Code: a module never edited in Advanced runs its preset's current code, so no copy is kept.
 * - Settings: a value equal to its preset's default is left out, and so is a look equal to the default look;
 *   `fill` puts them back on loading, so such a module follows gro's defaults if they change (owner's call).
 * Modules edited in Advanced keep their values whole (their code was written from them), and modules of a preset
 * gro no longer has keep everything.
 */
export function slim<T>(value: T): T {
	return eachModule(value, (o) => {
		const look = Object.fromEntries(Object.entries((o.look as object) ?? {}).filter(([k, v]) => !same(v, DEFAULT_MODULE_LOOK[k as keyof ModuleLook])));
		const { look: _, ...rest } = o;
		const out: Record<string, unknown> = Object.keys(look).length ? { ...rest, look } : rest;
		const c = o.config as Config;
		const t = c.simple && template(c.simple.template);
		if (o.type !== 'module' || !t || c.edited) return out;
		const values = Object.fromEntries(Object.entries(c.simple!.values ?? {}).filter(([k, v]) => !(k in t.defaults && same(v, t.defaults[k]))));
		return { ...out, config: { ...c, code: NO_CODE, simple: { ...c.simple, values } } };
	});
}

/** Kinds renamed by the owner (2026-10-11, Dotshape 2026-10-12, News 2026-10-14, the Swedish tools 2026-10-20, back to
 * English 2026-10-29, form and ikon made draw the same day): a module still
 * called by an old name takes the new one; a name of the owner's own stays. */
const RENAMED: Record<string, [old: string[], now: string]> = { sketch: [['Vector Sketch', 'Dots', 'Dotshape', 'form', 'ikon', 'raster', 'print'], 'draw'], designtools: [['Design tools', 'QuickKit', 'stil'], 'style'], palettes: [['Palettes', 'färg'], 'palette'], board: [['Board', 'bord'], 'board'], feed: [['RSS Feed'], 'News'], picture: [['Picture', 'Logo', 'gro logo', 'Plus'], 'Icon / Logo / Pic'] };

/** What `slim` left out put back: every default value and the default look. */
export function fill<T>(value: T): T {
	return eachModule(value, (o) => {
		const out: Record<string, unknown> = { ...o, look: { ...DEFAULT_MODULE_LOOK, ...((o.look as object) ?? {}) } };
		const c = o.config as Config;
		const t = c.simple && template(c.simple.template);
		const name = t && RENAMED[t.id]?.[0].includes(c.name ?? '') ? RENAMED[t.id]![1] : c.name;
		return t ? { ...out, config: { ...c, name, simple: { ...c.simple, values: { ...t.defaults, ...c.simple!.values } } } } : out;
	});
}
/** A module's settings made from a preset: its code written from `values` (defaults fill in the rest). */
export function preset(templateId: string, values: Values = {}, name?: string) {
	const t = template(templateId)!;
	const v = { ...t.defaults, ...values };
	return { name: name ?? t.name, code: t.generate(v), simple: { template: t.id, values: v as Record<string, unknown> }, edited: false };
}
