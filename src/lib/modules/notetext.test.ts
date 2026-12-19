import { describe, expect, it } from 'vitest';
import { clearDone, firstLine, hasRich, items, marks, rich, toggle } from './notetext';

describe('a Note while not being written in', () => {
	it('makes web addresses links and **words** bold, and nothing else', () => {
		expect(rich('see https://gro.app/x, **now**')).toBe('see <a href="https://gro.app/x" target="_blank" rel="noopener noreferrer">https://gro.app/x</a>, <strong>now</strong>');
		expect(rich('<b>no</b> & javascript:alert(1)')).toBe('&lt;b&gt;no&lt;/b&gt; &amp; javascript:alert(1)'); // shown as written
		expect(rich('a "quote" https://x.se/?a=1&b=2')).toContain('href="https://x.se/?a=1&amp;b=2"');
		expect([hasRich('plain words'), hasRich('**yes**'), hasRich('go to https://a.se')]).toEqual([false, true, true]);
	});

	it('has *italic* and ==highlight== too, shared with Text; a mark needs words just inside it', () => {
		expect(marks('**Big** *soft* ==bright== ***both***')).toBe('<strong>Big</strong> <em>soft</em> <mark>bright</mark> <em><strong>both</strong></em>');
		expect(marks('5 * 3 * 2, a == b, ** no **')).toBe('5 * 3 * 2, a == b, ** no **');
		expect(marks('*<i>x</i>*')).toBe('<em>&lt;i&gt;x&lt;/i&gt;</em>');
		expect([hasRich('*one*'), hasRich('==two=='), hasRich('a * b')]).toEqual([true, true, false]);
	});

	it('is a checklist: ticking keeps "[x] " in the text, and ticked items can be cleared', () => {
		const text = 'milk\n\n[x] bread\neggs';
		expect(items(text)).toEqual([{ done: false, label: 'milk' }, { done: true, label: 'bread' }, { done: false, label: 'eggs' }]);
		expect(toggle(text, 2)).toBe('milk\n\n[x] bread\n[x] eggs');
		expect(toggle(text, 1)).toBe('milk\n\nbread\neggs');
		expect(clearDone(toggle(text, 0))).toBe('\neggs');
		expect(firstLine('\n[x] bread\nmilk')).toBe('bread');
	});
});
