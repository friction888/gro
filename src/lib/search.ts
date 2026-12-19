// What the Search module finds (owner's call): bookmarks first, then other modules, then the web. Pure
// TypeScript, over the whole dashboard, folders included.
import type { Board } from '#lib/board.js';
import { folderConfig, openFolder } from '#lib/board.js';
import { kindName, moduleName } from '#lib/modules/index.js';
import { ALSO_CALLED } from '#lib/modules/simple.js';

/** Search engines for "Search the web": `%s` is where the words go. */
export const ENGINES: Record<string, { name: string; url: string }> = {
	brave: { name: 'Brave', url: 'https://search.brave.com/search?q=%s' },
	duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=%s' },
	google: { name: 'Google', url: 'https://www.google.com/search?q=%s' },
	startpage: { name: 'Startpage', url: 'https://www.startpage.com/do/search?q=%s' }
};

export type Found = {
	id: string;
	/** The folders it is in, outermost first; [] on the dashboard. */
	path: string[];
	name: string;
	/** Bookmarks: the web address. Modules: what kind it is (Clock, Folder…). */
	detail: string;
	/** Bookmarks: its web address, and where it opens. */
	url?: string;
	openIn?: string;
	/** The folder it is in, if any, to show beside it. */
	folder?: string;
	/** A folder itself: found, it opens. */
	isFolder?: boolean;
	/** Its kind, for its icon: a Simple preset's id, or 'folder' (or '' for a hand-made module). */
	kind: string;
};

/** App modules are tools, not things to find (the Search module would find itself). */
const TOOLS = ['search', 'settings'];

/** Everything on the dashboard, folders opened, in reading order. */
export function everything(b: Board, path: string[] = [], folder?: string): { m: Board['modules'][number]; path: string[]; folder?: string }[] {
	const order = [...b.layouts.lg].sort((p, q) => p.y - q.y || p.x - q.x).map((p) => p.moduleId);
	const modules = [...b.modules].sort((p, q) => order.indexOf(p.id) - order.indexOf(q.id));
	return modules.flatMap((m) => [
		{ m, path, folder },
		...(m.type === 'folder' ? everything(openFolder(b, m.id), [...path, m.id], folderConfig(m).title || 'Folder') : [])
	]);
}

/** Bookmarks and modules whose name (or a bookmark's address, or a module's kind) holds every word of `q`. */
export function search(b: Board, q: string): { bookmarks: Found[]; modules: Found[] } {
	const words = q.toLowerCase().split(/\s+/).filter(Boolean);
	const out = { bookmarks: [] as Found[], modules: [] as Found[] };
	if (!words.length) return out;
	for (const { m, path, folder } of everything(b)) {
		const values = (m.config as { simple?: { template?: string; values?: Record<string, unknown> } }).simple;
		const isBookmark = values?.template === 'bookmark' && !(m.config as { edited?: boolean }).edited;
		const url = isBookmark ? String(values?.values?.url ?? '') : '';
		const detail = isBookmark ? url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : kindName(m);
		const kind = m.type === 'folder' ? 'folder' : (values && !(m.config as { edited?: boolean }).edited ? String(values.template) : '');
		if (TOOLS.includes(kind)) continue;
		const found: Found = { id: m.id, path, name: moduleName(m).split('\n')[0]!.trim(), detail, folder, isFolder: m.type === 'folder', kind };
		if (isBookmark) Object.assign(found, { url, openIn: String(values?.values?.openIn ?? 'new') });
		const text = `${found.name} ${detail} ${ALSO_CALLED[kind] ?? ''}`.toLowerCase();
		if (words.every((w) => text.includes(w))) (isBookmark ? out.bookmarks : out.modules).push(found);
	}
	return out;
}

/**
 * The address that searches the web for `q` with `engine`. 'own' (owner's call, 2026-10-01) uses `own`, an
 * address with %s where the words go (or, without %s, `?q=` added); a bad one falls back to Brave.
 */
export function webSearch(engine: string, q: string, own = ''): string {
	const words = encodeURIComponent(q.trim());
	if (engine === 'own' && /^https?:\/\/[^\s]+$/i.test(own.trim())) {
		const a = own.trim();
		return a.includes('%s') ? a.replace('%s', words) : `${a}${a.includes('?') ? '&' : '?'}q=${words}`;
	}
	return (ENGINES[engine] ?? ENGINES.brave!).url.replace('%s', words);
}
