import { expect, it } from 'vitest';
import { kaleidoscope, PICO8, readColours, svgMatrix } from './draw';

it('a draw keeps its own 16 colours, else PICO-8’s', () => {
	const mine = [...PICO8.slice(0, 15), '#abcdef'];
	expect(readColours(JSON.stringify(mine)).at(-1)).toBe('#ABCDEF');
	expect(readColours(undefined)).toEqual(PICO8);
	expect(readColours('["#000000"]')).toEqual(PICO8); // not 16: PICO-8's
	expect(readColours('nonsense')).toEqual(PICO8);
});

it('Snowflake: each part turned, and turned mirrored, round the middle; the drawing itself first', () => {
	const m = kaleidoscope(4, 10, 10);
	expect(m).toHaveLength(8);
	expect(svgMatrix(m[0]!)).toBe('');
	const at = ([a, b, c, d, e, f]: number[], [x, y]: number[]) => [a! * x! + c! * y! + e!, b! * x! + d! * y! + f!].map((v) => Math.round(v * 1000) / 1000);
	expect(at(m[1]!, [12, 10])).toEqual([8, 10]); // mirrored across the upright middle
	expect(at(m[2]!, [12, 10])).toEqual([10, 12]); // a quarter turn
	expect(kaleidoscope(0, 5, 5)).toEqual([[1, 0, 0, 1, 0, 0]]);
});
