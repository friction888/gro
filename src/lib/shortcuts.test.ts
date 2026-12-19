import { describe, expect, it } from 'vitest';
import { findShortcut, shortcutKey } from './shortcuts';
import type { Module } from './schema';

const pic = (id: string, values: Record<string, unknown>) => ({ id, type: 'module', look: {}, config: { simple: { template: 'picture', values } } }) as unknown as Module;
const folder = (id: string, modules: Module[]) => ({ id, type: 'folder', look: {}, config: { modules } }) as unknown as Module;

describe('own shortcuts', () => {
	it('keeps one letter or digit, upper case', () => {
		expect([shortcutKey('g'), shortcutKey(' G '), shortcutKey('gg'), shortcutKey('!'), shortcutKey(undefined)]).toEqual(['G', 'G', '', '', '']);
	});
	it('finds the tile on this dashboard first, then on the others, in folders too; one that does nothing does not count', () => {
		const help = pic('help', { shortcut: 'g', click: 'open', win: 'folder:start:f1' });
		const start = { id: 'start', modules: [folder('f', [help])] };
		const home = { id: 'home', modules: [pic('idle', { shortcut: 'G', click: 'none' })] };
		expect(findShortcut('KeyG', home, [home, start])).toMatchObject({ dash: 'start', module: { id: 'help' } });
		expect(findShortcut('KeyH', home, [start])).toBe(null);
	});
});
