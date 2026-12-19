import { describe, expect, it } from 'vitest';
import { allNotes, noteIds, firstBoard, notePieces, boardValues, isBoard, hideModule, showModule, addAt, addModule, boardAt, bring, duplicate, places, canNest, detach, findModule, removeModule, updateModule, intoFolder, merge, moveOut, phonePlacements, phoneUnits, place, placementsAt, setPhone, renameGroup, switching, writeAt, type Board } from './board';
import { DEFAULT_MODULE_LOOK, type Placement } from './schema';
import { preset } from './modules';

const p = (moduleId: string, x: number, y: number, w = 2, h = 2): Placement => ({ moduleId, x, y, w, h });
const bm = (id: string) => ({ id, type: 'bookmark', look: DEFAULT_MODULE_LOOK, config: { url: 'https://example.com' } });
const lgOnly = (ps: Placement[]) => ({ lg: ps, md: [], sm: [] });
const folder = (id: string, inner: Board) => ({
	id,
	type: 'folder',
	look: DEFAULT_MODULE_LOOK,
	config: { title: 'F', modules: inner.modules, layouts: inner.layouts, groups: inner.groups }
});

describe('board', () => {
	const base: Board = { modules: [bm('a'), bm('b'), bm('c')], layouts: lgOnly([p('a', 0, 0), p('b', 2, 0), p('c', 10, 0)]), groups: [] };

	it('merge joins a group; moving away leaves it; detach leaves it', () => {
		const merged = merge(base, 'lg', [p('c', 4, 0)], 'b', 'g');
		expect(merged.groups).toEqual([{ id: 'g', memberIds: ['c', 'b'] }]);
		expect(place(merged, 'lg', [p('c', 20, 0)]).groups).toEqual([]);
		expect(detach(merged, 'c').groups).toEqual([]);
	});

	it('dropping onto a module makes a new folder in its place', () => {
		const b = intoFolder(base, 'c', 'b', 'f');
		expect(b.modules.map((m) => m.id)).toEqual(['a', 'f']);
		expect(b.layouts.lg).toEqual([p('a', 0, 0), p('f', 2, 0)]);
		expect(boardAt(b, ['f']).modules.map((m) => m.id)).toEqual(['b', 'c']);
		expect((b.modules[1]!.config as { arrange?: string }).arrange).toBe('flow'); // new folders arrange themselves
	});

	it('dropping onto a folder adds the module in its first free spot, left to right', () => {
		const b = intoFolder(intoFolder(base, 'c', 'b', 'f'), 'a', 'f', 'unused');
		expect(b.modules.map((m) => m.id)).toEqual(['f']);
		expect(boardAt(b, ['f']).layouts.lg).toEqual([p('b', 0, 0), p('c', 2, 0), p('a', 4, 0)]);
	});

	it('a whole group merges: it lands against the target and all join its group', () => {
		const g: Board = { ...base, groups: [{ id: 'g1', memberIds: ['b', 'c'] }], layouts: lgOnly([p('a', 0, 0), p('b', 10, 0), p('c', 12, 0)]) };
		const m = merge(g, 'lg', [p('b', 2, 0), p('c', 4, 0)], 'a', 'unused');
		expect(m.layouts.lg).toEqual([p('a', 0, 0), p('b', 2, 0), p('c', 4, 0)]);
		expect(m.groups).toEqual([{ id: 'g1', memberIds: ['b', 'c', 'a'] }]);
	});

	it('a whole group into a folder keeps its shape and stays a group inside', () => {
		const g: Board = {
			modules: [bm('a'), bm('b'), bm('c')],
			layouts: lgOnly([p('a', 0, 0), p('b', 10, 0), p('c', 10, 2)]),
			groups: [{ id: 'g1', memberIds: ['b', 'c'] }]
		};
		const b = intoFolder(g, ['b', 'c'], 'a', 'f');
		expect(b.modules.map((m) => m.id)).toEqual(['f']);
		expect(b.groups).toEqual([]);
		const inside = boardAt(b, ['f']);
		expect(inside.layouts.lg).toEqual([p('a', 0, 0), p('b', 2, 0), p('c', 2, 2)]); // stacked, as before
		expect(inside.groups).toEqual([{ id: 'g1', memberIds: ['b', 'c'] }]);
		expect((b.modules[0]!.config as { arrange?: string }).arrange).toBeUndefined(); // a group stays together: Free
	});

	it('a group wider than a folder cannot go into one', () => {
		const g: Board = {
			modules: [bm('a'), bm('b'), bm('c')],
			layouts: lgOnly([p('a', 0, 4), p('b', 0, 0, 20, 2), p('c', 20, 0, 14, 2)]), // 34 wide, the folder 32
			groups: [{ id: 'g1', memberIds: ['b', 'c'] }]
		};
		expect(canNest(g, 0, ['b', 'c'], 'a')).toBe(false);
		expect(canNest(g, 0, 'b', 'a')).toBe(true);
	});

	it('a module wider than a folder is trimmed to fit', () => {
		const wideBoard: Board = { modules: [bm('w'), bm('x')], layouts: lgOnly([p('w', 0, 0, 48, 2), p('x', 0, 2)]), groups: [] };
		const b = intoFolder(wideBoard, 'w', 'x', 'f');
		expect(boardAt(b, ['f']).layouts.lg).toEqual([p('x', 0, 0), p('w', 0, 2, 32, 2)]);
	});

	it('edits inside nested folders are written back through every level', () => {
		const inner: Board = { modules: [bm('x')], layouts: lgOnly([p('x', 0, 0)]), groups: [] };
		const mid: Board = { modules: [folder('f2', inner)], layouts: lgOnly([p('f2', 0, 0)]), groups: [] };
		const top: Board = { modules: [folder('f1', mid)], layouts: lgOnly([p('f1', 0, 0)]), groups: [] };
		const moved = writeAt(top, ['f1', 'f2'], place(boardAt(top, ['f1', 'f2']), 'lg', [p('x', 6, 4)]));
		expect(boardAt(moved, ['f1', 'f2']).layouts.lg).toEqual([p('x', 6, 4)]);
		expect(moved.layouts).toEqual(top.layouts); // levels above keep their own layout
	});

	it('a module dragged out of a nested folder lands on the dashboard', () => {
		const inner: Board = { modules: [bm('x'), bm('y')], layouts: lgOnly([p('x', 0, 0), p('y', 2, 0)]), groups: [{ id: 'g', memberIds: ['x', 'y'] }] };
		const mid: Board = { modules: [folder('f2', inner)], layouts: lgOnly([p('f2', 0, 0)]), groups: [] };
		const top: Board = { modules: [folder('f1', mid)], layouts: lgOnly([p('f1', 0, 0)]), groups: [] };
		const out = moveOut(top, ['f1', 'f2'], 'lg', 'x', p('x', 10, 4));
		expect(out.modules.map((m) => m.id)).toEqual(['f1', 'x']);
		expect(out.layouts.lg.at(-1)).toEqual(p('x', 10, 4));
		expect(boardAt(out, ['f1', 'f2']).modules.map((m) => m.id)).toEqual(['y']);
		expect(boardAt(out, ['f1', 'f2']).groups).toEqual([]); // a group of one is gone
	});
});

describe('tablet and phone layouts', () => {
	const wide: Board = { modules: [bm('a'), bm('b')], layouts: lgOnly([p('a', 0, 0), p('b', 40, 0)]), groups: [] };

	it('are generated from desktop until edited', () => {
		expect(placementsAt(wide, 'md')).toEqual([p('a', 0, 0), p('b', 2, 0)]);
		expect(wide.layouts.md).toEqual([]);
	});

	it('an edit on tablet stores the tablet layout and leaves desktop alone', () => {
		const b = place(wide, 'md', [p('b', 10, 6)]);
		expect(b.layouts.md).toEqual([p('a', 0, 0), p('b', 10, 6)]);
		expect(b.layouts.lg).toEqual(wide.layouts.lg);
		expect(placementsAt(b, 'sm')).toEqual([p('a', 0, 0), p('b', 2, 0)]); // phone still generated
	});

	it('a module that leaves or arrives is taken out of, or added to, every stored layout', () => {
		const edited = place(wide, 'md', [p('b', 10, 6)]);
		const inFolder = intoFolder(edited, 'b', 'a', 'f');
		expect(inFolder.layouts.md.map((o) => o.moduleId)).toEqual(['f']);
		const back = moveOut(inFolder, ['f'], 'md', 'b', p('b', 4, 4));
		expect(back.layouts.md.at(-1)).toEqual(p('b', 4, 4));
		expect(back.layouts.lg.map((o) => o.moduleId)).toEqual(['f', 'b']); // desktop: below everything
		expect(back.layouts.sm).toEqual([]); // phone still generated
	});
});

describe('group title', () => {
	const b: Board = { modules: [], layouts: lgOnly([]), groups: [{ id: 'g', memberIds: ['a', 'b'] }] };
	it('is set, trimmed, and removed when empty', () => {
		const named = renameGroup(b, 'g', '  Links ');
		expect(named.groups[0]).toEqual({ id: 'g', memberIds: ['a', 'b'], title: 'Links' });
		expect(renameGroup(named, 'g', '   ').groups[0]).toEqual({ id: 'g', memberIds: ['a', 'b'] });
	});
});

describe('folder nesting: a folder can hold a folder, no deeper', () => {
	const inner: Board = { modules: [bm('x')], layouts: lgOnly([p('x', 0, 0)]), groups: [] };
	const top: Board = { modules: [bm('a'), bm('b'), folder('f', inner), folder('g', inner)], layouts: lgOnly([]), groups: [] };

	it('on the dashboard: anything goes, one folder into another too', () => {
		expect(canNest(top, 0, 'a', 'b')).toBe(true); // new folder
		expect(canNest(top, 0, 'a', 'f')).toBe(true);
		expect(canNest(top, 0, 'g', 'f')).toBe(true); // g lands inside f: 2 levels
	});

	it('inside a folder: plain modules and new folders yes, folders into folders no', () => {
		expect(canNest(top, 1, 'a', 'b')).toBe(true); // a new folder inside a folder
		expect(canNest(top, 1, 'a', 'f')).toBe(true);
		expect(canNest(top, 1, 'g', 'f')).toBe(false); // would be 3 levels
		expect(canNest(top, 1, 'g', 'a')).toBe(false); // new folder holding a folder: 3 levels
	});

	it('inside a folder inside a folder: no folders at all', () => {
		expect(canNest(top, 2, 'a', 'b')).toBe(false);
	});
});

describe('module maker helpers', () => {
	const inner: Board = { modules: [bm('x')], layouts: lgOnly([p('x', 0, 0)]), groups: [] };
	const top: Board = { modules: [bm('a'), folder('f', inner)], layouts: lgOnly([p('a', 0, 0), p('f', 2, 0)]), groups: [] };

	it('finds and updates a module inside a folder', () => {
		expect(findModule(top, 'x')?.id).toBe('x');
		const b = updateModule(top, 'x', (m) => ({ ...m, config: { url: 'https://changed.example' } }));
		expect(findModule(b, 'x')?.config).toEqual({ url: 'https://changed.example' });
		expect(findModule(b, 'a')).toEqual(bm('a'));
	});

	it('adds a new module where it was painted', () => {
		const b = addModule(top, 'lg', bm('n'), p('ignored', 10, 4, 4, 4));
		expect(b.layouts.lg.at(-1)).toEqual(p('n', 10, 4, 4, 4));
		expect(findModule(b, 'n')).toBeTruthy();
	});
});

describe('removing a module', () => {
	it('takes it off every stored layout and out of its group', () => {
		const b: Board = {
			modules: [bm('a'), bm('b'), bm('c')],
			layouts: { lg: [p('a', 0, 0), p('b', 2, 0), p('c', 4, 0)], md: [p('a', 0, 0), p('b', 2, 0), p('c', 4, 0)], sm: [] },
			groups: [{ id: 'g', memberIds: ['a', 'b'] }]
		};
		const out = removeModule(b, 'b');
		expect(out.modules.map((m) => m.id)).toEqual(['a', 'c']);
		expect(out.layouts.lg.map((x) => x.moduleId)).toEqual(['a', 'c']);
		expect(out.layouts.md.map((x) => x.moduleId)).toEqual(['a', 'c']);
		expect(out.layouts.sm).toEqual([]);
		expect(out.groups).toEqual([]); // a group of one is gone
	});
});

describe('the browser extension: places and adding', () => {
	const inner: Board = { modules: [bm('x')], layouts: lgOnly([p('x', 0, 0, 4, 4)]), groups: [] };
	const nested: Board = { modules: [folder('g', { modules: [], layouts: lgOnly([]), groups: [] })], layouts: lgOnly([p('g', 0, 0)]), groups: [] };
	const b: Board = { modules: [bm('a'), folder('f', inner), folder('n', nested)], layouts: lgOnly([p('a', 0, 0), p('f', 2, 0), p('n', 4, 0)]), groups: [] };

	it('lists the dashboard, then every folder, folders inside folders after theirs', () => {
		expect(places(b).map((o) => [o.path.join('/'), o.depth])).toEqual([['', 0], ['f', 1], ['n', 1], ['n/g', 2]]);
	});

	it('adds a module in the first free spot, on the dashboard or inside a folder', () => {
		const top = addAt(b, [], bm('new'));
		expect(top.layouts.lg.find((o) => o.moduleId === 'new')).toEqual(p('new', 6, 0, 4, 4));
		const inF = addAt(b, ['f'], bm('new'));
		expect(boardAt(inF, ['f']).layouts.lg.find((o) => o.moduleId === 'new')).toEqual(p('new', 4, 0, 4, 4));
		expect(inF.layouts.lg).toEqual(b.layouts.lg); // the dashboard itself untouched
		const deep = addAt(b, ['n', 'g'], bm('new'));
		expect(boardAt(deep, ['n', 'g']).modules.map((m) => m.id)).toEqual(['new']);
	});
});

describe('duplicate', () => {
	it('puts a copy right beside the module, or straight down when that is taken; not in its group', () => {
		const b: Board = { modules: [bm('a'), bm('b')], layouts: lgOnly([p('a', 0, 0), p('b', 2, 0)]), groups: [{ id: 'g', memberIds: ['a', 'b'] }] };
		const out = duplicate(b, 'lg', 'a', 48);
		const copy = out.modules[2]!;
		expect(copy.id).not.toBe('a');
		expect(copy.config).toEqual(bm('a').config);
		expect(placementsAt(out, 'lg').find((o) => o.moduleId === copy.id)).toEqual(p(copy.id, 2, 2)); // beside is 'b': straight down from there
		expect(out.groups).toEqual(b.groups);
		const free = duplicate({ ...b, layouts: lgOnly([p('a', 0, 0)]) , modules: [bm('a')], groups: [] }, 'lg', 'a', 48);
		expect(placementsAt(free, 'lg')[1]).toMatchObject({ x: 2, y: 0 }); // right beside
	});

	it('copies a folder with everything in it, under new ids', () => {
		const inner: Board = { modules: [bm('i'), bm('j')], layouts: lgOnly([p('i', 0, 0), p('j', 2, 0)]), groups: [{ id: 'ig', memberIds: ['i', 'j'] }] };
		const b: Board = { modules: [folder('f', inner)], layouts: lgOnly([p('f', 0, 0)]), groups: [] };
		const copy = duplicate(b, 'lg', 'f', 48).modules[1]!;
		const c = copy.config as { modules: { id: string }[]; layouts: { lg: Placement[] }; groups: { id: string; memberIds: string[] }[] };
		const ids = c.modules.map((m) => m.id);
		expect(ids).not.toContain('i');
		expect(c.layouts.lg.map((o) => o.moduleId)).toEqual(ids);
		expect(c.groups[0]!.memberIds).toEqual(ids);
		expect(c.groups[0]!.id).not.toBe('ig');
	});

	it('Move to / Duplicate to another dashboard: one module, or a whole group in its shape, at the first free spot, with new ids', () => {
		const base: Board = { modules: [bm('a'), bm('b'), bm('c')], layouts: lgOnly([p('a', 0, 0), p('b', 2, 0), p('c', 10, 0)]), groups: [] };
		const to: Board = { modules: [bm('x')], layouts: { lg: [p('x', 0, 0, 4, 4)], md: [p('x', 0, 0, 4, 4)], sm: [] }, groups: [] };
		const one = bring(to, base, ['c']);
		expect(one.modules.map((m) => m.id)).toHaveLength(2);
		const c = one.modules[1]!.id;
		expect(c).not.toBe('c');
		expect(one.layouts.lg[1]).toEqual(p(c, 4, 0)); // first free spot, left to right
		expect(one.layouts.md[1]).toEqual(p(c, 0, 4)); // a stored tablet layout: below everything
		expect(one.layouts.sm).toEqual([]); // still generated

		const grouped: Board = { ...base, groups: [{ id: 'g1', title: 'Pair', memberIds: ['a', 'b'] }], layouts: lgOnly([p('a', 10, 6), p('b', 12, 6, 2, 4), p('c', 20, 0)]) };
		const two = bring(to, grouped, ['a', 'b']);
		const [a, b] = [two.modules[1]!.id, two.modules[2]!.id];
		expect(two.layouts.lg.slice(1)).toEqual([p(a, 4, 0), p(b, 6, 0, 2, 4)]); // the same shape
		expect(two.groups).toEqual([{ id: expect.any(String), title: 'Pair', memberIds: [a, b] }]);
		expect(bring(to, grouped, ['a']).groups).toEqual([]); // one member alone arrives alone

		const withFolder: Board = { modules: [folder('f', { ...base, groups: [] })], layouts: lgOnly([p('f', 0, 0)]), groups: [] };
		const copied = bring({ modules: [], layouts: lgOnly([]), groups: [] }, withFolder, ['f']);
		const inner = boardAt(copied, [copied.modules[0]!.id]);
		expect(inner.modules.map((m) => m.id)).not.toContain('a'); // its contents with new ids too
		expect(inner.layouts.lg.map((o) => o.moduleId)).toEqual(inner.modules.map((m) => m.id));
		expect(bring(to, base, ['nope'])).toBe(to);
	});
});

describe('hidden folders (2026-10-21)', () => {
	const f = { id: 'f', type: 'folder' as const, look: DEFAULT_MODULE_LOOK, config: { title: 'Tools', modules: [], layouts: { lg: [], md: [], sm: [] } } };
	const n = { id: 'n', type: 'module' as const, look: DEFAULT_MODULE_LOOK, config: preset('note', {}) };
	const b = { modules: [f, n], layouts: { lg: [{ moduleId: 'f', x: 0, y: 0, w: 4, h: 4 }, { moduleId: 'n', x: 4, y: 0, w: 4, h: 4 }], md: [], sm: [{ moduleId: 'f', x: 0, y: 0, w: 4, h: 4 }] }, groups: [{ id: 'g', memberIds: ['f', 'n'] }] } as unknown as Board;
	it('hiding takes its tile off every layout and out of its group, the folder itself kept', () => {
		const h = hideModule(b, 'f');
		expect(h.modules.find((m) => m.id === 'f')?.look.hidden).toBe(true);
		expect(h.layouts.lg.map((p) => p.moduleId)).toEqual(['n']);
		expect(h.layouts.sm).toEqual([]);
		expect(h.groups).toEqual([]);
	});
	it('showing gives it a tile again at the first free spot', () => {
		const s = showModule(hideModule(b, 'f'), 'f');
		expect(s.modules.find((m) => m.id === 'f')?.look.hidden).toBe(false);
		expect(s.layouts.lg.find((p) => p.moduleId === 'f')).toMatchObject({ x: 0, y: 0, w: 4, h: 4 });
	});
});

describe('board tiles', () => {
	it('turns Notes dropped on it into pieces for its Landing board', () => {
		const note = (id: string, text: string) => ({ id, type: 'module' as const, look: DEFAULT_MODULE_LOOK, config: preset('note', { text }) });
		const bord = { id: 'bord', type: 'module' as const, look: DEFAULT_MODULE_LOOK, config: preset('board', {}) };
		const b: Board = { modules: [note('n1', 'Call mother'), note('n2', 'Milk'), bm('x'), bord], layouts: lgOnly([p('n1', 0, 0), p('n2', 2, 0), p('x', 4, 0), p('bord', 6, 0)]), groups: [] };
		expect([isBoard(b, 'bord'), isBoard(b, 'n1')]).toEqual([true, false]);
		expect([allNotes(b, ['n1', 'n2']), allNotes(b, ['n1', 'x'])]).toEqual([true, false]);
		expect(notePieces(b, ['n1', 'n2']).map((q) => [q.kind, q.text])).toEqual([['postit', 'Call mother'], ['postit', 'Milk']]);
	});

	it('finds every Note, in folders too (a Paper For all)', () => {
		const note = (id: string) => ({ id, type: 'module' as const, look: DEFAULT_MODULE_LOOK, config: preset('note', {}) });
		const inner: Board = { modules: [note('deep'), bm('y')], layouts: lgOnly([p('deep', 0, 0), p('y', 2, 0)]), groups: [] };
		const b: Board = { modules: [note('top'), bm('x'), folder('f', inner)], layouts: lgOnly([p('top', 0, 0), p('x', 2, 0), p('f', 4, 0)]), groups: [] };
		expect(noteIds(b)).toEqual(['top', 'deep']);
	});

	it('finds the boardSets, in a folder too: the first (for the extension) and what each one kept', () => {
		const bord = (id: string, boards = '') => ({ id, type: 'module' as const, look: DEFAULT_MODULE_LOOK, config: preset('board', { boards }) });
		const inner: Board = { modules: [bord('deep', 'kept')], layouts: lgOnly([p('deep', 0, 0)]), groups: [] };
		const b: Board = { modules: [bm('x'), folder('f', inner)], layouts: lgOnly([p('x', 0, 0), p('f', 2, 0)]), groups: [] };
		expect(firstBoard(b)).toBe('deep');
		expect(firstBoard({ ...b, modules: [bm('x')] })).toBeUndefined();
		expect(boardValues(b).map((v) => v.boards)).toEqual(['kept']);
	});
});

describe('ultrawide layout', () => {
	const pp = (moduleId: string, x: number, y: number, w = 4, h = 4): Placement => ({ moduleId, x, y, w, h });
	const b: Board = { modules: [], layouts: { lg: [pp('a', 0, 0), pp('b', 44, 0)], md: [], sm: [] }, groups: [] };
	it('follows the desktop layout as it is until moved there; a move stores it, the desktop stays', () => {
		expect(placementsAt(b, 'xl')).toEqual(b.layouts.lg);
		const moved = place(b, 'xl', [pp('b', 58, 0)]);
		expect(moved.layouts.xl).toEqual([pp('a', 0, 0), pp('b', 58, 0)]);
		expect(moved.layouts.lg).toEqual(b.layouts.lg);
		expect(placementsAt(moved, 'xl')).toEqual(moved.layouts.xl);
	});
});

it("switching: the Dashboards tile's own values, else its defaults", () => {
	expect(switching(undefined)).toEqual({ animation: 'grow', speed: 5 });
	expect(switching(preset('dashboards', { animation: 'fade', speed: 8 }))).toEqual({ animation: 'fade', speed: 8 });
});

describe('phone', () => {
	const hidden = { ...bm('c'), look: { ...DEFAULT_MODULE_LOOK, hidePhone: true } };
	const b: Board = { modules: [bm('a'), bm('b'), hidden, bm('d')], layouts: lgOnly([p('a', 0, 0), p('b', 2, 0), p('c', 10, 0), p('d', 0, 4)]), groups: [{ id: 'g', memberIds: ['a', 'b'] }] };

	it('lists a group as one, in desktop order, hidden ones off', () => {
		expect(phoneUnits(b)).toEqual([{ ids: ['a', 'b'], group: 'g', shown: true }, { ids: ['c'], shown: false }, { ids: ['d'], shown: true }]);
		expect(phonePlacements(b).map((o) => o.moduleId)).toEqual(['a', 'b', 'd']);
		expect(phonePlacements(b).find((o) => o.moduleId === 'd')).toMatchObject({ x: 4.5, w: 3 }); // small: a quarter of the row, centred alone on its row
	});

	it('keeps the order and switches set in Settings, new modules after', () => {
		const [g, c, d] = phoneUnits(b);
		const next = setPhone(b, [d!, { ...c!, shown: true }, { ...g!, shown: false }]);
		expect(next.groups[0]!.look?.hidePhone).toBe(true);
		const withNew = { ...next, modules: [...next.modules, bm('e')], layouts: { ...next.layouts, lg: [...next.layouts.lg, p('e', 20, 0)] } };
		expect(phoneUnits(withNew).map((u) => [u.ids.join(), u.shown])).toEqual([['d', true], ['c', true], ['a,b', false], ['e', true]]);
		expect(phonePlacements(withNew).map((o) => o.moduleId)).toEqual(['d', 'c', 'e']);
		const on = setPhone(next, phoneUnits(next).map((u) => ({ ...u, shown: true })));
		expect(on.groups[0]!.look?.hidePhone).toBeUndefined();
		expect(on.modules.every((m) => !m.look.hidePhone)).toBe(true);
	});

	it('keeps bookmarks together where the first one is, and folders', () => {
		const mark = (id: string) => ({ ...bm(id), config: { simple: { template: 'bookmark', values: {} } } });
		const dir = (id: string) => ({ ...bm(id), type: 'folder', config: { title: id, modules: [], layouts: lgOnly([]), groups: [] } });
		const d: Board = { modules: [mark('m1'), dir('f1'), bm('x'), mark('m2'), dir('f2')], layouts: lgOnly([p('m1', 0, 0), p('f1', 2, 0), p('x', 4, 0), p('m2', 0, 4), p('f2', 2, 4)]), groups: [] };
		expect(phoneUnits(d).map((u) => [u.ids[0], u.bunch])).toEqual([['m1', 'bookmarks'], ['m2', 'bookmarks'], ['f1', 'folders'], ['f2', 'folders'], ['x', undefined]]);
	});
});
