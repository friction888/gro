import { describe, expect, it } from 'vitest';
import { carry, droppedText, farEnough, frameRect, markD, markDots, pictureSizes, untie, type Mark, type Piece, linkPiece, mergeBoards, land, notePiece, withLanding, nextName, readBoards, arrowD, classify, edgeToward, ends, fit, freeSpot, inkD, readMarks, stringD, noteHtml, readPieces, readView, titleOf, toBoard, zoomAt } from './pinboard';

describe('board', () => {
	it('carries what lies in a frame when it moves, and nothing outside it', () => {
		const frame = { id: 'f', kind: 'frame' as const, x: 0, y: 0, w: 400, h: 300, text: 'Bench' };
		const inNote = { id: 'n', kind: 'note' as const, x: 50, y: 50, w: 100, h: 60 };
		const outNote = { id: 'o', kind: 'note' as const, x: 500, y: 50, w: 100, h: 60 };
		const halfOut = { id: 'h', kind: 'note' as const, x: 380, y: 50, w: 100, h: 60 }; // its middle is outside
		const got = carry(frame, [frame, inNote, outNote, halfOut], [
			{ id: 'a', kind: 'ink', colour: '#fff', width: 3, points: [[10, 10], [200, 150]] },
			{ id: 'b', kind: 'ink', colour: '#fff', width: 3, points: [[600, 10], [700, 20]] },
			{ id: 'c', kind: 'arrow', colour: '#fff', from: [100, 100], to: [900, 900] },
			{ id: 'd', kind: 'string', colour: '#fff', from: 'n', to: 'o' }
		], 10, 20);
		expect(got.pieces.map((p) => [p.id, p.x, p.y])).toEqual([['f', 10, 20], ['n', 60, 70], ['o', 500, 50], ['h', 380, 50]]);
		expect(got.marks[0]).toMatchObject({ points: [[20, 30], [210, 170]] }); // a pen line in it moves
		expect(got.marks[1]).toMatchObject({ points: [[600, 10], [700, 20]] }); // one outside stays
		expect(got.marks[2]).toMatchObject({ from: [110, 120], to: [900, 900] }); // only the arrow's end in it
		expect(got.marks[3]).toMatchObject({ from: 'n', to: 'o' }); // tied ends follow their pieces anyway
	});

	it('puts new pieces inside frames, never around them', () => {
		const frame = { id: 'f', kind: 'frame' as const, x: 0, y: 0, w: 600, h: 600 };
		expect(freeSpot([frame], [300, 300], [100, 100])).toEqual([250, 250]);
	});

	it('tells links, pictures and notes apart', () => {
		expect(classify(' https://pitchfork.com/news ')).toEqual({ kind: 'link', url: 'https://pitchfork.com/news' });
		expect(classify('https://example.com/cat.JPG?w=800')).toEqual({ kind: 'image', url: 'https://example.com/cat.JPG?w=800' });
		expect(classify('Call mum https://x.se')).toEqual({ kind: 'note', text: 'Call mum https://x.se' });
	});

	it('makes * and - lines bullets, keeps links and bold, and lets nothing typed run', () => {
		expect(noteHtml('Plan\n* **one**\n- two\nend')).toBe('<p>Plan</p><ul><li><strong>one</strong></li><li>two</li></ul><p>end</p>');
		expect(noteHtml('see https://gro.se')).toContain('<a href="https://gro.se"');
		expect(noteHtml('<img src=x onerror=alert(1)>')).toBe('<p>&lt;img src=x onerror=alert(1)&gt;</p>');
	});

	it("reads a page's title", () => {
		expect(titleOf('<html><head><title>The National &amp; friends</title>')).toBe('The National & friends');
		expect(titleOf('<meta property="og:title" content="Better title"><title>x</title>')).toBe('Better title');
		expect(titleOf('nothing')).toBe('');
	});

	it('fits, zooms around the pointer and maps the pointer to the board', () => {
		const v = fit([{ id: 'a', kind: 'note', x: 0, y: 0, w: 200, h: 100 }, { id: 'b', kind: 'note', x: 800, y: 400, w: 200, h: 100 }], 600, 400);
		expect(v.zoom).toBeCloseTo(0.52);
		expect(toBoard(v, 300, 200).map(Math.round)).toEqual([500, 250]); // the middle of everything in the middle
		const z = zoomAt({ x: 0, y: 0, zoom: 1 }, 2, 100, 100);
		expect(toBoard(z, 100, 100)).toEqual([100, 100]); // the point under the pointer stays put
		expect(zoomAt({ x: 0, y: 0, zoom: 1 }, 99, 0, 0).zoom).toBe(2.5);
	});

	it('puts a new piece in the nearest empty spot', () => {
		expect(freeSpot([], [100, 100], [40, 20])).toEqual([80, 90]);
		const taken = [{ id: 'a', kind: 'note' as const, x: 0, y: 0, w: 200, h: 200 }];
		const [x, y] = freeSpot(taken, [100, 100], [100, 100]);
		expect(x >= 216 || y >= 216 || x + 100 + 16 <= 0 || y + 100 + 16 <= 0).toBe(true); // clear of it
		expect(Math.hypot(x + 50 - 100, y + 50 - 100)).toBeLessThan(250); // and near
	});

	it('ties strings and arrows to the edges of pieces, which they follow', () => {
		const a = { id: 'a', kind: 'note' as const, x: 0, y: 0, w: 100, h: 100 }, b = { id: 'b', kind: 'note' as const, x: 300, y: 0, w: 100, h: 100 };
		expect(edgeToward(a, [350, 50])).toEqual([100, 50]);
		expect(ends({ id: 's', kind: 'string', from: 'a', to: 'b', colour: '#f00' }, [a, b])).toEqual([[100, 50], [300, 50]]);
		expect(ends({ id: 's', kind: 'arrow', from: [0, 300], to: 'b', colour: '#f00' }, [a, b])![0]).toEqual([0, 300]);
		expect(ends({ id: 's', kind: 'string', from: 'a', to: 'gone', colour: '#f00' }, [a, b])).toBeNull();
		expect(stringD([[0, 0], [100, 0]])).toBe('M0 0Q50 10 100 0'); // it hangs
		expect(arrowD([[0, 0], [100, 0]], 10)).toMatch(/^M0 0L100 0M/);
		expect(inkD([[0, 0], [10, 0], [20, 10]])).toBe('M0 0Q10 0 15 5L20 10');
		expect(readMarks('[{"id":"x","kind":"ink","points":[]},{"id":"y","kind":"string","from":"a"},{"kind":"ink"}]')).toHaveLength(1);
	});

	it('reads stored pieces and view safely', () => {
		expect(readPieces('[{"id":"a","kind":"note","x":1,"y":2,"w":3,"h":4},{"id":"b","kind":"bomb","x":0,"y":0,"w":1,"h":1}]')).toHaveLength(1);
		expect(readPieces('nope')).toEqual([]);
		expect(readView('{"x":1,"y":2,"zoom":9}')).toEqual({ x: 1, y: 2, zoom: 2.5 });
		expect(readView('')).toBeNull();
	});
	it('keeps several boards, the old single board becoming the first', () => {
		const old = readBoards({ pieces: '[{"id":"a","kind":"note","x":1,"y":2,"w":3,"h":4}]', view: '{"x":1,"y":2,"zoom":1}' });
		expect(old).toEqual([{ name: 'Board 1', pieces: [{ id: 'a', kind: 'note', x: 1, y: 2, w: 3, h: 4 }], marks: [], view: { x: 1, y: 2, zoom: 1 } }]);
		const two = readBoards({ boards: JSON.stringify([{ name: 'Ideas', pieces: [], marks: [] }, { name: 'Trip', pieces: [], marks: [], view: { x: 0, y: 0, zoom: 9 } }]), pieces: 'ignored' });
		expect(two.map((b) => b.name)).toEqual(['Ideas', 'Trip']);
		expect(two[1]!.view!.zoom).toBe(2.5);
		expect(readBoards({ boards: 'nope' })).toHaveLength(1);
		expect(nextName([{ name: 'Board 2', pieces: [], marks: [] }])).toBe('Board 3');
	});

	it('saves a link as a strip, or as a card with its picture and where it is from', () => {
		expect(linkPiece('a', 'https://x.se', 'X')).toEqual({ id: 'a', kind: 'link', w: 280, h: 76, url: 'https://x.se', title: 'X' });
		expect(linkPiece('b', 'https://y.se', 'Y', { src: '/api/images/0123', about: 'A channel' })).toEqual({ id: 'b', kind: 'link', w: 240, h: 230, url: 'https://y.se', title: 'Y', src: '/api/images/0123', about: 'A channel' });
	});

	it('makes the boardSets there were one: one Landing, every other board after it, names kept apart', () => {
		const a = [{ name: 'Landing', landing: true as const, marks: [], pieces: [{ id: 'p1', kind: 'postit' as const, x: 0, y: 0, w: 180, h: 180, text: 'one' }] }, { name: 'Ideas', pieces: [], marks: [] }];
		const b = [{ name: 'Ideas', pieces: [{ id: 'p2', kind: 'note' as const, x: 5, y: 5, w: 240, h: 150, text: 'two' }], marks: [] }, { name: 'Landing', landing: true as const, marks: [], pieces: [{ id: 'p3', kind: 'postit' as const, x: 0, y: 0, w: 180, h: 180, text: 'three' }] }];
		const one = mergeBoards([a, b]);
		expect(one.map((s) => s.name)).toEqual(['Landing', 'Ideas', 'Ideas 2']);
		expect(one[0]!.pieces.map((p) => p.text)).toEqual(['one', 'three']);
		expect(one[0]!.pieces[1]!.x).toBeGreaterThanOrEqual(180 + 16); // beside it, not on it
		expect(one[2]!.pieces[0]!.text).toBe('two');
		expect(mergeBoards([]).map((s) => s.name)).toEqual(['Landing', 'Board 1']); // no board yet
	});

	it('has a Landing board first, where Notes land beside what landed last, covering nothing', () => {
		const mine = { name: 'Ideas', pieces: [], marks: [] };
		expect(withLanding([mine]).map((b) => b.name)).toEqual(['Landing', 'Ideas']);
		const kept = withLanding([mine, { name: 'Landing', pieces: [], marks: [], landing: true }]);
		expect(kept.map((b) => b.name)).toEqual(['Landing', 'Ideas']); // moved first, not made twice
		const once = land({ boards: JSON.stringify([mine]) }, [notePiece('a', 'Call mother'), notePiece('b', 'A longer note\nwith two lines')]);
		const boards = readBoards({ boards: once });
		expect(boards.map((b) => [b.name, !!b.landing])).toEqual([['Landing', true], ['Ideas', false]]);
		const [a, b] = boards[0]!.pieces;
		expect([a!.kind, b!.kind]).toEqual(['postit', 'note']);
		expect(b!.x).toBeGreaterThanOrEqual(a!.x + a!.w + 16); // beside it, not on it
		const again = readBoards({ boards: land({ boards: once }, [notePiece('c', 'Third')]) })[0]!.pieces;
		expect(again).toHaveLength(3);
		expect(again[2]!.x).toBeGreaterThanOrEqual(b!.x + b!.w + 16);
	});
});

describe('board drawing and dropping', () => {
	const a: Piece = { id: 'a', kind: 'note', x: 0, y: 0, w: 100, h: 100 };
	const b: Piece = { id: 'b', kind: 'note', x: 300, y: 0, w: 100, h: 100 };
	const marks: Mark[] = [
		{ id: '1', kind: 'string', from: 'a', to: 'b', colour: '' },
		{ id: '2', kind: 'arrow', from: [5, 6], to: 'a', colour: '' },
		{ id: '3', kind: 'ink', points: [[1, 2], [3, 4]], colour: '', width: 3 }
	];
	it('draws each mark, nothing when its piece is gone', () => {
		expect(markD(marks[0]!, [a, b])).toBe(stringD(ends(marks[0] as never, [a, b])!));
		expect(markD(marks[1]!, [a, b])).toBe(arrowD(ends(marks[1] as never, [a, b])!));
		expect(markD(marks[2]!, [])).toBe(inkD([[1, 2], [3, 4]]));
		expect(markD(marks[0]!, [a])).toBe('');
	});
	it("takes a piece's strings and arrows with it, not pen lines", () => {
		expect(untie(marks, 'a').map((m) => m.id)).toEqual(['3']);
		expect(untie(marks, 'b').map((m) => m.id)).toEqual(['2', '3']);
	});
	it('gives Fit the loose ends and pen points', () => {
		expect(markDots(marks).map((p) => [p.x, p.y, p.w, p.h])).toEqual([[5, 6, 1, 1], [1, 2, 1, 1], [3, 4, 1, 1]]);
	});
	it('makes a frame from a box dragged either way', () => {
		expect(frameRect([100.4, 50], [10, 200.6])).toEqual({ x: 10, y: 50, w: 90, h: 151 });
	});
	it('keeps an arrow tied to a piece, or long enough on screen', () => {
		expect(farEnough([0, 0], [10, 0], 1)).toBe(false);
		expect(farEnough([0, 0], [13, 0], 1)).toBe(true);
		expect(farEnough([0, 0], [10, 0], 2)).toBe(true);
		expect(farEnough('a', [0, 0], 1)).toBe(true);
	});
	it('reads the first address of a uri-list, else the text', () => {
		expect(droppedText('# comment\nhttps://a.se\nhttps://b.se', 'x')).toBe('https://a.se');
		expect(droppedText('', 'plain')).toBe('plain');
	});
	it('keeps pictures at most 1000 px and pins them at most 320 wide', () => {
		expect(pictureSizes(4000, 2000)).toEqual({ kept: [1000, 500], pinned: [320, 160] });
		expect(pictureSizes(200, 100)).toEqual({ kept: [200, 100], pinned: [200, 100] });
	});
});
