// Save rules for particular kinds of module (Modules → Save), pure: the page does the fetches and timers.
import { moduleConfig, noteIds, updateModule, type Board } from '#lib/board.js';
import type { ModuleConfig } from '#lib/modules/index.js';
import { paperLook, type Values } from '#lib/modules/simple.js';

/** A dashboard as set in a Dashboards tile's Edit. */
export type Dash = { id: string; name: string; icon: string; colour: string; show?: string; gone?: boolean };

/** What a module's values carry that is not the module's own, taken out before it is saved: a Note's Paper For all or
 * For future (owner, 2026-10-23), and a Dashboards tile's list of dashboards (they belong to the dashboards). */
export function notOwn(config: ModuleConfig): { config: ModuleConfig; paperFor?: unknown; dashes?: Dash[] } {
	const values = config.simple?.values as Values | undefined;
	if (config.simple?.template === 'note' && values) {
		const { paperFor, ...rest } = values;
		return { config: { ...config, simple: { ...config.simple, values: rest } }, paperFor };
	}
	if (config.simple?.template === 'dashboards' && values) {
		const { dashes: raw, count: _count, ...rest } = values;
		let dashes: Dash[] | undefined;
		try {
			if (typeof raw === 'string') dashes = JSON.parse(raw);
		} catch {
			// not a list: nothing to apply
		}
		return { config: { ...config, simple: { ...config.simple, values: rest } }, dashes: Array.isArray(dashes) ? dashes : undefined };
	}
	return { config };
}

/** Every Note on the board, in folders too, given this paper (a Note's Paper For all). */
export function paperAll(board: Board, paper: string): Board {
	let all = board;
	for (const id of noteIds(board))
		all = updateModule(all, id, (m) => {
			const c = moduleConfig(m);
			return { ...m, look: { ...m.look, ...paperLook(paper) }, config: { ...c, simple: { ...c.simple!, values: { ...c.simple!.values, paper } } } };
		});
	return all;
}

const WEIGHTS: Record<string, number> = { regular: 400, bold: 700, black: 900 };

/** A new Text as large as its words at its text size (owner, 2026-10-08), in half-cells: `unit` is the px in a
 * half-cell, `space` the tile's inner space, `measure` a line's width in px in a CSS font, `fonts` the font stacks by
 * name (`fallback` when its font has none). */
export function textFits(config: ModuleConfig, unit: number, space: number, measure: (font: string, line: string) => number, fonts: Record<string, string>, fallback: string): { w: number; h: number } {
	const v = (config.simple?.values ?? {}) as Values;
	const size = Number(v.textSize) || 32;
	let words = (config.name || String(v.text ?? '')).trim() || 'Heading';
	if (v.case === 'upper') words = words.toUpperCase();
	if (v.case === 'lower') words = words.toLowerCase();
	const font = `${WEIGHTS[String(v.weight)] ?? 900} ${size}px ${fonts[String(v.font)] ?? fallback}`;
	// As wide as its longest line, as tall as its lines (a Text may run over several; owner, 2026-10-21).
	const lines = words.split('\n');
	const wide = Math.max(...lines.map((l) => measure(font, l) + [...l].length * size * ((Number(v.spacing) || 0) / 100)));
	const pad = 2 * (space + 15); // the tile's inner space on both sides, the Text's own 5 px, and a little air
	return { w: Math.min(48, Math.max(2, Math.ceil((wide + pad) / unit))), h: Math.max(2, Math.ceil((size * (lines.length * 1.1 + 0.15) + pad) / unit)) };
}
