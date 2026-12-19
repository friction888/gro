import { describe, expect, it } from 'vitest';
import { columns, MARK, ledColour, ownMark, fillSources, inStadium, machineWords, MARKS, playlist, separator, SERVICES, sourcesIn, step } from './led';

describe('LED Sign', () => {
	it('spells in 5 × 7 dots, a dark column after each letter', () => {
		expect(columns('I')).toEqual([0x41, 0x7f, 0x41, 0]);
		expect(columns('é')).toHaveLength(6); // a letter of its own
		expect(columns('ñ')).toEqual(columns('n')); // no dots for it: its plain form
		expect(columns('€')).toEqual(columns('?'));
	});

	it('fills in the words it knows and leaves out the rest', () => {
		expect(fillSources('{ip}  and {joke}', { '{ip}': '1.2.3.4' })).toBe('1.2.3.4 and');
		expect(fillSources('Hi {insult} {rude} {joke} {chuck} {kanye}', {})).toBe('Hi'); // words taken out, gone
		expect(sourcesIn('Hi {fact} {cpu} {time}')).toEqual(['{cpu}', '{fact}']);
		expect(machineWords({ uptime: 90000, cpu: { percent: 12.4, temp: null }, memory: { total: 8, used: 2 } })).toEqual({ '{cpu}': 'CPU 12%', '{memory}': 'MEM 25%', '{uptime}': 'UP 1d 1h' });
	});

	it('plays the lines one after another, Random mix between them', () => {
		expect(playlist('one\n\n two ', false, () => 'x')).toEqual(['one', 'two']);
		expect(playlist('one\ntwo', true, () => 'x')).toEqual(['one', 'x', 'two', 'x']);
		expect(playlist('', true, () => 'x')).toEqual(['x']);
	});

	it('reads what the services answer', () => {
		expect(SERVICES['{quote}']!.read('[{"q":"Be happy.","a":"Dan"}]')).toBe('“Be happy.” – Dan');
		expect(SERVICES['{dadjoke}']!.read('Plain text joke')).toBe('Plain text joke');
		expect(SERVICES['{advice}']!.read('{"slip":{"advice":"Sleep."}}')).toBe('Sleep.');
		for (const gone of ['{rude}', '{joke}', '{chuck}', '{kanye}']) expect(SERVICES).not.toHaveProperty(gone); // taken out
	});
	it('runs the lines in a row with a gap, the gro logo (unless another mark is picked) and a gap between them (a ticker)', () => {
		const SEPARATOR = separator();
		expect(SEPARATOR).toHaveLength(12 + 10 + 12);
		expect(SEPARATOR.slice(12, -12)).toEqual(MARKS.grologo!.dots);
		expect(Object.keys(MARKS)[0]).toBe('grologo'); // first in the list
		expect(separator('star').slice(12, -12)).toEqual(MARKS.star!.dots);
		expect(SEPARATOR.slice(0, 12).every((c) => c === 0) && SEPARATOR.slice(-12).every((c) => c === 0)).toBe(true);
		expect(separator('pacman').slice(12, -12)).toEqual(MARKS.pacman!.dots);
		expect(separator('bar').slice(12, -12)).toEqual([0x7f]); // | the letters' height
		expect(separator('dash').slice(12, -12)).toEqual([8, 8, 8, 8, 8]); // – across the middle row
		for (const gone of ['g', 'arch', 'fedora', 'ubuntu', 'debian', 'windows', 'apple']) expect(separator(gone)).toEqual(SEPARATOR); // taken out: the gro logo
		expect(separator([0x22, 0x41])).toEqual([...Array(12).fill(0), 0x22, 0x41, ...Array(12).fill(0)]); // the owner's own
		expect(separator([])).toEqual(SEPARATOR); // an own mark not drawn yet
		expect(separator('nonsense')).toEqual(SEPARATOR);
		for (const m of Object.values(MARKS)) expect(m.dots.every((c) => c >= 0 && c < 128)).toBe(true); // seven rows
		const one = [1, 1, 1];
		// The end not on the board yet: nothing joins.
		expect(step(one, 10, 10, () => [9])).toEqual({ dots: one, at: 9 });
		// Its end shows: the next line joins after the separator.
		expect(step(one, 8, 10, () => [9])).toEqual({ dots: [...one, ...SEPARATOR.map((c) => (c ? c | MARK : 0)), 9], at: 7 }); // the mark's columns flagged, for its colour
		// Nothing to say yet: it just moves on.
		expect(step(one, 8, 10, () => null)).toEqual({ dots: one, at: 7 });
		// Far past: the start is dropped, the rest stays where it was on the board.
		const long = Array.from({ length: 100 }, (_, i) => i);
		const got = step(long, -60, 10, () => null);
		expect(got.at).toBe(-30);
		expect(got.dots[0]).toBe(31);
		expect(got.at + got.dots.indexOf(50)).toBe(-61 + 50);
	});
	it('knows the dots inside round ends', () => {
		expect(inStadium(50, 5, 100, 10)).toBe(true);
		expect(inStadium(0.5, 0.5, 100, 10)).toBe(false); // a corner
		expect(inStadium(5, 5, 100, 10)).toBe(true); // the middle of the left end
		expect(inStadium(99.5, 9.5, 100, 10)).toBe(false);
	});
	it("reads the owner's own mark, empty columns at either end left out", () => {
		expect(ownMark('0,0,1c,0,22,0,0,0,0,0,0')).toEqual([0x1c, 0, 0x22]);
		expect(ownMark('')).toEqual([]);
		expect(ownMark('ff,zz')).toEqual([0x7f]); // seven rows at most; nonsense is no dots
	});
	it("takes its colour from the palette, or the owner's own; a sign set to a classic colour keeps it", () => {
		const palette = { primary: '#30ff8a', text: '#d8f9e6' };
		expect(ledColour('primary', palette)).toEqual({ on: '#30ff8a' });
		expect(ledColour('#123456', palette)).toEqual({ on: '#123456' });
		expect(ledColour('amber', palette)).toEqual({ on: '#ffa31a' });
		expect(ledColour('nonsense', palette)).toEqual({ on: '#30ff8a' });
	});
});
