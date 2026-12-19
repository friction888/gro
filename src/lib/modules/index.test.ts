import { describe, expect, it } from 'vitest';
import { kindName, moduleName, preset, registry, resolve } from './index';
import { DEFAULT_MODULE_LOOK } from '../schema';

describe('module kinds', () => {
	it('there are two: modules and folders, each with valid sizes', () => {
		expect([...registry.keys()]).toEqual(['module', 'folder']);
		for (const d of registry.values()) {
			expect(d.sizes.min.w).toBeGreaterThanOrEqual(1);
			expect(d.sizes.min.h).toBeGreaterThanOrEqual(1);
			expect(d.sizes.default.w).toBeGreaterThanOrEqual(d.sizes.min.w);
			expect(d.sizes.default.h).toBeGreaterThanOrEqual(d.sizes.min.h);
		}
	});

	it('a module from a preset resolves, and is called by its preset name until its code is edited', () => {
		const m = { id: 'm', type: 'module', look: DEFAULT_MODULE_LOOK, config: preset('bookmark', { url: 'https://example.com' }) };
		expect('def' in resolve(m)).toBe(true);
		expect(kindName(m)).toBe('Bookmark');
		expect(kindName({ ...m, config: { ...m.config, edited: true } })).toBe('Module');
	});

	it('accepts a folder holding its own mini-dashboard', () => {
		const inner = { id: 'i', type: 'module', look: DEFAULT_MODULE_LOOK, config: preset('note') };
		const r = resolve({
			id: 'f',
			type: 'folder',
			look: DEFAULT_MODULE_LOOK,
			config: { title: 'Work', modules: [inner], layouts: { lg: [{ moduleId: 'i', x: 0, y: 0, w: 2, h: 2 }], md: [], sm: [] } }
		});
		expect('def' in r).toBe(true);
	});

	it('reports unknown kinds and bad settings instead of crashing', () => {
		expect(resolve({ id: 'm', type: 'nope', look: DEFAULT_MODULE_LOOK, config: {} })).toEqual({ error: 'Unknown module type "nope"' });
		expect(resolve({ id: 'm', type: 'module', look: DEFAULT_MODULE_LOOK, config: { name: 'x' } })).toEqual({ error: 'Invalid Module settings' });
	});
});

describe('moduleName', () => {
	const bookmark = (name?: string, headerText?: string) => ({
		id: 'm', type: 'module', look: { ...DEFAULT_MODULE_LOOK, headerText },
		config: preset('bookmark', { title: 'Mail', url: 'https://mail.example' }, name)
	});
	it('a typed Name wins; a Name that is only the kind counts as none; old header text still shows', () => {
		expect(moduleName(bookmark('Inbox'))).toBe('Inbox');
		expect(moduleName(bookmark('Bookmark'))).toBe('Mail');
		expect(moduleName(bookmark(''))).toBe('Mail');
		expect(moduleName(bookmark('Inbox', 'Old header'))).toBe('Old header');
	});
	it('a Note with no name: its first line, without marks; a hidden one: only "Note"', () => {
		const note = (text: string, closed = false) => ({ id: 'n', type: 'module', look: DEFAULT_MODULE_LOOK, config: preset('note', { text, closed }) });
		expect(moduleName(note('\n**Milk** and *eggs*\nBread'))).toBe('Milk and eggs');
		expect(moduleName(note('[x] ==Done== thing'))).toBe('Done thing');
		expect(moduleName(note('secret', true))).toBe('Note');
	});
});
