// Card columns for YouTube, Wikipedia, Movies and News (owner, 2026-10-15): one column per 3 cells of the tile's
// width (2.5 tried first, same day), the same for all four, so they change together on whole half-cells. Each card grid also keeps a floor of
// 10em a card in CSS (`--cols` as the most), so a small screen or a big Text size shows one column fewer.

/** Columns for a tile `w` half-cells wide: one per 6 half-cells, at least one. */
export const cardColumns = (w: number) => Math.max(1, Math.floor(w / 6));
