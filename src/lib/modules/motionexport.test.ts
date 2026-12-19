import { describe, expect, it } from 'vitest';
import { fileName, photosOf } from './motionexport';
import type { Layer, Motion } from './motion';

const layer = (kind: Layer['kind'], name: string, data: Record<string, unknown> = {}): Layer => ({ id: name, kind, name, data, keys: [] });
const motion = (layers: Layer[]): Motion => ({ w: 100, h: 100, length: 1, fps: 12, ground: '', layers });

describe('motion export', () => {
	it('names the file after the top layer, made safe', () => {
		expect(fileName(motion([]))).toBe('motion');
		expect(fileName(motion([layer('text', 'a'), layer('text', 'Hej då! 2')]))).toBe('Hej-då-2');
		expect(fileName(motion([layer('text', '!!!')]))).toBe('-');
		expect(fileName(motion([layer('text', 'x'.repeat(40))]))).toHaveLength(30);
	});
	it('finds every photo once: photos, Free drawings on a photo, stop-motion frames', () => {
		const m = motion([
			layer('photo', 'p', { src: '/api/images/a' }),
			layer('free', 'f', { photo: '/api/images/b' }),
			layer('free', 'g', {}),
			layer('stop', 's', { fps: 12, frames: [{ photo: '/api/images/a' }, { strokes: [] }, { photo: '/api/images/c' }] }),
			layer('text', 't', { font: 'Anton' })
		]);
		expect([...photosOf(m)]).toEqual(['/api/images/a', '/api/images/b', '/api/images/c']);
	});
});
