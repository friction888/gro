// Windows grow out of the tile they belong to and shrink back into it when closed, easing in and out
// (owner's call, docs/DECISIONS.md). Used by the modal shell, and by the folder for its inner board
// when stepping in and out of a folder inside a folder.

export const ZOOM = 260; // ms

/**
 * Animate `el` between its own size and the little rectangle `tile` it belongs to.
 * `out` shrinks it into the tile; otherwise it grows out of it. With no tile there is nothing to grow
 * from, so nothing is animated and the caller gets an empty list to wait on.
 */
export function zoom(el: Element, tile: DOMRect | undefined, out: boolean, backdrop = false): Animation[] {
	if (!tile) return [];
	const to = el.getBoundingClientRect();
	const dx = tile.left + tile.width / 2 - (to.left + to.width / 2), dy = tile.top + tile.height / 2 - (to.top + to.height / 2);
	const small = { transform: `translate(${dx}px, ${dy}px) scale(${tile.width / to.width}, ${tile.height / to.height})`, opacity: 0 };
	const o: KeyframeAnimationOptions = {
		duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ZOOM,
		easing: 'ease-in-out',
		fill: out ? 'forwards' : 'backwards'
	};
	// Opening (owner's call): visible from the start, growing out of the tile; only the very start fades in.
	// Closing: shrinks into the tile while fading out.
	const frames = out
		? [{ transform: 'none', opacity: 1 }, small]
		: [{ ...small, opacity: 0.3 }, { opacity: 1, offset: 0.2 }, { transform: 'none', opacity: 1 }];
	const shade = backdrop ? [el.animate(out ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { ...o, pseudoElement: '::backdrop' })] : [];
	return [el.animate(frames, o), ...shade];
}
