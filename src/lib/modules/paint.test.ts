import { describe, expect, it } from 'vitest';
import { paint, paintBase, paintHex, readPaint, writePaint } from './paint';
import { ledColour } from './led';

const roles = { tile: '#222222', primary: '#ff0000', secondary: '#00ff00', text: '#eeeeee' };

describe('module colours', () => {
	it('stores the pick and Solid in one value, nothing extra at full Solid', () => {
		expect(readPaint('')).toEqual({ pick: '', solid: 100 });
		expect(readPaint('primary/60')).toEqual({ pick: 'primary', solid: 60 });
		expect(readPaint('#ff2a1a/250')).toEqual({ pick: '#ff2a1a', solid: 100 });
		expect(writePaint({ pick: 'tile', solid: 100 })).toBe('tile');
		expect(writePaint({ pick: '', solid: 40 })).toBe('/40');
	});
	it('gives Auto, a role, an own colour or nothing, with Solid', () => {
		expect(paint('', 'var(--tile-accent)', roles)).toBe('var(--tile-accent)');
		expect(paint('primary', 'x', roles)).toBe('#ff0000');
		expect(paint('secondary', 'x')).toBe('var(--secondary)');
		expect(paint('none', 'x', roles)).toBe('transparent');
		expect(paint('#123456/50', 'x')).toBe('color-mix(in srgb, #123456 50%, transparent)');
		expect(paintBase('none', 'x')).toBe('');
		expect(paintBase('text', 'x', roles)).toBe('#eeeeee'); // an older choice still drawn
		expect(paintHex('tile/50', 'x', roles)).toBe('#22222280');
	});
	it("keeps LED Sign's classic colours and makes Auto its Primary", () => {
		expect(ledColour('two')).toEqual({ on: '#3dff4a', edge: '#ff2a1a' });
		expect(ledColour('', roles)).toEqual({ on: '#ff0000' });
		expect(ledColour('none', roles)).toEqual({ on: 'transparent' });
	});
});
