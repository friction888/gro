// What a Note shows while not being written in (owner's calls, 2026-10-01). Pure, tested.
// Links and marks: web addresses become links; **bold**, *italic* and ==highlight== (in the tile's Accent; owner,
// 2026-10-23, shared with Text); everything else is shown as written.
// Checklist: each line is an item; a ticked one is kept in the text as "[x] " at its start.

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Text as safe HTML with its marks: escaped first, then **bold**, *italic* and ==highlight== put in. A mark needs
 * something other than a space just inside it, so "5 * 3 * 2" stays as written. */
export function marks(text: string): string {
	return escape(text)
		.replace(/\*\*(?=\S)([^*\n]*?\S)\*\*/g, '<strong>$1</strong>')
		.replace(/\*(?=\S)([^*\n]*?\S)\*/g, '<em>$1</em>')
		.replace(/==(?=\S)([^=\n]*?\S)==/g, '<mark>$1</mark>');
}

/** One line (or a whole text) as safe HTML: its marks, then links put in. */
export function rich(text: string): string {
	return marks(text).replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)"'\]]/g, (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
}

/** Whether there is anything for `rich` to show: a web address or a mark. */
export const hasRich = (text: string) => marks(text) !== escape(text) || /\bhttps?:\/\/\S/.test(text);

export type Item = { done: boolean; label: string };
const TICK = /^\[[xX]\] ?/;

/** The checklist's items: one per line that has something on it. */
export function items(text: string): Item[] {
	return text
		.split('\n')
		.filter((l) => l.trim())
		.map((l) => ({ done: TICK.test(l), label: l.replace(TICK, '').replace(/^\[ \] ?/, '') }));
}

/** The text with item `i` (counting lines that have something on them) ticked or unticked. */
export function toggle(text: string, i: number): string {
	let n = -1;
	return text
		.split('\n')
		.map((l) => {
			if (!l.trim() || ++n !== i) return l;
			return TICK.test(l) ? l.replace(TICK, '') : `[x] ${l.replace(/^\[ \] ?/, '')}`;
		})
		.join('\n');
}

/** The text without its ticked items. */
export const clearDone = (text: string) => text.split('\n').filter((l) => !TICK.test(l)).join('\n');

/** The first line worth showing (a small Note shows only this), without its tick. */
export const firstLine = (text: string) => text.split('\n').find((l) => l.trim())?.trim().replace(TICK, '') || 'Note';
