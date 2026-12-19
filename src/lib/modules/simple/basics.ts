// The presets in New module's Basics category.
import type { ModuleLook } from '#lib/schema.js';
import { FONTS } from '#lib/theme.js';
import type { KindId } from '#lib/modules/simple/kinds.js';
import type { Field, Template, Values } from '#lib/modules/simple/types.js';
import { escape, isPicture, monoIcon, ownPicture, safeUrl } from '#lib/modules/simple/urls.js';
import { LIVE_WORDS } from '#lib/livetext.js';
import { MARKS, SOURCES } from '#lib/modules/led.js';
import { APPEARANCES, BOARDS, PAGED, toPages } from '#lib/modules/textlooks.js';

const isLed = (v: Values) => v.appearance === 'led';
/** Plain, Neon sign and Typewriter: words drawn as letters, so sized and placed like them (not a board of dots or flaps). */
const drawnAsText = (v: Values) => !['led', 'flap'].includes(String(v.appearance ?? 'plain'));
/** Every word a Text fills in by itself: gro's own and the ones from services (livewords.svelte.ts). */
export const TEXT_WORDS = [...LIVE_WORDS, ...Object.keys(SOURCES)];

// Text sizes scale with the module: --h is its height and --w its width in pixels (set on the module).
export const header: Template = {
	id: 'header',
	// Shown as "Text" (owner's call, 2026-09-29: it was Header, but a Panel is what makes a header now). Its
	// id stays 'header', so stored modules need no change.
	name: 'Text',
	// Its text is the module's Name (owner's call), shown or not with the Show switch; words in braces fill
	// themselves in (src/lib/livetext.ts).
	// Style (stored as `appearance`; was Appearance, owner 2026-11-30) and Scrolling (owner, 2026-11-30; textlooks.ts): the LED Sign is one of its appearances now, its own
	// settings under LED sign. Picking an appearance sets the tile (the sign's board, the paper…; BOARDS).
	fields: [
		{ key: 'appearance', group: 'Style', label: 'Style', kind: 'select', options: APPEARANCES, look: (v) => ({ background: BOARDS[v] ?? 'surface' }) },
		// A flap board can't slide: it turns pages instead.
		{ key: 'scroll', group: 'Style', label: 'Scrolling', kind: 'checkbox', active: (v) => v.appearance !== 'flap' },
		{ key: 'speed', group: 'Style', label: 'Speed', kind: 'range', min: 1, max: 10, step: 1, active: (v) => !!v.scroll && v.appearance !== 'flap' },
		// Typed out (owner, 2026-11-30): a Typewriter's letters struck one by one.
		{ key: 'typing', group: 'Style', label: 'Typed out', kind: 'checkbox', active: (v) => v.appearance === 'typewriter' && !v.scroll },
		// Pages (owner, 2026-11-30): an empty line starts the next, shown after this long.
		{ key: 'pageTime', group: 'Style', label: 'Next page after', hint: 'An empty line (Enter twice) starts a new page', kind: 'range', min: 2, max: 30, step: 1, unit: ' s', active: (v) => PAGED.includes(String(v.appearance)) && (v.appearance === 'flap' || !v.scroll) && toPages(String(v.text)).length > 1 },
		{ key: 'place', group: 'Style', label: 'Weather place', kind: 'text', active: (v) => (v.appearance === 'led' && !!v.random) || String(v.text).includes('{weather}') },
		{ key: 'sizeMode', group: 'Size and place', label: 'Text size', kind: 'select', options: [['auto', 'Auto'], ['fixed', 'Fixed']], active: drawnAsText },
		{ key: 'textSize', group: 'Size and place', label: 'Size', kind: 'range', min: 10, max: 120, step: 1, unit: 'px', active: (v) => drawnAsText(v) && v.sizeMode === 'fixed' },
		{ key: 'align', group: 'Size and place', label: 'Align', kind: 'select', options: [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']], active: (v) => v.appearance !== 'led' && !(drawnAsText(v) && v.scroll) },
		{ key: 'valign', group: 'Size and place', label: 'Vertical', kind: 'select', options: [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']], active: drawnAsText },
		{ key: 'wrap', group: 'Size and place', label: 'Wrap onto more lines', kind: 'checkbox', active: (v) => drawnAsText(v) && !v.scroll },
		{ key: 'weight', group: 'Letters', label: 'Weight', kind: 'select', options: [['regular', 'Regular'], ['bold', 'Bold'], ['black', 'Black']], active: (v) => (v.appearance ?? 'plain') === 'plain' },
		{ key: 'case', group: 'Letters', label: 'Case', kind: 'select', options: [['as', 'As typed'], ['upper', 'CAPITALS'], ['lower', 'lower']] },
		{ key: 'spacing', group: 'Letters', label: 'Letter spacing', kind: 'range', min: -10, max: 40, step: 1, unit: '%', active: (v) => v.appearance === 'neon' || (v.appearance ?? 'plain') === 'plain' },
		{ key: 'font', group: 'Letters', label: 'Font', kind: 'select', options: [['', 'As dashboard'], ...Object.keys(FONTS).map((f): [string, string] => [f, f])], active: (v) => ['plain', 'flap'].includes(String(v.appearance ?? 'plain')) },
		{ key: 'textColour', group: 'Colour', label: 'Text colour', kind: 'colour' },
		// The LED sign's own (once LED Sign's; owner's calls, 2026-10-07 to 11-24).
		{ key: 'random', group: 'LED sign', label: 'Random mix', hint: 'A random joke, quote, fact… between your lines', kind: 'checkbox', active: isLed },
		{ key: 'clear', group: 'LED sign', label: 'Transparent', kind: 'select', options: [['nothing', 'Nothing'], ['dots', 'Dark dots'], ['board', 'Board'], ['both', 'Both']], active: isLed, look: (v) => ({ background: v === 'board' || v === 'both' ? 'none' : BOARDS.led }) },
		{ key: 'ends', group: 'LED sign', label: 'Ends', hint: 'Round: the sign’s left and right ends are half circles', kind: 'select', options: [['square', 'Square'], ['round', 'Round']], active: isLed, look: (v) => ({ radius: v === 'round' ? 'circle' : undefined }) },
		{ key: 'mark', group: 'LED sign', label: 'Between lines', kind: 'select', options: Object.entries(MARKS).map(([k, m]): [string, string] => [k, m.name]), active: isLed },
		{ key: 'ownMark', group: 'LED sign', label: 'Your own mark', kind: 'dots', active: (v) => isLed(v) && v.mark === 'own' },
		// The mark in a colour of its own (owner, 2026-11-24); Auto: the sign's colour.
		{ key: 'markColour', group: 'LED sign', label: 'Mark colour', kind: 'colour', active: isLed }
	],
	defaults: { text: 'Heading', showName: true, appearance: 'plain', scroll: false, speed: 5, pageTime: 5, typing: false, place: 'Stockholm', sizeMode: 'auto', textSize: 32, align: 'left', valign: 'middle', wrap: false, weight: 'black', case: 'as', spacing: -3, textColour: '', font: '', random: false, clear: 'nothing', ends: 'square', mark: 'grologo', ownMark: '', markColour: '' },
	generate: (v) => ({
		html: `<h1 class="header">${escape(String(v.text))}</h1>`,
		css: `.header {
  margin: 0;
  height: 100%;
  display: flex;
  align-items: center;
  padding: 0 0.5em;
  font-size: max(12px, calc(var(--h) * 0.45));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}`,
		js: ''
	})
};

/** What a closed folder's tile shows (owner's calls, 2026-10-02), set in Edit and kept in its `cover`. */
export const FOLDER_FIELDS: Field[] = [
	{ key: 'windowName', label: 'Name in its window', kind: 'checkbox' }, // the folder window's title (owner, 2026-10-22)
	// A window as big as what is in it (at least 6 × 4 cells) instead of 80 % of the screen (owner, 2026-11-23).
	{ key: 'fit', label: 'Window fits what is in it', kind: 'checkbox' },
	// Free: tiles stay where they are put. Flow: they fill rows by themselves, a Text starting a new one. Kept in
	// the folder's `arrange`, not its cover (once in the folder window's top row; owner, 2026-10-22).
	{ key: 'arrange', label: 'Arrange', kind: 'select', options: [['free', 'Free'], ['flow', 'Flow']] },
	{ key: 'namePlace', label: 'Name place', kind: 'select', options: [['above', 'Above'], ['below', 'Below']], active: (v) => v.showName !== false },
	{ key: 'nameAlign', label: 'Align', kind: 'select', options: [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']], active: (v) => v.showName !== false },
	{ key: 'nameSize', label: 'Name size', kind: 'range', min: 8, max: 24, step: 1, unit: 'px', active: (v) => v.showName !== false },
	{ key: 'nameColour', label: 'Name colour', kind: 'colour', active: (v) => v.showName !== false },
	{ key: 'show', label: 'Tile shows', kind: 'select', options: [['icons', 'Icons'], ['count', 'Icons + count'], ['own', 'Icon']] },
	{ key: 'iconShape', label: 'Icon shape', kind: 'select', options: [['square', 'Square'], ['round', 'Round']], active: (v) => v.show === 'icons' || v.show === 'count' },
	{ key: 'iconSource', label: 'Icon', kind: 'select', options: [['icon', 'Icon'], ['file', 'File'], ['picture', 'URL']], active: (v) => v.show === 'own' },
	{ key: 'iconName', label: 'Icon', kind: 'iconset', active: (v) => v.show === 'own' && v.iconSource === 'icon' },
	{ key: 'iconPicture', label: 'Picture', kind: 'picture', active: (v) => v.show === 'own' && v.iconSource !== 'icon' },
	{ key: 'iconColour', label: 'Icon colour', kind: 'colour', active: (v) => v.show === 'own' && monoIcon(v) },
	{ key: 'iconSize', label: 'Icon size', kind: 'range', min: 20, max: 100, step: 2, unit: '%', active: (v) => v.show === 'own' }
];
/** `showName`: the Show switch beside the Name (a folder draws its own name, like a bookmark). Defaults are
 * the owner's NYTTO folder (2026-10-02). */
export const FOLDER_DEFAULTS: Values = { fit: false, show: 'icons', iconShape: 'round', iconSource: 'icon', iconName: '', iconMono: false, iconPicture: '', iconColour: '', iconSize: 78, showName: true, namePlace: 'below', nameAlign: 'center', nameSize: 16, nameColour: '', windowName: true, arrange: 'flow' };

export const bookmark: Template = {
	id: 'bookmark',
	name: 'Bookmark',
	fields: [
		{ key: 'url', label: 'Web address', kind: 'url' },
		{ key: 'iconSource', group: 'Icon', label: 'Icon', kind: 'select', options: [['auto', "Site's"], ['icon', 'Icon'], ['file', 'File'], ['picture', 'URL']] },
		{ key: 'iconName', group: 'Icon', label: 'Icon', kind: 'iconset', active: (v) => v.iconSource === 'icon' },
		{ key: 'iconPicture', group: 'Icon', label: 'Picture', kind: 'picture', active: (v) => v.iconSource === 'file' || v.iconSource === 'picture' },
		{ key: 'iconColour', group: 'Icon', label: 'Icon colour', kind: 'colour', active: (v) => !ownPicture(v) || monoIcon(v) },
		{ key: 'iconSize', group: 'Icon', label: 'Icon size', kind: 'range', min: 10, max: 60, step: 2, unit: '%' },
		{ key: 'nameSize', group: 'Name and click', label: 'Name size', kind: 'range', min: 8, max: 24, step: 1, unit: 'px', active: (v) => v.showName !== false },
		{ key: 'showName', group: 'Name and click', label: 'Show the name', kind: 'checkbox' },
		{ key: 'openIn', group: 'Name and click', label: 'Open in', kind: 'select', options: [['new', 'A new tab'], ['same', 'This tab']] }
	],
	defaults: { title: '', url: 'https://example.com', icon: '', iconSource: 'auto', iconName: '', iconMono: false, iconPicture: '', iconColour: '', iconSize: 26, nameSize: 11, showName: true, openIn: 'new' },
	generate: (v) => {
		const url = safeUrl(String(v.url));
		const title = String(v.title || (url ? new URL(url).hostname : 'Bookmark'));
		const icon = String(v.icon || title[0]?.toUpperCase() || '?');
		const site = url ? new URL(url).hostname.replace(/^www\./, '') : '';
		const picture =
			ownPicture(v) && isPicture(v.iconPicture)
				? `<img class="pic" src="${escape(String(v.iconPicture))}" alt="">`
				: v.iconSource === 'letter' || !site
					? ''
					: `<img class="pic" src="/api/icon?site=${escape(site)}" alt="" onerror="this.remove()">`;
		return {
			html: `<a class="bookmark" href="${escape(url)}" title="${escape(title)}">\n  <span class="icon">${picture}${escape(icon)}</span>\n  ${v.showName === false ? '' : `<span class="label">${escape(title)}</span>`}\n</a>`,
			css: `.bookmark { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.2em; color: inherit; text-decoration: none; overflow: hidden; }
.icon { position: relative; font-size: calc(min(var(--w), var(--h)) * 0.4); }
.pic { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; background: inherit; }
.label { max-width: 100%; padding: 0 0.25em; font-size: calc(0.75rem * var(--text-scale, 1)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }`,
			js: ''
		};
	}
};

// A picture or an icon, nothing else (owner's call, 2026-10-03). The same picker as a bookmark's icon.
// Fill: a photo to the tile's edges, with a Frame if wanted (the Accent, or a colour of its own); Fit: the whole
// picture, at Size.
// Icon / Logo / Pic (owner, 2026-10-21: Picture and Logo made one; Picture.svelte). What it shows (`iconSource`): a
// File or URL (a photo, or the owner's own logo: an SVG is kept as it is, `logoSvg`, so it can take a Colour), an Icon
// from the sets, or gro's logo (`logo`: letters or icon). One-colour ones are drawn in `iconColour` (Auto: white or
// black on the tile for an icon, the text colour for a logo). On a click: a site, a window or a module.
export const picture: Template = {
	id: 'picture',
	size: { w: 6, h: 6 },
	name: 'Icon / Logo / Pic',
	// Show (owner, 2026-10-21, second round): a Picture (from a File or a URL), an Icon, or a Logo (gro's letters or
	// icon, or Your own). `face`, then `iconSource` (pic) or `logo` (logo) under it.
	fields: [
		{ key: 'face', label: 'Show', kind: 'select', options: [['pic', 'Picture'], ['icon', 'Icon'], ['logo', 'Logo']] },
		{ key: 'iconSource', group: 'Picture', label: 'From', kind: 'select', options: [['file', 'File'], ['picture', 'URL']], active: (v) => (v.face ?? 'pic') === 'pic' },
		{ key: 'iconPicture', group: 'Picture', label: 'Picture', kind: 'picture', active: (v) => (v.face ?? 'pic') === 'pic' || (v.face === 'logo' && v.logo === 'own') },
		{ key: 'fit', group: 'Picture', label: 'Fill or fit', kind: 'select', options: [['fill', 'Fill'], ['fit', 'Fit']], active: (v) => (v.face ?? 'pic') === 'pic' },
		{ key: 'frame', group: 'Picture', label: 'Frame', hint: '0 is none', kind: 'range', min: 0, max: 40, step: 1, unit: 'px', active: (v) => (v.face ?? 'pic') === 'pic' && v.fit !== 'fit' },
		{ key: 'frameColour', group: 'Picture', label: 'Frame colour', kind: 'colour', active: (v) => (v.face ?? 'pic') === 'pic' && v.fit !== 'fit' && Number(v.frame) > 0 },
		{ key: 'iconName', group: 'Icon', label: 'Icon', kind: 'iconset', active: (v) => v.face === 'icon' },
		{ key: 'logo', group: 'Logo', label: 'Logo', kind: 'select', options: [['letters', 'gro letters'], ['icon', 'gro icon'], ['own', 'Your own']], active: (v) => v.face === 'logo' },
		{ key: 'logoHelp', group: 'Logo', label: 'Your own logo', kind: 'help', intro: 'To be able to change the colour of your logo, upload it as a plain .svg file (one colour, shapes only). Colour None shows an SVG in its own colours. Any other picture (PNG, JPG) is shown as it is.', steps: [], active: (v) => v.face === 'logo' && v.logo === 'own' },
		{ key: 'iconSize', group: 'Size and look', label: 'Size', kind: 'range', min: 10, max: 100, step: 2, unit: '%', active: (v) => v.face === 'icon' || ((v.face ?? 'pic') === 'pic' && v.fit === 'fit') },
		{ key: 'place', group: 'Size and look', label: 'Place', hint: 'Where it sits when the tile is wider or taller than it', kind: 'select', options: [['center', 'Center'], ['top', 'Top'], ['bottom', 'Bottom'], ['left', 'Left'], ['right', 'Right']], active: (v) => v.face === 'logo' || v.face === 'icon' || v.fit === 'fit' },
		// A plain SVG under Picture too (owner, 2026-10-21): Auto keeps its own colours there, a colour paints it.
		{ key: 'iconColour', group: 'Size and look', label: 'Colour', kind: 'colour', active: (v) => (v.face === 'logo' && (v.logo !== 'own' || v.logoSvg === true)) || (v.face === 'icon' && monoIcon(v)) || ((v.face ?? 'pic') === 'pic' && v.logoSvg === true) },
		{ key: 'logoOpacity', group: 'Size and look', label: 'Picture solid', hint: 'The whole picture, its outline too', kind: 'range', min: 10, max: 100, step: 5, unit: '%' },
		{ key: 'outline', group: 'Size and look', label: 'Outline', hint: '0 is none', kind: 'range', min: 0, max: 12, step: 1, unit: 'px', active: (v) => v.face === 'logo' || v.face === 'icon' || v.fit === 'fit' },
		{ key: 'outlineColour', group: 'Size and look', label: 'Outline colour', kind: 'colour', active: (v) => Number(v.outline) > 0 },
		// A click (owner, 2026-10-19; one list of what it opens, 2026-10-21): nothing, a site, or Open: Settings, New
		// module, a folder on any dashboard, or a module on this one used as if clicked itself.
		{ key: 'click', group: 'Click', label: 'On a click', kind: 'select', options: [['none', 'Nothing'], ['site', 'A site'], ['open', 'Open']] },
		{ key: 'href', group: 'Click', label: 'Address', kind: 'text', active: (v) => v.click === 'site' },
		{ key: 'openIn', group: 'Click', label: 'Open in', kind: 'select', options: [['new', 'New tab'], ['same', 'This tab']], active: (v) => v.click === 'site' },
		{ key: 'win', group: 'Click', label: 'Opens', kind: 'window', active: (v) => v.click === 'open' },
		// Its own keyboard shortcut (owner, 2026-10-27: Alt+G for Guides and tips), from any dashboard (src/lib/shortcuts.ts).
		{ key: 'shortcut', group: 'Click', label: 'Keyboard shortcut', hint: 'Alt and this letter does the same as a click, on any dashboard. Leave empty for none.', kind: 'text', active: (v) => v.click !== 'none' }
	],
	defaults: { face: 'pic', iconSource: 'file', logo: 'letters', iconName: '', iconMono: false, iconPicture: '', logoSvg: false, fit: 'fill', frame: 0, frameColour: '', iconSize: 70, place: 'center', iconColour: '', logoOpacity: 100, outline: 0, outlineColour: 'primary', click: 'none', href: '', openIn: 'new', win: 'settings', shortcut: '' },
	generate: (v) => ({
		html: v.face === 'logo' && v.logo !== 'own' ? `<img class="picture" src="/gro_logo_${v.logo === 'icon' ? 'icon' : 'letters'}_01.svg" alt="logo">` : v.iconPicture ? `<img class="picture" src="${escape(String(v.iconPicture))}" alt="">` : `<div class="picture"></div>`,
		css: `.picture { width: 100%; height: 100%; object-fit: ${v.fit === 'fit' || v.face !== 'pic' ? 'contain' : 'cover'}; }`,
		js: ''
	})
};

// Dashboards (owner's calls, 2026-10-12; Dashboards.svelte, /api/dashboards): every dashboard as a pill to go to;
// + New, rename, delete. A new dashboard starts with one. An app module (uses the page's switchTo).
export const dashboards: Template = {
	id: 'dashboards',
	name: 'Dashboards',
	size: { w: 6, h: 6 },
	fields: [
		{ key: 'dashes', label: 'Dashboards', kind: 'dashlist' },
		{ key: 'style', group: 'Look', label: 'Style', kind: 'select', options: [['pills', 'Pills'], ['squares', 'Squares'], ['text', 'Text']] },
		{ key: 'size', group: 'Look', label: 'Size', kind: 'select', options: [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']] },
		{ key: 'layout', group: 'Look', label: 'Layout', kind: 'select', options: [['row', 'Row'], ['column', 'Column']] },
		{ key: 'align', group: 'Look', label: 'Align', kind: 'select', options: [['left', 'Left'], ['centre', 'Centre']] },
		{ key: 'buttons', group: 'Look', label: 'Button colour', kind: 'colour' },
		{ key: 'current', group: 'Look', label: 'The one shown', kind: 'select', options: [['filled', 'Filled'], ['bold', 'Bold']] },
		{ key: 'animation', group: 'Switching', label: 'Switching', kind: 'select', options: [['grow', 'Grow from the button'], ['slide', 'Slide'], ['fade', 'Fade'], ['pop', 'Tiles pop in'], ['none', 'None']] },
		{ key: 'speed', group: 'Switching', label: 'Switching speed', hint: '1 slow, 10 fast', kind: 'range', min: 1, max: 10, step: 1, active: (v) => v.animation !== 'none' }
	],
	defaults: { style: 'pills', size: 'm', layout: 'row', align: 'left', buttons: '', current: 'filled', animation: 'grow', speed: 5 },
	generate: () => ({ html: `<div class="dashboards">Dashboards</div>`, css: `.dashboards { height: 100%; display: grid; place-items: center; }`, js: '' })
};

/** A Note's Paper (owner, 2026-10-23): a soft green-black like slate and a warm off-white like thick paper, the same
 * whatever the theme (an exception to colours from the palette, as the LED Sign's board); set as the tile's background,
 * so the text colour on it is worked out as for any tile; fully solid, with chalk dust or a paper grain on it. */
export const PAPER: Record<string, string> = { board: '#1b211e', paper: '#f1ece2' };
/** What a Paper does to the tile. */
export const paperLook = (v: string): Partial<ModuleLook> => ({ background: PAPER[v] ?? 'surface', solid: PAPER[v] ? 100 : undefined, texture: v === 'paper' ? 'paper' : v === 'board' ? 'chalk' : undefined });

export const note: Template = {
	id: 'note',
	name: 'Note',
	size: { w: 6, h: 8 },
	header: true,
	// Its own settings (owner's calls, 2026-10-01): a Checklist, the look Text has, line spacing, spellcheck,
	// and links and bold while not being written in (src/lib/modules/notetext.ts).
	fields: [
		{ key: 'text', label: 'Text', kind: 'textarea' },
		{ key: 'showAs', label: 'Show as', kind: 'select', options: [['text', 'Text'], ['checklist', 'Checklist']] },
		{ key: 'paper', group: 'Paper', label: 'Paper', kind: 'select', options: [['palette', 'Palette'], ['board', 'Blackboard'], ['paper', 'Paper']], look: paperLook },
		// Whom the Paper is for, on Save (owner, 2026-10-23): this Note, every Note on this dashboard, or this one and
		// every new one from now on (the dashboard's `notePaper`). Taken out on Save, never kept in the Note.
		{ key: 'paperFor', group: 'Paper', label: 'Paper for', kind: 'select', options: [['this', 'For this'], ['all', 'For all'], ['future', 'For future']] },
		{ key: 'textSize', group: 'Letters', label: 'Text size', kind: 'range', min: 8, max: 34, step: 1, unit: 'px' },
		{ key: 'align', group: 'Letters', label: 'Align', kind: 'select', options: [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']] },
		{ key: 'weight', group: 'Letters', label: 'Weight', kind: 'select', options: [['regular', 'Regular'], ['bold', 'Bold'], ['black', 'Black']] },
		{ key: 'lineSpacing', group: 'Letters', label: 'Line spacing', kind: 'select', options: [['tight', 'Tight'], ['normal', 'Normal'], ['loose', 'Loose']] },
		{ key: 'font', group: 'Letters', label: 'Font', kind: 'select', options: [['', 'As dashboard'], ...Object.keys(FONTS).map((f): [string, string] => [f, f])] },
		{ key: 'textColour', group: 'Letters', label: 'Text colour', kind: 'colour' },
		{ key: 'rich', group: 'Writing', label: 'Links and bold (while not writing)', kind: 'checkbox' },
		{ key: 'spellcheck', group: 'Writing', label: 'Spellcheck', kind: 'checkbox' }
	],
	defaults: { text: 'Write something here', showAs: 'text', paper: 'palette', paperFor: 'this', textSize: 16, align: 'left', weight: 'regular', lineSpacing: 'normal', textColour: '', font: '', rich: true, spellcheck: true },
	// A text area you write in directly; the text is saved as the module's `text` value (gro.set), so the code
	// does not change while you type. A thin edge stays free to drag the module by.
	generate: (v) => ({
		html: `<textarea class="note" aria-label="Note" spellcheck="true"></textarea>`,
		css: `.note {
  display: block;
  box-sizing: border-box;
  width: calc(100% - 12px);
  height: calc(100% - 12px);
  margin: 6px;
  padding: 0.3em;
  border: 0;
  resize: none;
  color: inherit;
  background: transparent;
  font: inherit;
  text-align: ${v.align};
  font-size: calc(min(var(--w), var(--h)) * ${{ small: 0.08, medium: 0.12, large: 0.2 }[String(v.size)] ?? 0.12});
}
.note:focus { outline: 1px dashed color-mix(in srgb, currentColor 40%, transparent); }`,
		js: `const note = document.querySelector('.note');
note.value = gro.values.text ?? '';
note.addEventListener('input', () => gro.set('text', note.value));
addEventListener('gro:values', (e) => {
  if (document.activeElement !== note) note.value = e.detail.text ?? '';
});`
	})
};

// App modules (DECISIONS, "App modules"): drawn directly with the page's help (src/lib/app.ts). Their code
// here is only what Advanced shows: a plain version that works without gro.
export const search: Template = {
	id: 'search',
	name: 'Search',
	size: { w: 6, h: 2 },
	// Its own settings (owner's calls, 2026-10-01): a shortcut key, what it searches, your own engine, the look.
	fields: [
		{ key: 'shortcut', label: 'Shortcut: / or Ctrl+K jumps here', kind: 'checkbox' },
		{ key: 'findBookmarks', group: 'Finds', label: 'Find bookmarks', kind: 'checkbox' },
		{ key: 'findModules', group: 'Finds', label: 'Find modules', kind: 'checkbox' },
		{ key: 'findWeb', group: 'Finds', label: 'Search the web', kind: 'checkbox' },
		{ key: 'count', group: 'Finds', label: 'How many of each', kind: 'range', min: 1, max: 12, step: 1 },
		{ key: 'engine', group: 'The web', label: 'Search the web with', kind: 'select', options: [['brave', 'Brave'], ['duckduckgo', 'DuckDuckGo'], ['google', 'Google'], ['startpage', 'Startpage'], ['own', 'Own address']], active: (v) => v.findWeb !== false },
		{ key: 'ownUrl', group: 'The web', label: 'Own address (%s is where the words go)', kind: 'text', active: (v) => v.findWeb !== false && v.engine === 'own' },
		{ key: 'openIn', group: 'The web', label: 'Web results open in', kind: 'select', options: [['new', 'A new tab'], ['same', 'This tab']], active: (v) => v.findWeb !== false },
		{ key: 'placeholder', group: 'Look', label: 'Placeholder', kind: 'text' },
		{ key: 'shape', group: 'Look', label: 'Shape', kind: 'select', options: [['round', 'Round'], ['square', 'Square']] },
		{ key: 'textSize', group: 'Look', label: 'Text size', kind: 'range', min: 10, max: 24, step: 1, unit: 'px' }
	],
	defaults: { shortcut: true, findBookmarks: true, findModules: true, findWeb: true, count: 6, engine: 'brave', ownUrl: '', openIn: 'new', placeholder: 'Search', shape: 'round', textSize: 13 },
	generate: (v) => ({
		html: `<form class="search" action="${escape({ duckduckgo: 'https://duckduckgo.com/', google: 'https://www.google.com/search', startpage: 'https://www.startpage.com/do/search' }[String(v.engine)] ?? 'https://search.brave.com/search')}" target="_blank">\n  <input name="q" placeholder="Search" aria-label="Search">\n</form>`,
		css: `.search { height: 100%; display: flex; align-items: center; padding: 0 0.5em; }\n.search input { width: 100%; font: inherit; color: inherit; background: transparent; border: 0; }`,
		js: ''
	})
};

export const settings: Template = {
	id: 'settings',
	name: 'Settings',
	size: { w: 2, h: 2 },
	fields: [],
	defaults: {},
	generate: () => ({ html: `<button class="settings" type="button">Settings</button>`, css: `.settings { width: 100%; height: 100%; font: inherit; color: inherit; background: none; border: 0; }`, js: '' })
};

// Movies (owner's calls, 2026-10-14; movies.ts, Movies.svelte): new movies and series to watch in `country`, a random
// handful on every load, and a search; scores, cast and where to watch. Needs TMDB (and OMDb for the scores) in
// Connections, as the setup card says.
// One-cell modules (owner, 2026-10-16): a tap does one thing. Theme switch wears the next saved theme
// (ThemeSwitch.svelte); Dice rolls (Dice.svelte), nothing kept.
// They start 2 × 2 cells (owner, 2026-10-24: their faces too small in one cell); still work in one.
export const oneCell = (id: KindId, name: string): Template => ({ id, name, size: { w: 4, h: 4 }, fields: [], defaults: {}, generate: () => ({ html: `<div class="one">${name}</div>`, css: `.one { height: 100%; display: grid; place-items: center; }`, js: '' }) });
export const themeswitch: Template = { ...oneCell('themeswitch', 'Theme switch'), fields: [{ key: 'themeName', label: 'Theme name', kind: 'checkbox' }], defaults: { themeName: true } };
