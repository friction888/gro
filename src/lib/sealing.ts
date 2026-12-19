// An export file from someone else (security review #3, 2026-11-23): code in it must not run with gro's full access.
// Settings → Import asks whether the file is the owner's own when it has code; if not, every module with code of its
// own runs sealed off (`sealed`, SealedModule.svelte) and its My modules come in as imported. Pure.

import { template } from '#lib/modules/simple.js';

type Mod = { type?: string; config?: Record<string, unknown> };

/** A module that runs code stored in it, not one of gro's presets: edited in Advanced, or with no preset gro knows. */
const runsOwnCode = (m: Mod) => m.type !== 'folder' && !m.config?.own && (!!m.config?.edited || !template(String((m.config?.simple as { template?: unknown } | undefined)?.template ?? '')));

/** Every module in `modules` and in the folders among them, however deep. */
function* every(modules: unknown): Generator<Mod> {
	for (const m of Array.isArray(modules) ? (modules as Mod[]) : []) {
		yield m;
		if (m.type === 'folder') yield* every(m.config?.modules);
	}
}

/** How many modules in an export file run code of their own, its My modules counted too (none: nothing to ask). */
export function codeIn(file: unknown): number {
	const f = (file ?? {}) as { dashboard?: { modules?: unknown }; dashboards?: { dashboard?: { modules?: unknown } }[]; mymodules?: { imported?: boolean }[] };
	const boards = [f.dashboard, ...(Array.isArray(f.dashboards) ? f.dashboards.map((o) => o?.dashboard) : [])];
	const mods = boards.reduce((n, b) => n + [...every(b?.modules)].filter(runsOwnCode).length, 0);
	return mods + (Array.isArray(f.mymodules) ? f.mymodules.filter((m) => !m?.imported).length : 0);
}

/** A board (a dashboard) with every module that runs its own code sealed off, folders included. */
export function sealBoard<T extends { modules: unknown[] }>(board: T): T {
	const seal = (modules: unknown[]): unknown[] =>
		(modules as Mod[]).map((m) => {
			if (m.type === 'folder') return { ...m, config: { ...m.config, modules: seal(Array.isArray(m.config?.modules) ? m.config.modules : []) } };
			return runsOwnCode(m) ? { ...m, config: { ...m.config, sealed: true } } : m;
		});
	return { ...board, modules: seal(board.modules) };
}
