import { describe, expect, it } from 'vitest';
import { madeLately, nothingMade, startNew } from './drawstart';

const stroke = { brush: 'pen', colour: '#000000', size: 4, points: [[0, 0, 1]] };
const free = (n: number) => JSON.stringify(Array.from({ length: n }, (_, i) => ({ w: 1600, h: 1000, strokes: i === 1 ? [] : [stroke] })));

describe("draw's start screen", () => {
	it('opens first only while nothing is made', () => {
		expect(nothingMade({})).toBe(true);
		expect(nothingMade({ colours: '[]' })).toBe(true);
		expect(nothingMade({ mode: 'pixel' })).toBe(false); // a mode picked: it opens there
		expect(nothingMade({ free: free(1) })).toBe(false);
		expect(nothingMade({ poster: '{}' })).toBe(false);
	});
	it('lists what is drawn, newest first in each mode, blank ones left out', () => {
		expect(madeLately({ free: free(3) })).toEqual([{ mode: 'free', at: 2 }, { mode: 'free', at: 0 }]);
		expect(madeLately({})).toEqual([]);
	});
	it('a new drawing in the mode picked, or the last one while it is still blank', () => {
		expect(startNew({}, 'free')).toEqual({ mode: 'free', freeAt: '0' }); // nothing yet: the blank one there is
		const two = startNew({ free: free(1) }, 'free');
		expect(JSON.parse(String(two.free))).toHaveLength(2);
		expect(two.freeAt).toBe('1');
		expect(startNew({ free: free(2) }, 'free')).toEqual({ mode: 'free', freeAt: '1' }); // its last one is blank
		expect(startNew({ free: free(1) }, 'poster')).toEqual({ mode: 'poster' });
	});
});
