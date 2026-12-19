import { describe, expect, it } from 'vitest';
import { preset } from './modules';
import { DEFAULT_MODULE_LOOK, type Placement } from './schema';
import { search, webSearch } from './search';
import type { Board } from './board';

const lg = (ps: Placement[]) => ({ lg: ps, md: [], sm: [] });
const at = (moduleId: string, x: number, y: number): Placement => ({ moduleId, x, y, w: 2, h: 2 });
const mod = (id: string, template: string, values: Record<string, string>) => ({ id, type: 'module', look: DEFAULT_MODULE_LOOK, config: preset(template, values) });
const board: Board = {
	modules: [
		mod('gh', 'bookmark', { url: 'https://github.com', title: 'GitHub' }),
		mod('clock', 'clock', {}),
		{ id: 'f', type: 'folder', look: DEFAULT_MODULE_LOOK, config: { title: 'Work', modules: [mod('mail', 'bookmark', { url: 'https://mail.example.com/inbox', title: 'Mail' })], layouts: lg([at('mail', 0, 0)]), groups: [] } }
	],
	layouts: lg([at('gh', 0, 0), at('clock', 2, 0), at('f', 4, 0)]),
	groups: []
};

describe('search', () => {
	it('finds bookmarks by name or address, inside folders too, and says which folder', () => {
		expect(search(board, 'git').bookmarks.map((f) => f.name)).toEqual(['GitHub']);
		const mail = search(board, 'example inbox').bookmarks;
		expect(mail).toMatchObject([{ id: 'mail', path: ['f'], folder: 'Work', detail: 'mail.example.com/inbox' }]);
	});

	it('finds other modules by name or kind, folders included, but not bookmarks among them', () => {
		expect(search(board, 'clock').modules.map((f) => f.id)).toEqual(['clock']);
		expect(search(board, 'work').modules).toMatchObject([{ id: 'f', detail: 'Folder' }]);
		expect(search(board, 'github').modules).toEqual([]);
		expect(search(board, '   ')).toEqual({ bookmarks: [], modules: [] });
		const withTools = { ...board, modules: [...board.modules, mod('s', 'search', {})], layouts: lg([...board.layouts.lg, at('s', 6, 0)]) };
		expect(search(withTools, 'search').modules).toEqual([]); // the tools themselves are not found
	});

	it('finds the tools by their old Swedish names and other words too (2026-10-20, English since 2026-10-29)', () => {
		const tools = { ...board, modules: [...board.modules, mod('p', 'palettes', {}), mod('k', 'designtools', {})], layouts: lg([...board.layouts.lg, at('p', 6, 0), at('k', 8, 0)]) };
		expect(search(tools, 'palette').modules).toMatchObject([{ id: 'p', detail: 'palette' }]);
		expect(search(tools, 'färg').modules.map((f) => f.id)).toEqual(['p']);
		expect(search(tools, 'stil').modules.map((f) => f.id)).toEqual(['k']);
		expect(search(tools, 'quickkit').modules.map((f) => f.id)).toEqual(['k']);
	});

	it('searches the web with the chosen engine', () => {
		expect(webSearch('duckduckgo', ' svelte runes ')).toBe('https://duckduckgo.com/?q=svelte%20runes');
		expect(webSearch('unknown', 'x')).toBe('https://search.brave.com/search?q=x');
		// Your own engine: %s is where the words go; without it, ?q= is added; a bad address falls back to Brave.
		expect(webSearch('own', 'a b', 'http://searx.home/search?q=%s&lang=sv')).toBe('http://searx.home/search?q=a%20b&lang=sv');
		expect(webSearch('own', 'x', 'https://s.example/find')).toBe('https://s.example/find?q=x');
		expect(webSearch('own', 'x', 'javascript:alert(1)')).toBe('https://search.brave.com/search?q=x');
	});
});
