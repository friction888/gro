import { describe, expect, it } from 'vitest';
import { fill, slim } from './storage.js';
import { template } from './templates.js';

describe('Simple types', () => {
	it('stores only what differs from the defaults, and fills the rest back in', () => {
		const code = { html: '<b>x</b>', css: '', js: '' };
		const look = { header: false, background: 'primary', locked: false, hidePhone: false };
		const mod = (id: string, edited: boolean, t = 'note', values: Record<string, unknown> = { text: 'Mine', textSize: 16 }) => ({ id, type: 'module', look, config: { name: id, code, simple: { template: t, values }, edited } });
		const d = { modules: [mod('a', false), mod('b', true), mod('c', false, 'linklist'), { id: 'f', type: 'folder', look, config: { modules: [mod('d', false)] } }] };
		const t = slim(d);
		type M = { look: object; config: { code: { html: string }; simple: { values: object } } };
		const [a, b, c, f] = t.modules as unknown as M[];
		expect([a, b, c].map((m) => m!.config.code.html)).toEqual(['', '<b>x</b>', '<b>x</b>']); // code: only where written
		expect(a!.config.simple.values).toEqual({ text: 'Mine' }); // 16 is the default text size
		expect(b!.config.simple.values).toEqual({ text: 'Mine', textSize: 16 }); // edited: kept whole
		expect(c!.config.simple.values).toEqual({ text: 'Mine', textSize: 16 }); // a preset gro does not have
		expect(a!.look).toEqual({ background: 'primary' });
		const inner = (f as unknown as { config: { modules: M[] } }).config.modules[0]!;
		expect(inner.config.simple.values).toEqual({ text: 'Mine' }); // inside folders too
		const back = fill(t).modules[0] as unknown as M;
		expect(back.config.simple.values).toEqual({ ...template('note')!.defaults, text: 'Mine' });
		expect(back.look).toEqual({ header: false, background: 'primary', locked: false, hidePhone: false, hidden: false });
	});
	it('gives renamed kinds their new name, unless the owner named the module (2026-10-11)', () => {
		const mod = (t: string, name: string) => ({ id: name, type: 'module', config: { name, simple: { template: t, values: {} }, edited: false } });
		const names = (fill({ modules: [mod('sketch', 'Vector Sketch'), mod('sketch', 'Dotshape'), mod('designtools', 'QuickKit'), mod('sketch', 'Logo ideas'), mod('picture', 'Logo'), mod('palettes', 'Palettes'), mod('board', 'Board')] }).modules as { config: { name: string } }[]).map((m) => m.config.name);
		expect(names).toEqual(['draw', 'draw', 'style', 'Logo ideas', 'Icon / Logo / Pic', 'palette', 'board']); // the Swedish tools (2026-10-20), English again (2026-10-29)
	});
});
