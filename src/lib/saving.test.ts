import { describe, expect, it } from 'vitest';
import { boardAt, moduleConfig, type Board } from './board';
import { preset, type ModuleConfig } from './modules';
import { DEFAULT_MODULE_LOOK, type Placement } from './schema';
import { paperAll, notOwn, textFits } from './saving';

const p = (moduleId: string, x: number, y: number): Placement => ({ moduleId, x, y, w: 2, h: 2 });
const lgOnly = (ps: Placement[]) => ({ lg: ps, md: [], sm: [] });
const note = (id: string) => ({ id, type: 'module' as const, look: DEFAULT_MODULE_LOOK, config: preset('note', {}) });
const bm = { id: 'x', type: 'bookmark', look: DEFAULT_MODULE_LOOK, config: { url: 'https://example.com' } };
const withValues = (template: string, values: Record<string, string | number | boolean>): ModuleConfig => ({ name: '', code: { html: '', css: '', js: '' }, edited: false, simple: { template, values } });

describe('notOwn', () => {
	it("takes a Note's Paper For all or For future out of its values", () => {
		const out = notOwn(withValues('note', { paper: 'board', paperFor: 'all' }));
		expect(out.paperFor).toBe('all');
		expect(out.config.simple?.values).toEqual({ paper: 'board' });
	});

	it("takes a Dashboards tile's list and count out, the list read when it is one", () => {
		const list = [{ id: 'home', name: 'Home', icon: '', colour: '' }];
		const out = notOwn(withValues('dashboards', { dashes: JSON.stringify(list), count: 2, size: 1 }));
		expect(out.dashes).toEqual(list);
		expect(out.config.simple?.values).toEqual({ size: 1 });
		expect(notOwn(withValues('dashboards', { dashes: 'not json' })).dashes).toBeUndefined();
		expect(notOwn(withValues('dashboards', { dashes: '{"a":1}' })).dashes).toBeUndefined();
	});

	it('leaves other kinds alone', () => {
		const c = withValues('timer', { paperFor: 'all', dashes: '[]' });
		expect(notOwn(c)).toEqual({ config: c });
	});
});

describe('paperAll', () => {
	it('gives every Note, in folders too, the paper and its look; other modules stay', () => {
		const inner: Board = { modules: [note('deep')], layouts: lgOnly([p('deep', 0, 0)]), groups: [] };
		const folder = { id: 'f', type: 'folder', look: DEFAULT_MODULE_LOOK, config: { title: 'F', ...inner } };
		const b: Board = { modules: [note('top'), bm, folder], layouts: lgOnly([p('top', 0, 0), p('x', 2, 0), p('f', 4, 0)]), groups: [] };
		const all = paperAll(b, 'paper');
		for (const m of [all.modules[0]!, boardAt(all, ['f']).modules[0]!]) {
			expect(moduleConfig(m).simple?.values.paper).toBe('paper');
			expect(m.look.texture).toBe('paper');
		}
		expect(all.modules[1]).toEqual(bm);
	});
});

describe('textFits', () => {
	const measure = (_font: string, line: string) => line.length * 10; // 10 px a letter
	it('fits the longest line and every line, in half-cells', () => {
		// 'Hello' 50 px + pad 2 × (5 + 15) = 90 px → 2 half-cells of 50 px; height 32 × 1.25 + 40 = 80 → 2.
		expect(textFits(withValues('header', { text: 'Hello' }), 50, 5, measure, {}, 'sans')).toEqual({ w: 2, h: 2 });
		// Two lines, the longest 'Longer words' 120 px + 40 → 4; height 32 × 2.35 + 40 = 115.2 → 3.
		expect(textFits(withValues('header', { text: 'Hi\nLonger words' }), 50, 5, measure, {}, 'sans')).toEqual({ w: 4, h: 3 });
	});

	it('measures in its font, weight, size and case, and never wider than a row', () => {
		let seen = '';
		const spy = (font: string, line: string) => ((seen = `${font}|${line}`), 10);
		textFits(withValues('header', { text: 'abc', weight: 'bold', textSize: 20, font: 'mono', case: 'upper' }), 50, 0, spy, { mono: 'monospace' }, 'sans');
		expect(seen).toBe('700 20px monospace|ABC');
		expect(textFits(withValues('header', { text: 'x'.repeat(1000) }), 10, 0, measure, {}, 'sans').w).toBe(48);
	});
});
