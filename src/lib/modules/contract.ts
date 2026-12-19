// The module contract (SPEC section 7): what the module and folder components receive.
import type { Component } from 'svelte';
import type { z } from 'zod';
import type { TileLook } from '#lib/theme.js';

/** A module's size in half-cell units. */
export type Size = { w: number; h: number };

/** What every module component receives. */
export type ModuleProps<C> = {
	/** Validated config for this module instance. */
	config: C;
	/** Current size: half-cell units plus the pixel box, so content can adapt. */
	size: Size & { width: number; height: number };
	/** The module's tile: its colours, border and corners (src/lib/theme.ts). */
	tile?: TileLook;
	/** Save one of the module's own values (e.g. a note's text). Missing where nothing can be saved. */
	setValue?: (key: string, value: string | number | boolean) => void;
	/** Its name as shown (a hidden Note shows only that). */
	name?: string;
};

/**
 * The manifest: what a module type is and what it supports.
 * Data access: a module gets only its own config, and can save its own values (setValue). Lifecycle: it lives while it is on screen;
 * a module inside a closed folder is not mounted, so it is paused by definition.
 */
export type ModuleDef<C = unknown> = {
	type: string;
	name: string;
	version: number;
	sizes: { min: Size; max?: Size; default: Size };
	config: z.ZodType<C>;
	component: Component<ModuleProps<C>>;
};
