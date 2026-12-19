import { describe, expect, it } from 'vitest';
import { receive, takes, type Parcel } from './sendto';

const free: Parcel = { kind: 'free', name: 'Drawing 1', data: { w: 1600, h: 1000, strokes: [{ brush: 'pen', colour: '#000000', size: 4, points: [[0, 0, 0.5]] }] } };
const pic = { src: '/api/images/0123456789abcdef0123456789abcdef', w: 800, h: 400 };
const colours: Parcel = { kind: 'colours', name: 'palette', colours: ['#111111', '#222222', '#333333'] };

describe('Send to…', () => {
	it('what takes what: drawings as they are where they can be, else a picture; colours only where colours go', () => {
		expect(takes('motion', 'free')).toBe('as is');
		expect(takes('motion', 'picture')).toBe('picture');
		expect(takes('story', 'grid')).toBe('picture');
		expect(takes('sketch-poster', 'free')).toBe('picture');
		expect(takes('sketch-print', 'free')).toBeNull(); // a print takes only colours
		expect(takes('palettes', 'free')).toBeNull();
		expect(takes('motion', 'colours')).toBeNull();
		expect(takes('noise', 'colours')).toBeNull(); // weave was dropped (2026-11-16)
	});
	it('motion: a layer more, fitted to the canvas; a new animation keeps no ground of its own', () => {
		const out = receive('motion', {}, free);
		const m = JSON.parse(out.motion!);
		expect(m.layers).toHaveLength(1);
		expect(m.layers[0]).toMatchObject({ kind: 'free', name: 'Drawing 1' });
		expect(m.layers[0].keys[0].v.size).toBeGreaterThan(0);
		expect('ground' in m).toBe(false);
		const two = JSON.parse(receive('motion', out, { kind: 'picture', name: 'Print' }, pic).motion!);
		expect(two.layers.map((l: { kind: string }) => l.kind)).toEqual(['free', 'photo']);
	});
	it('story: a frame more in the open story; its empty first frame taken over', () => {
		const first = JSON.parse(receive('story', {}, free).stories!);
		expect(first[0].frames).toHaveLength(1);
		expect(first[0].frames[0].drawing.strokes).toHaveLength(1);
		const second = JSON.parse(receive('story', { stories: JSON.stringify(first) }, { kind: 'picture', name: 'x' }, pic).stories!);
		expect(second[0].frames).toHaveLength(2);
		expect(second[0].frames[1].drawing.photo).toBe(pic.src);
	});
	it('draw: into its own mode, the blank one taken over, opened there; a picture to draw on; colours first among its 16', () => {
		expect(receive('sketch', {}, free)).toMatchObject({ freeAt: '0', mode: 'free' });
		const onPhoto = JSON.parse(receive('sketch', {}, { kind: 'picture', name: 'x' }, pic).free!);
		expect(onPhoto[0]).toMatchObject({ w: 1600, h: 800, photo: pic.src });
		const inks = JSON.parse(receive('sketch', {}, colours).colours!);
		expect(inks).toHaveLength(16);
		expect(inks.slice(0, 3)).toEqual(['#111111', '#222222', '#333333']);
	});
	it('print: a picture on the Poster, shown next time', () => {
		const out = receive('sketch-poster', {}, { kind: 'picture', name: 'x' }, pic);
		expect(out.mode).toBe('poster');
		expect(JSON.parse(out.poster!).items[0]).toMatchObject({ kind: 'picture', src: pic.src });
	});
	it('colours: palette and print take them; nothing without a picture where one is needed', () => {
		expect(JSON.parse(receive('palettes', {}, colours).colours!)).toEqual(colours.colours);
		expect(JSON.parse(receive('sketch-print', {}, colours).raster!).inks).toEqual(colours.colours);
		expect(JSON.parse(receive('sketch-print', { raster: JSON.stringify({ effect: 'riso', inks: ['#ffffff'] }) }, colours).raster!)).toMatchObject({ effect: 'riso', inks: colours.colours });
		expect(receive('sketch-print', {}, colours).mode).toBe('print');
		expect(receive('sketch-poster', {}, free)).toEqual({});
	});
	it('motion, as a frame: the next frame of its top stop-motion layer; none without one', () => {
		expect(receive('motion-frame', {}, free)).toEqual({});
		const stop = { id: 's', kind: 'stop', name: 'Stop motion', data: { fps: 12, frames: [{ w: 1600, h: 900, strokes: [] }] }, keys: [] };
		const values = { motion: JSON.stringify({ w: 1080, h: 1080, length: 3, fps: 24, ground: '', layers: [stop] }) };
		const frames = (out: Record<string, string>) => JSON.parse(out.motion!).layers[0].data.frames;
		expect(frames(receive('motion-frame', values, free))).toHaveLength(2);
		expect(frames(receive('motion-frame', values, { kind: 'picture', name: 'x' }, pic))[1]).toMatchObject({ w: 1600, h: 900, photo: pic.src });
	});
});
