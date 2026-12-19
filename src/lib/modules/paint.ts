// One colour choice for every module colour in Modules (owner, 2026-10-19): Auto, Tile, Primary, Secondary, None or
// Own, and how solid it is. Stored as one value: the pick, then "/" and Solid when under 100 ("primary/60",
// "#ff2a1a/40"); '' is Auto at full Solid, so modules never edited store nothing. Auto is what the module works out
// itself (text that reads on the tile, the tile's Accent for rings…), so it follows the palette. Pure TypeScript.

// The palette's colours offered are `ROLE_NAMES` in theme.ts that the palette has (all of them, owner 2026-11-18).

export type Paint = { pick: string; solid: number };
/** A stored module colour, as the server checks one (a dashboard's colour). */
export const PAINT_VALUE = /^(?:|tile|primary[23]?|secondary[23]?|surface|base|text|none|#[0-9a-f]{6})(?:\/\d{1,3})?$/i;

export function readPaint(v: unknown): Paint {
	const [pick = '', s] = String(v ?? '').split('/');
	const solid = s === undefined ? 100 : Math.round(Number(s));
	return { pick, solid: Number.isFinite(solid) ? Math.min(100, Math.max(0, solid)) : 100 };
}

export const writePaint = ({ pick, solid }: Paint) => (solid >= 100 ? pick : `${pick}/${solid}`);

/** The palette's colours a pick can name (older values: Base, Surface and Text, kept for what was set to them). */
export type Roles = Partial<Record<string, string>>;

/** The colour picked, at full Solid: a role's colour (else its CSS variable), an own colour, `auto` for Auto, '' for None. */
export function paintBase(v: unknown, auto: string, roles: Roles = {}): string {
	const { pick } = readPaint(v);
	if (!pick) return auto;
	if (pick === 'none') return '';
	if (/^#[0-9a-f]{6}$/i.test(pick)) return pick;
	// Pair 2 or 3 picked on a one-pair palette: its Primary or Secondary.
	if (/^(tile|primary[23]?|secondary[23]?|base|surface|text)$/.test(pick)) return roles[pick] ?? roles[pick.replace(/[23]$/, '')] ?? `var(--${pick.replace(/[23]$/, '')})`;
	return auto;
}

/** The colour as CSS, Solid applied; 'transparent' for None. */
export function paint(v: unknown, auto: string, roles: Roles = {}): string {
	const base = paintBase(v, auto, roles);
	if (!base) return 'transparent';
	const { solid } = readPaint(v);
	return solid >= 100 ? base : `color-mix(in srgb, ${base} ${solid}%, transparent)`;
}

/** A picked colour with its Solid as #rrggbbaa (for a canvas, which takes no color-mix). */
export function paintHex(v: unknown, auto: string, roles: Roles = {}): string {
	const base = paintBase(v, auto, roles);
	if (!/^#[0-9a-f]{6}$/i.test(base)) return base;
	const { solid } = readPaint(v);
	return solid >= 100 ? base : base + Math.round((solid / 100) * 255).toString(16).padStart(2, '0');
}
