// motion's Loops (owner, 2026-11-25; Canva's flat geometric animated set as the reference): ready-made shapes that
// move by themselves, once round in the animation's length, so they loop without a seam. Each is drawn in a 600 × 600
// box from `p` (0 to 1, how far round) and two colours. Pure.

export const LOOPS = [
	['ring', 'Ring of dots'],
	['ripple', 'Ripple'],
	['orbit', 'Orbit'],
	['bars', 'Bars'],
	['hourglass', 'Hourglass'],
	['petals', 'Petals'],
	['grid', 'Dot grid'],
	['spokes', 'Spokes']
] as const;
export type LoopKind = (typeof LOOPS)[number][0];

const TAU = Math.PI * 2;
const r2 = (x: number) => Math.round(x * 100) / 100 + 0;
/** 0 to 1 and back, smoothly, once round as `x` goes 0 to 1. */
const wave = (x: number) => (1 - Math.cos(x * TAU)) / 2;
const dot = (x: number, y: number, r: number, fill: string, extra = '') => `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(Math.max(0, r))}" fill="${fill}"${extra}/>`;

/** The loop at `p` as SVG insides, 600 × 600. */
export function loopSvg(kind: string, p: number, a: string, b: string): string {
	p = ((p % 1) + 1) % 1;
	switch (kind as LoopKind) {
		case 'ring': // twelve dots round a circle, a swell running round them
			return Array.from({ length: 12 }, (_, i) => {
				const ang = (i / 12) * TAU - Math.PI / 2;
				const s = wave(p - i / 12);
				return dot(300 + 220 * Math.cos(ang), 300 + 220 * Math.sin(ang), 14 + 26 * s, s > 0.5 ? b : a);
			}).join('') + dot(300, 300, 70, a);
		case 'ripple': // rings growing out of the middle and fading
			return Array.from({ length: 4 }, (_, i) => {
				const q = (p + i / 4) % 1;
				return `<circle cx="300" cy="300" r="${r2(30 + 260 * q)}" fill="none" stroke="${i % 2 ? b : a}" stroke-width="${r2(28 * (1 - q) + 4)}" opacity="${r2(1 - q)}"/>`;
			}).join('') + dot(300, 300, 40, a);
		case 'orbit': { // a planet and a moon going round it
			const ang = p * TAU - Math.PI / 2;
			return dot(300, 300, 150, a) + dot(300 + 240 * Math.cos(ang), 300 + 240 * Math.sin(ang), 36, b);
		}
		case 'bars': // seven bars rising and falling one after another
			return Array.from({ length: 7 }, (_, i) => {
				const h = 80 + 400 * wave(p - i / 7);
				return `<rect x="${r2(45 + i * 75)}" y="${r2(540 - h)}" width="60" height="${r2(h)}" rx="30" fill="${i % 2 ? b : a}"/>`;
			}).join('');
		case 'hourglass': // rows of dots narrowing to a waist and widening again, the waist moving down
			return Array.from({ length: 13 }, (_, row) => {
				const y = 60 + row * 40;
				const half = 40 + 220 * Math.abs(Math.cos(((row / 12) - p) * Math.PI));
				const n = Math.max(1, Math.round(half / 30));
				return Array.from({ length: n * 2 + 1 }, (_, k) => dot(300 + ((k - n) / n) * half, y, 7, row % 2 ? b : a)).join('');
			}).join('');
		case 'petals': { // four circles round a middle, turning and breathing
			const out = 120 + 40 * wave(p * 2);
			return Array.from({ length: 4 }, (_, i) => {
				const ang = (i / 4) * TAU + p * (TAU / 4);
				return dot(300 + out * Math.cos(ang), 300 + out * Math.sin(ang), 110, a);
			}).join('') + dot(300, 300, 60, b);
		}
		case 'grid': // a 7 × 7 grid of dots, a wave crossing it corner to corner
			return Array.from({ length: 49 }, (_, i) => {
				const [x, y] = [i % 7, Math.floor(i / 7)];
				const s = wave(p - (x + y) / 12);
				return dot(60 + x * 80, 60 + y * 80, 6 + 26 * s, s > 0.6 ? b : a);
			}).join('');
		case 'spokes': // lines round a middle, each growing in turn, the whole turning
			return `<g transform="rotate(${r2(p * 90)} 300 300)">${Array.from({ length: 16 }, (_, i) => {
				const ang = (i / 16) * TAU;
				const len = 60 + 180 * wave(p * 2 - i / 16);
				const [c, s] = [Math.cos(ang), Math.sin(ang)];
				return `<line x1="${r2(300 + 70 * c)}" y1="${r2(300 + 70 * s)}" x2="${r2(300 + (70 + len) * c)}" y2="${r2(300 + (70 + len) * s)}" stroke="${i % 2 ? b : a}" stroke-width="22" stroke-linecap="round"/>`;
			}).join('')}</g>`;
	}
	return '';
}

// ---- Type pattern (owner, 2026-11-25; Frontify's generative type tool as the reference, without its node graph) ----
// Words drawn as a grid of small shapes, a wave running across them. Which cells are inked (`cells`, rows of 0 and 1)
// is worked out by the page from the font (MotionTool's `typeCells`); drawing them is here.

export const TYPE_SHAPES = [['square', 'Square'], ['circle', 'Circle'], ['mixed', 'Mixed']] as const;
const CELL = 20;
/** Room above and below for the bounce, in cells, the same whatever the bounce so the layer never changes size. */
const ROOM = 3;

/** The size a Type pattern's picture is, in px. */
export const typeBox = (cells: string[]) => ({ w: Math.max(1, ...cells.map((r) => r.length)) * CELL, h: (cells.length + ROOM * 2) * CELL });

/** The words' cells at `p` (0 to 1, how far round) as SVG insides; `scale` how much of its cell each shape fills (%),
 * `bounce` how high the wave lifts them (% of the room). With `dur` (seconds) the cells are drawn once, each column
 * moving by itself round the wave (SMIL), for an animated SVG file: a few KB instead of every cell in every frame. */
export function typeSvg(cells: string[], p: number, o: { shape: string; scale: number; bounce: number; colour: string; dur?: number }): string {
	const cols = Math.max(1, ...cells.map((r) => r.length));
	const s = (CELL * Math.max(10, Math.min(100, o.scale))) / 100;
	const lift = ((ROOM * CELL) * Math.max(0, Math.min(100, o.bounce))) / 100;
	const live = !!o.dur && lift > 0;
	const columns: string[] = Array.from({ length: cols }, () => '');
	cells.forEach((row, y) => {
		for (let x = 0; x < row.length; x++) {
			if (row[x] !== '1') continue;
			const cx = x * CELL + CELL / 2;
			const cy = (y + ROOM) * CELL + CELL / 2 - (live ? 0 : lift * Math.sin(TAU * (p - x / cols)));
			const kind = o.shape === 'mixed' ? ['square', 'circle', 'diamond'][(x * 7 + y * 13) % 3] : o.shape;
			columns[x] += kind === 'circle' ? `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(s / 2)}"/>` : kind === 'diamond' ? `<path d="M${r2(cx)} ${r2(cy - s / 2)}L${r2(cx + s / 2)} ${r2(cy)}L${r2(cx)} ${r2(cy + s / 2)}L${r2(cx - s / 2)} ${r2(cy)}Z"/>` : `<rect x="${r2(cx - s / 2)}" y="${r2(cy - s / 2)}" width="${r2(s)}" height="${r2(s)}"/>`;
		}
	});
	if (!live) return `<g fill="${o.colour}">${columns.join('')}</g>`;
	// The wave as 24 steps, one round; a column `x / cols` behind starts that much later (begun early, so it is already moving).
	const values = Array.from({ length: 25 }, (_, k) => `0 ${r2(-lift * Math.sin((TAU * k) / 24))}`).join(';');
	return `<g fill="${o.colour}">${columns.map((c, x) => (c ? `<g><animateTransform attributeName="transform" type="translate" values="${values}" dur="${o.dur}s" begin="${r2(-(1 - x / cols) * o.dur!)}s" repeatCount="indefinite"/>${c}</g>` : '')).join('')}</g>`;
}
