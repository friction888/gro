import { describe, expect, it } from 'vitest';
import { blankStory, bubbleH, bubblePaths, moveCard, newCard, newPage, newPart, panelBoxes, relayout, newStory, readStories, storyName, caption, duplicate, frameH, length, newFrame, readStory, reshape, sheets, shift } from './story';

describe('story', () => {
	it('frames in the story\'s shape', () => {
		expect([frameH('16:9'), frameH('1:1'), frameH('9:16'), frameH('2.39:1')]).toEqual([900, 1600, 2844, 669]);
		const s = newStory();
		expect(reshape(s, '1:1').frames[0]!.drawing.h).toBe(1600);
	});
	it('moves, copies and counts frames', () => {
		const [a, b, c] = [newFrame('16:9'), newFrame('16:9'), newFrame('16:9')];
		expect(shift([a, b, c], 0, 1).map((f) => f.id)).toEqual([b.id, a.id, c.id]);
		expect(shift([a, b], 0, -1)).toEqual([a, b]); // the first stays first
		const d = duplicate([a, b], 0);
		expect(d).toHaveLength(3);
		expect(d[1]!.id).not.toBe(a.id);
		expect(d[1]!.secs).toBe(a.secs);
		expect(length([{ ...a, secs: 45 }, { ...b, secs: 35 }])).toBe('1 min 20 s');
		expect(length([{ ...a, secs: 4 }])).toBe('4 s');
		expect(caption({ ...a, shot: 'Wide', move: 'Pan', secs: 3 }, 2)).toBe('2 · Wide · Pan · 3 s');
	});
	it('six frames a sheet', () => {
		const frames = Array.from({ length: 13 }, () => newFrame('16:9'));
		expect(sheets(frames).map((s) => s.length)).toEqual([6, 6, 1]);
		expect(sheets([])).toEqual([[]]);
	});
	it('reads stored stories, mending them; at least one frame', () => {
		expect(readStory('x').frames).toHaveLength(1);
		const f = { ...newFrame('16:9'), shot: 'Nope', secs: 9999 };
		const s = readStory(JSON.stringify({ title: 'Trailer', aspect: '4:3', frames: [f, { id: 'bad' }] }));
		expect(s).toMatchObject({ title: 'Trailer', aspect: '4:3' });
		expect(s.frames).toHaveLength(1);
		expect(s.frames[0]).toMatchObject({ shot: '', secs: 600, drawing: { h: 1200 } });
	});
});

it('keeps several stories; one kept alone from before becomes the first', () => {
	const old = JSON.stringify({ title: 'Trailer', aspect: '16:9', frames: [newFrame('16:9')] });
	expect(readStories(undefined, old).map((s) => s.title)).toEqual(['Trailer']);
	expect(readStories(JSON.stringify([{ title: 'A' }, { title: 'B' }]), old).map((s) => s.title)).toEqual(['A', 'B']);
	expect(readStories('[]')).toHaveLength(1);
	expect(storyName({ ...newStory(), title: '  ' }, 1)).toBe('Story 2');
	expect(readStories(undefined, old)[0]!.kind).toBe('movie'); // a story from before kinds
});

describe('story: Comic and Plot (2026-10-30)', () => {
	it('lays panels out on the page, a gutter between them, inside the margins', () => {
		const four = panelBoxes('grid4');
		expect(four).toHaveLength(4);
		expect(four[0]).toEqual({ x: 40, y: 40, w: 450, h: 657 });
		expect(four[1]!.x - (four[0]!.x + four[0]!.w)).toBe(20); // the gutter
		expect(four[3]!.x + four[3]!.w).toBe(960);
		expect(panelBoxes('one')).toEqual([{ x: 40, y: 40, w: 920, h: 1334 }]);
	});
	it('a page in another layout keeps its panels, makes more, keeps the extra ones', () => {
		const page = newPage('grid4');
		const two = relayout(page, 'two');
		expect(two.panels).toHaveLength(4); // the two not shown are kept
		expect(two.panels[0]!.id).toBe(page.panels[0]!.id);
		expect(two.panels[0]!.drawing.h).toBe(Math.round((1600 * panelBoxes('two')[0]!.h) / panelBoxes('two')[0]!.w));
		expect(relayout(page, 'grid6').panels).toHaveLength(6);
	});
	it('moves a scene card along, and on into the next act', () => {
		const [a, b] = [{ ...newPart(), cards: [newCard(), newCard()] }, newPart()];
		const [c1, c2] = a.cards;
		expect(moveCard([a, b], 0, 0, 1)[0]!.cards.map((c) => c.id)).toEqual([c2!.id, c1!.id]);
		const across = moveCard([a, b], 0, 1, 1);
		expect(across[0]!.cards.map((c) => c.id)).toEqual([c1!.id]);
		expect(across[1]!.cards[0]!.id).toBe(c2!.id);
		expect(moveCard([a, b], 0, 0, -1)).toEqual([a, b]); // the very first stays first
	});
	it('reads Comic and Plot back, mending them', () => {
		const s = { ...newStory('comic'), pages: [{ ...newPage('one'), bubbles: [{ id: 'b', kind: 'speech', text: 'Hi', x: 1, y: 2, w: 3, tail: 'up' }] }] };
		const back = readStory(JSON.stringify(s));
		expect(back.kind).toBe('comic');
		expect(back.pages[0]!.bubbles[0]).toMatchObject({ text: 'Hi', tail: 'none' });
		expect(readStory(JSON.stringify({ ...newStory('plot'), named: 'chapter' })).named).toBe('chapter');
	});
	it('a bubble\'s outline: a body and its tail; a caption has none', () => {
		const b = { id: 'b', kind: 'speech' as const, text: '', x: 500, y: 300, w: 280, tail: 'left' as const };
		expect(bubbleH(2)).toBe(112);
		const [body, tail] = bubblePaths(b, 2);
		expect(body).toMatch(/^M\d/);
		expect(tail).toContain('L'); // a point, down to the left
		expect(bubblePaths({ ...b, kind: 'thought' }, 1)).toHaveLength(3);
		expect(bubblePaths({ ...b, kind: 'caption' }, 1)).toHaveLength(1);
		expect(bubblePaths({ ...b, tail: 'none' }, 1)).toHaveLength(1);
	});
});

describe('blankStory (the start screen)', () => {
	it('is blank until something is written or drawn, in any kind', () => {
		const s = newStory();
		expect(blankStory(s)).toBe(true);
		expect(blankStory({ ...s, title: 'Heist' })).toBe(false);
		expect(blankStory({ ...s, frames: [...s.frames, s.frames[0]!] })).toBe(false);
		expect(blankStory({ ...s, aspect: '9:16' })).toBe(false);
		expect(blankStory({ ...s, frames: [{ ...s.frames[0]!, notes: 'Door opens' }] })).toBe(false);
		expect(blankStory({ ...s, parts: [{ ...s.parts[0]!, cards: [{ ...s.parts[0]!.cards[0]!, who: 'Ana' }] }] })).toBe(false);
		expect(blankStory({ ...s, pages: [{ ...s.pages[0]!, bubbles: [{ id: 'b', kind: 'speech', text: 'Hi', x: 0, y: 0, w: 100, tail: 'none' }] }] })).toBe(false);
	});
});
