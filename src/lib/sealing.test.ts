import { describe, expect, it } from 'vitest';
import { codeIn, sealBoard } from './sealing';

const preset = { id: 'p', type: 'module', config: { name: '', edited: false, simple: { template: 'clock', values: {} } } };
const edited = { id: 'e', type: 'module', config: { name: '', edited: true, code: { html: '', css: '', js: 'steal()' }, simple: { template: 'clock', values: {} } } };
const bare = { id: 'b', type: 'module', config: { name: '', edited: false, code: { html: '', css: '', js: 'steal()' } } };
const unknown = { id: 'u', type: 'module', config: { name: '', edited: false, code: { html: '', css: '', js: 'steal()' }, simple: { template: 'nothing-like-it', values: {} } } };
const folder = { id: 'f', type: 'folder', config: { title: 'F', modules: [edited, preset] } };

describe('sealing code from a shared file', () => {
	it('counts modules with code of their own, in folders and other dashboards, and own My modules', () => {
		expect(codeIn({ dashboard: { modules: [preset, edited, folder] }, dashboards: [{ dashboard: { modules: [bare] } }], mymodules: [{ imported: false }, { imported: true }] })).toBe(4);
		expect(codeIn({ dashboard: { modules: [preset] } })).toBe(0);
		expect(codeIn({ dashboard: { modules: [unknown] } })).toBe(1); // a preset gro does not know runs the file's code
		expect(codeIn(null)).toBe(0);
	});

	it('seals those modules, folders included, and leaves presets alone', () => {
		const out = sealBoard({ modules: [preset, edited, bare, folder] });
		const sealed = (m: unknown) => !!(m as { config: { sealed?: boolean } }).config.sealed;
		expect(out.modules.map(sealed)).toEqual([false, true, true, false]);
		expect(((out.modules[3] as typeof folder).config.modules as unknown[]).map(sealed)).toEqual([true, false]);
	});
});
