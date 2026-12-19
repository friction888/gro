// Where a small module's grown part goes (a 1 × 1 face, a small Search or Note) (owner, 2026-10-16/17: "the group just becomes a new shape"). It is a
// tile of the grid for as long as it is open, drawn by the shape layer as one more member of the module's group,
// so its outline, corners, curves, shade and shadow are the group's own. It covers its own tile and grows left when
// the tile is on its group's left side, else right (turning where the grid ends), down from the tile's top (up when
// the screen ends first). Pure.

export type Cells = { x: number; y: number; w: number; h: number };

/** The grown part's cells (half-cell units): `w` × `h` over the host's cells, left only when the host is on its
 * group's left side (no group tile further left; owner, 2026-10-16), else right, inside the grid's `cols`; down
 * from the host, or up when it would pass `bottom` (the screen's end, in rows), not above `top`. */
export function grownCells(host: Cells, mates: Cells[], w: number, h: number, cols: number, top: number, bottom: number): Cells {
	const onLeftSide = mates.length > 0 && mates.every((m) => m.x >= host.x);
	let x = onLeftSide ? host.x + host.w - w : host.x;
	if (x + w > cols) x = host.x + host.w - w;
	if (x < 0) x = host.x;
	x = Math.max(0, Math.min(x, cols - w));
	let y = host.y;
	if (y + h > bottom) y = Math.max(Math.ceil(top), host.y + host.h - h, 0);
	return { x, y, w, h };
}

export const GROWN = '~grown';
/** The grid's side of growing out (Grid sets it, a module asks for it): `open` draws the grown part as a tile of
 * the module's group and says where it is on screen (`ask`: the module's own close, for when another opens);
 * `close` pulls it back and resolves when it is gone. */
export type GrowInGrid = {
	open: (id: string, w: number, h: number, ask: () => void) => { left: number; top: number; width: number; height: number; gap: number } | null;
	close: (id: string) => Promise<void>;
};
export const GROW_IN_GRID = Symbol('grow in grid');
