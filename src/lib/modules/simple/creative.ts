// The presets in New module's Creative category.
import { paperLook } from '#lib/modules/simple/basics.js';
import type { Template } from '#lib/modules/simple/types.js';

// färg (was Palettes; Swedish names for the four tools, owner 2026-10-20, each tile its own wordmark, Wordmark.svelte)
// (owner's calls, 2026-10-06): a quick colour palette tool for designers, opened in a window from its
// tile (src/lib/modules/palettes.ts, PalettesTool.svelte). Its colours, locks, filters and saved palettes are the
// module's own values; nothing to set in Edit.
export const palettes: Template = {
	id: 'palettes',
	name: 'palette',
	size: { w: 4, h: 4 },
	fields: [],
	defaults: {},
	generate: () => ({ html: `<div class="palettes">Palettes</div>`, css: `.palettes { height: 100%; display: grid; place-items: center; font-weight: 700; }`, js: '' })
};

// form (was Vector Sketch, then Dots, then Dotshape; renamed by the owner 2026-10-11, 2026-10-12 and 2026-10-20) (owner's calls, 2026-10-06): drawing patterns along a grid (lines, arcs and curves from dot to
// dot; squares and triangles filling cells), in a window from its tile, which shows the drawing
// (src/lib/modules/sketch.ts, SketchTool.svelte). Its drawings are the module's own values.
export const sketch: Template = {
	id: 'sketch',
	name: 'draw',
	size: { w: 4, h: 4 },
	fields: [],
	defaults: {},
	generate: () => ({ html: `<div class="sketch">Dotshape</div>`, css: `.sketch { height: 100%; display: grid; place-items: center; font-weight: 700; }`, js: '' })
};

// board (was bord 2026-10-20, board again later) (owner's calls, 2026-10-06): a large board in a window where anything pasted or dropped is pinned (links,
// notes with bullets, post-its, pictures); src/lib/modules/pinboard.ts, BoardTool.svelte. Its pieces are the
// module's own values (pictures shrunk to 1000 px, as the Picture module keeps its photo).
export const board: Template = {
	id: 'board',
	name: 'board',
	size: { w: 4, h: 4 },
	fields: [],
	defaults: {},
	generate: () => ({ html: `<div class="board">Board</div>`, css: `.board { height: 100%; display: grid; place-items: center; font-weight: 700; }`, js: '' })
};

// stil (was Design tools, then QuickKit; renamed by the owner 2026-10-11 and 2026-10-20) (owner's calls, 2026-10-07; designtools.ts, DesignToolsWindow.svelte and its three tabs): ratio
// and scale, font pairing (Google fonts through gro) and CSS (shadow, easing, animation) in one window.
export const designtools: Template = {
	id: 'designtools',
	name: 'style',
	size: { w: 4, h: 4 },
	fields: [],
	defaults: {},
	generate: () => ({ html: `<div class="dt">QuickKit</div>`, css: `.dt { height: 100%; display: grid; place-items: center; font-weight: 700; }`, js: '' })
};

export const paintKind: Template = {
	id: 'paint',
	name: 'Paint',
	size: { w: 8, h: 8 },
	// Paint (owner, 2026-11-16): the tile is a canvas to sketch on fast (Paint.svelte, draw's Free strokes); a strip
	// at its top moves it and holds the tools. The look of any tile, its colour in Tile, or a Note's Paper.
	fields: [
		{ key: 'paper', label: 'Paper', kind: 'select', options: [['palette', 'Palette'], ['board', 'Blackboard'], ['paper', 'Paper']], look: paperLook },
		{ key: 'penSize', label: 'Pencil size', kind: 'range', min: 1, max: 16, step: 1, unit: 'px' }
	],
	defaults: { paper: 'palette', penSize: 4 },
	generate: () => ({ html: `<div class="paint">Paint</div>`, css: `.paint { height: 100%; display: grid; place-items: center; font-weight: 700; }`, js: '' })
};

export const inspireKind: Template = {
	id: 'inspire',
	name: 'Inspiration',
	size: { w: 6, h: 6 },
	// Inspiration (owner, 2026-10-29): Inspire.svelte, inspire.ts; Are.na channels or Wikimedia's Picture of the Day.
	fields: [
		{ key: 'source', label: 'Pictures', kind: 'select', options: [['design', 'Graphic design (Are.na)'], ['old', 'Old graphic design (Are.na)'], ['photo', 'Photo of the day (Wikimedia)'], ['own', 'An Are.na channel of your own']] },
		{ key: 'channel', label: 'Your Are.na channel', kind: 'text', hint: 'Its address, as are.na/someone/a-channel. Public channels only.', active: (v) => v.source === 'own' },
		{ key: 'colours', label: 'Colours, at most', kind: 'range', min: 2, max: 5, step: 1, hint: 'Fewer when the picture has fewer that differ.' }
	],
	defaults: { source: 'design', channel: '', colours: 5 },
	generate: () => ({ html: `<div class="inspire">Inspiration</div>`, css: `.inspire { height: 100%; display: grid; place-items: center; font-weight: 700; }`, js: '' })
};

export const storyKind: Template = {
	id: 'story',
	name: 'story',
	size: { w: 4, h: 4 },
	// story (owner, 2026-10-30): a storyboard in a window from its tile (StoryTile.svelte, StoryTool.svelte, story.ts).
	fields: [],
	defaults: {},
	generate: () => ({ html: `<div class="story">story</div>`, css: `.story { height: 100%; display: grid; place-items: center; font-weight: 700; }`, js: '' })
};

export const motionKind: Template = {
	id: 'motion',
	name: 'motion',
	size: { w: 4, h: 4 },
	// motion (owner, 2026-10-30): animation in a window from its tile (Motion.svelte, MotionTool.svelte, motion.ts).
	fields: [],
	defaults: {},
	generate: () => ({ html: `<div class="motion">motion</div>`, css: `.motion { height: 100%; display: grid; place-items: center; font-weight: 700; }`, js: '' })
};
