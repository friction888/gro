// The Dashboards tile's buttons fitted to the tile (owner, 2026-10-12): a Row shares the tile's width, a Column
// its height, Squares are the biggest squares that fit (wrapping); the text is sized so the longest name fits its
// button. Pure.

export type Fit = { layout: 'row' | 'column' | 'squares'; cols: number; rows: number; cell: number; gap: number; font: number };
const SCALE: Record<string, number> = { s: 0.8, m: 1, l: 1.25 };

/** `names`: the dashboards' names; `icons`: whether any has an icon (room for it beside the name). */
export function fitButtons(width: number, height: number, names: string[], o: { layout: Fit['layout']; size: string; icons: boolean }, gap = 6): Fit {
	const n = Math.max(1, names.length);
	const longest = Math.max(4, ...names.map((s) => s.length));
	const scale = SCALE[o.size] ?? 1;
	const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
	if (!width || !height) return { layout: o.layout, cols: o.layout === 'column' ? 1 : n, rows: o.layout === 'column' ? n : 1, cell: 0, gap, font: 13 };
	if (o.layout === 'squares') {
		let best = { cols: 1, rows: n, cell: 0 };
		for (let cols = 1; cols <= n; cols++) {
			const rows = Math.ceil(n / cols);
			const cell = Math.floor(Math.min((width - gap * (cols - 1)) / cols, (height - gap * (rows - 1)) / rows));
			if (cell > best.cell) best = { cols, rows, cell };
		}
		// The name under the icon: as wide as the square allows, at most a sixth of it high.
		const font = clamp(Math.min(best.cell / (longest * 0.62 + 1), best.cell * 0.16) * scale, 9, 24);
		return { layout: 'squares', ...best, gap, font: Math.round(font) };
	}
	const cols = o.layout === 'row' ? n : 1;
	const rows = o.layout === 'row' ? 1 : n;
	const cellW = (width - gap * (cols - 1)) / cols;
	const cellH = (height - gap * (rows - 1)) / rows;
	// The longest name, its padding (0.9em each side) and an icon (1.2em and a gap) across the button.
	const across = longest * 0.62 + 1.8 + (o.icons ? 1.65 : 0);
	const font = clamp(Math.min(cellW / across, cellH * 0.42) * scale, 9, 30);
	return { layout: o.layout, cols, rows, cell: Math.floor(Math.min(cellW, cellH)), gap, font: Math.round(font) };
}
