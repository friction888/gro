import { describe, expect, it } from 'vitest';
import { animationCss, bezierCss, gradientCss, gradientSvg, lorem, placeholderSvg, fitSide, promptFor, ratioOf, rgba, scaleCss, shadowCss, toPx, toRem, typeScale } from './designtools';

describe('QuickKit (was Design tools)', () => {
	it('finds ratios and the other side', () => {
		expect(ratioOf(1920, 1080)).toEqual({ a: 16, b: 9, decimal: 1.778 });
		expect(ratioOf(1080, 1350)).toEqual({ a: 4, b: 5, decimal: 0.8 });
		expect(ratioOf(0, 5)).toBeNull();
		expect(fitSide(16 / 9, 1280, true)).toBe(720);
		expect(fitSide(16 / 9, 720, false)).toBe(1280);
	});

	it('turns px into rem and back, and makes a type scale', () => {
		expect(toRem(24)).toBe(1.5);
		expect(toPx(0.875)).toBe(14);
		expect(toRem(20, 10)).toBe(2);
		const s = typeScale(16, 1.25);
		expect(s.map((x) => x.px)).toEqual([10.2, 12.8, 16, 20, 25, 31.3, 39.1, 48.8]);
		expect(scaleCss(s)).toContain('--step-0: 1rem; /* 16px */');
		expect(scaleCss(s)).toContain('--step-n2: 0.6375rem;');
	});

	it('writes box-shadow, easing and animation CSS', () => {
		expect(rgba('#1b1c44', 25)).toBe('rgb(27 28 68 / 0.25)');
		expect(shadowCss({ x: 0, y: 8, blur: 24, spread: -4, colour: '#000000', opacity: 30, inset: false })).toBe('box-shadow: 0px 8px 24px -4px rgb(0 0 0 / 0.3);');
		expect(bezierCss([0.34, 1.56, 0.64, 1])).toBe('cubic-bezier(0.34, 1.56, 0.64, 1)');
		const a = animationCss('Slide up', 400, [0, 0, 0.58, 1], false);
		expect(a).toContain('@keyframes slide-up {');
		expect(a).toContain('animation: slide-up 400ms cubic-bezier(0, 0, 0.58, 1) both;');
		expect(promptFor('a soft shadow on cards', 'box-shadow: x;')).toMatch(/^Add this to my project: a soft shadow on cards\. Use exactly this CSS/);
	});
});

describe('Gradient (2026-10-29)', () => {
	const g = { kind: 'linear' as const, angle: 90, stops: ['#ff0000', '#0000ff'], grain: 0 };
	it('writes each kind as CSS', () => {
		expect(gradientCss(g)).toBe('background-image: linear-gradient(90deg, #ff0000, #0000ff);');
		expect(gradientCss({ ...g, kind: 'radial' })).toContain('radial-gradient(circle at 50% 50%, #ff0000, #0000ff)');
		expect(gradientCss({ ...g, kind: 'conic' })).toContain('conic-gradient(from 90deg at 50% 50%, #ff0000, #0000ff, #ff0000)'); // round, back to the first
		const mesh = gradientCss({ ...g, kind: 'mesh', stops: ['#111111', '#ff0000', '#00ff00'] });
		expect(mesh).toMatch(/^background-color: #111111;\nbackground-image: radial-gradient\(at 0% 0%, #ff0000 0px, transparent 55%\),\n  radial-gradient\(at 100% 0%, #00ff00/);
	});
	it('adds grain on top, blended', () => {
		const css = gradientCss({ ...g, grain: 30 });
		expect(css).toMatch(/background-image: url\("data:image\/svg\+xml,[^"]*opacity='0.30'/);
		expect(css).toContain('background-blend-mode: overlay, normal;');
	});
	it('as SVG: a line through the middle at the angle; none for Conic', () => {
		expect(gradientSvg(g, 800, 500)).toContain('x1="0" y1="250" x2="800" y2="250"'); // 90deg: left to right
		expect(gradientSvg({ ...g, kind: 'mesh', stops: ['#111111', '#ff0000'] })).toContain('stop-opacity="0"');
		expect(gradientSvg({ ...g, kind: 'conic' })).toBeNull();
	});
});

describe('Placeholders (2026-10-29)', () => {
	it('dummy text in words, sentences or paragraphs, the classic opening, the same for a seed', () => {
		expect(lorem('words', 5)).toBe('Lorem ipsum dolor sit amet');
		expect(lorem('words', 12, 3).split(' ')).toHaveLength(12);
		expect(lorem('sentences', 3, 2).split('. ')).toHaveLength(3);
		expect(lorem('sentences', 2, 2).startsWith('Lorem ipsum dolor sit amet, ')).toBe(true);
		expect(lorem('paragraphs', 3, 5).split('\n\n')).toHaveLength(3);
		expect(lorem('paragraphs', 2, 9)).toBe(lorem('paragraphs', 2, 9));
		expect(lorem('words', 4, 7, false)).not.toMatch(/^Lorem ipsum dolor sit/);
	});
	it('a placeholder picture with its size written on it', () => {
		const svg = placeholderSvg(800, 600, '#eeeeee', '#333333');
		expect(svg).toContain('width="800" height="600"');
		expect(svg).toContain('>800 × 600</text>');
		expect(placeholderSvg(400, 400, '#fff', '#000', 'Hero <img>')).toContain('>Hero &lt;img&gt;</text>');
	});
});
