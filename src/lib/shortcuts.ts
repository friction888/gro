// Keyboard shortcuts of the owner's own (owner, 2026-10-27: Alt+G for the "?" tile that opens Guides and tips): an
// Icon / Logo / Pic that does something on a click can have Alt + a letter, which does the same from any dashboard.
// Pure: finds the tile among the dashboards the page has.
import type { Module } from '#lib/schema.js';

type Board = { id?: string; modules: Module[] };
type Simple = { edited?: boolean; simple?: { template: string; values: Record<string, unknown> }; modules?: Module[] };

/** The letter as kept: one letter or digit, upper case; '' for none. */
export const shortcutKey = (typed: unknown) => (/^[a-z0-9]$/i.test(String(typed ?? '').trim()) ? String(typed).trim().toUpperCase() : '');

/** The Icon / Logo / Pic with this letter (`KeyG` or `G`): the current dashboard first, then the others, folders too. */
export function findShortcut(letter: string, current: Board, others: Board[]): { dash?: string; module: Module; values: Record<string, unknown> } | null {
	const want = letter.replace(/^Key|^Digit/, '').toUpperCase();
	const walk = (ms: Module[]): { module: Module; values: Record<string, unknown> } | null => {
		for (const m of ms) {
			const c = m.config as Simple;
			if (m.type === 'folder') {
				const hit = walk(c.modules ?? []);
				if (hit) return hit;
				continue;
			}
			const v = c.simple?.values;
			if (c.simple?.template === 'picture' && v && shortcutKey(v.shortcut) === want && v.click && v.click !== 'none') return { module: m, values: v };
		}
		return null;
	};
	for (const b of [current, ...others.filter((o) => o.id !== current.id)]) {
		const hit = walk(b.modules);
		if (hit) return { dash: b.id, ...hit };
	}
	return null;
}
