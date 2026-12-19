// Design tools (owner's calls, 2026-10-07): three quick tools for designers in one window. Ratio & scale (aspect
// ratios, px ↔ rem, type scales), Fonts (pairing two Google fonts) and CSS (box-shadow, easing curves and
// animations, copied as CSS or as a prompt for an AI). Pure TypeScript.

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const trim = (n: number, d = 3) => +n.toFixed(d);

// ---- Ratio & scale ----

/** A width and height as a ratio: 1920 × 1080 is 16:9 (and 1.778). Null for nothing. */
export function ratioOf(w: number, h: number): { a: number; b: number; decimal: number } | null {
	if (!(w > 0 && h > 0)) return null;
	const [W, H] = [Math.round(w * 1000), Math.round(h * 1000)];
	const g = gcd(W, H);
	return { a: W / g, b: H / g, decimal: trim(w / h) };
}
/** The other side for a ratio: a 16:9 picture 1280 wide is 720 high. */
export const fitSide = (ratio: number, side: number, wide: boolean) => trim(wide ? side / ratio : side * ratio, 2);
export const RATIOS: [string, number][] = [['16:9', 16 / 9], ['4:3', 4 / 3], ['3:2', 3 / 2], ['1:1', 1], ['21:9', 21 / 9], ['4:5', 4 / 5], ['9:16', 9 / 16]];

export const toRem = (px: number, base = 16) => trim(px / base, 4);
export const toPx = (rem: number, base = 16) => trim(rem * base, 2);

/** Named type scales: each step is the one before times the ratio. */
export const SCALES: [string, number][] = [
	['Minor second', 1.067], ['Major second', 1.125], ['Minor third', 1.2], ['Major third', 1.25],
	['Perfect fourth', 1.333], ['Augmented fourth', 1.414], ['Perfect fifth', 1.5], ['Golden ratio', 1.618]
];
/** A type scale from `base` px: two steps below, five above, each in px (rounded to a tenth) and rem. */
export function typeScale(base: number, ratio: number, root = 16): { step: number; px: number; rem: number }[] {
	return [-2, -1, 0, 1, 2, 3, 4, 5].map((step) => {
		const px = Math.round(base * ratio ** step * 10) / 10;
		return { step, px, rem: toRem(px, root) };
	});
}
/** The scale as CSS custom properties. */
export const scaleCss = (s: ReturnType<typeof typeScale>) =>
	`:root {\n${s.map((x) => `  --step-${x.step < 0 ? `n${-x.step}` : x.step}: ${x.rem}rem; /* ${x.px}px */`).join('\n')}\n}`;

// ---- CSS ----

export type Shadow = { x: number; y: number; blur: number; spread: number; colour: string; opacity: number; inset: boolean };
/** "#1b1c44" at 25 % as rgb(27 28 68 / 0.25). */
export function rgba(hex: string, opacity: number): string {
	const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
	return `rgb(${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255} / ${trim(opacity / 100, 2)})`;
}
export const shadowCss = (s: Shadow) => `box-shadow: ${s.inset ? 'inset ' : ''}${s.x}px ${s.y}px ${s.blur}px ${s.spread}px ${rgba(s.colour, s.opacity)};`;

export type Bezier = [number, number, number, number];
export const EASINGS: [string, Bezier][] = [
	['ease', [0.25, 0.1, 0.25, 1]], ['ease-in', [0.42, 0, 1, 1]], ['ease-out', [0, 0, 0.58, 1]], ['ease-in-out', [0.42, 0, 0.58, 1]],
	['snappy', [0.2, 0.9, 0.1, 1]], ['back out', [0.34, 1.56, 0.64, 1]], ['back in', [0.36, 0, 0.66, -0.56]]
];
export const bezierCss = (b: Bezier) => `cubic-bezier(${b.map((n) => trim(n, 2)).join(', ')})`;

/** Ready-made animations: their keyframes (the name is filled in). */
export const ANIMATIONS: Record<string, string> = {
	'Fade in': 'from { opacity: 0; }\n  to { opacity: 1; }',
	'Slide up': 'from { opacity: 0; transform: translateY(16px); }\n  to { opacity: 1; transform: none; }',
	Pop: 'from { opacity: 0; transform: scale(0.8); }\n  to { opacity: 1; transform: scale(1); }',
	Bounce: '0%, 100% { transform: translateY(0); }\n  50% { transform: translateY(-18px); }',
	Pulse: '0%, 100% { transform: scale(1); }\n  50% { transform: scale(1.08); }',
	Shake: '0%, 100% { transform: translateX(0); }\n  20%, 60% { transform: translateX(-6px); }\n  40%, 80% { transform: translateX(6px); }',
	Spin: 'to { transform: rotate(1turn); }',
	Wiggle: '0%, 100% { transform: rotate(0); }\n  25% { transform: rotate(-6deg); }\n  75% { transform: rotate(6deg); }'
};
const slug = (s: string) => s.toLowerCase().replace(/\s+/g, '-');
export function animationCss(name: string, ms: number, easing: Bezier, loop: boolean): string {
	return `@keyframes ${slug(name)} {\n  ${ANIMATIONS[name] ?? ''}\n}\n\n.thing {\n  animation: ${slug(name)} ${ms}ms ${bezierCss(easing)}${loop ? ' infinite' : ' both'};\n}`;
}

/** A prompt for an AI coding helper: what the CSS does, in words, and the exact CSS to use. */
export function promptFor(what: string, css: string): string {
	return `Add this to my project: ${what}. Use exactly this CSS, adapting only the selector and names to my code, and keep the rest of my styles as they are:\n\n${css}`;
}

// ---- Gradient (owner, 2026-10-29): colour stops as Linear, Radial, Conic or Mesh (soft blobs of colour over the
// first one), with grain if wanted; as CSS, or as SVG (not Conic, which SVG cannot draw). ----

export type GradientKind = 'linear' | 'radial' | 'conic' | 'mesh';
export type Gradient = { kind: GradientKind; angle: number; stops: string[]; grain: number };
export const GRADIENT_KINDS: [GradientKind, string][] = [['linear', 'Linear'], ['radial', 'Radial'], ['conic', 'Conic'], ['mesh', 'Mesh']];
/** Where Mesh puts its blobs (the first colour is under them all): the corners, then the middle. */
const MESH: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100], [50, 50]];

/** Grain: fine noise as a small SVG picture, see-through as strong as asked. */
export function grainUri(amount: number): string {
	const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(#n)' opacity='${(amount / 100).toFixed(2)}'/></svg>`;
	return `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/')}")`;
}

/** The gradient's layers, top first (CSS background-image). */
function layersOf(g: Gradient): string[] {
	const list = g.stops.join(', ');
	if (g.kind === 'linear') return [`linear-gradient(${g.angle}deg, ${list})`];
	if (g.kind === 'radial') return [`radial-gradient(circle at 50% 50%, ${list})`];
	if (g.kind === 'conic') return [`conic-gradient(from ${g.angle}deg at 50% 50%, ${list}, ${g.stops[0]})`];
	return g.stops.slice(1).map((c, i) => `radial-gradient(at ${MESH[i]![0]}% ${MESH[i]![1]}%, ${c} 0px, transparent 55%)`);
}

export function gradientCss(g: Gradient): string {
	const layers = [...(g.grain ? [grainUri(g.grain)] : []), ...layersOf(g)];
	return [
		...(g.kind === 'mesh' ? [`background-color: ${g.stops[0]};`] : []),
		`background-image: ${layers.join(',\n  ')};`,
		...(g.grain ? [`background-blend-mode: overlay${', normal'.repeat(layers.length - 1)};`] : [])
	].join('\n');
}

/** As an SVG file, `w` × `h`; null for Conic. */
export function gradientSvg(g: Gradient, w = 800, h = 500): string | null {
	if (g.kind === 'conic') return null;
	const offsets = (stops: string[]) => stops.map((c, i) => `<stop offset="${stops.length > 1 ? Math.round((100 * i) / (stops.length - 1)) : 0}%" stop-color="${c}"/>`).join('');
	let defs = '';
	let fill = '';
	if (g.kind === 'linear') {
		// The CSS angle: 0deg goes up, clockwise; the line through the middle, long enough to reach the corners.
		const a = (g.angle * Math.PI) / 180;
		const [dx, dy] = [Math.sin(a), -Math.cos(a)];
		const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
		const r = (n: number) => Math.round(n * 100) / 100;
		defs = `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${r(w / 2 - dx * half)}" y1="${r(h / 2 - dy * half)}" x2="${r(w / 2 + dx * half)}" y2="${r(h / 2 + dy * half)}">${offsets(g.stops)}</linearGradient>`;
		fill = `<rect width="${w}" height="${h}" fill="url(#g)"/>`;
	} else if (g.kind === 'radial') {
		defs = `<radialGradient id="g" cx="50%" cy="50%" r="${Math.round((50 * Math.hypot(w, h)) / Math.min(w, h))}%">${offsets(g.stops)}</radialGradient>`;
		fill = `<rect width="${w}" height="${h}" fill="url(#g)"/>`;
	} else {
		defs = g.stops.slice(1).map((c, i) => `<radialGradient id="m${i}" gradientUnits="userSpaceOnUse" cx="${(MESH[i]![0] * w) / 100}" cy="${(MESH[i]![1] * h) / 100}" r="${Math.round(0.55 * Math.hypot(w, h))}"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('');
		fill = `<rect width="${w}" height="${h}" fill="${g.stops[0]}"/>` + g.stops.slice(1).map((_, i) => `<rect width="${w}" height="${h}" fill="url(#m${i})"/>`).join('');
	}
	const grain = g.grain ? `<filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch"/></filter><rect width="${w}" height="${h}" filter="url(#n)" opacity="${(g.grain / 100).toFixed(2)}" style="mix-blend-mode:overlay"/>` : '';
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${fill}${grain}</svg>`;
}

// ---- Placeholders (owner, 2026-10-29, in style): dummy text and pictures for mockups. ----

const LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');
export type Lorem = 'words' | 'sentences' | 'paragraphs';

/** Dummy text, `n` words, sentences or paragraphs, the same for a seed; `classic`: starting "Lorem ipsum dolor sit amet". */
export function lorem(kind: Lorem, n: number, seed = 1, classic = true): string {
	let s = seed >>> 0 || 1;
	const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
	const word = () => LOREM[Math.floor(r() * LOREM.length)]!;
	const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1);
	const sentence = () => {
		const words = Array.from({ length: 6 + Math.floor(r() * 10) }, word);
		if (r() < 0.3) words[Math.floor(words.length / 2)] += ',';
		return cap(words.join(' ')) + '.';
	};
	const opening = 'Lorem ipsum dolor sit amet';
	if (kind === 'words') {
		const words = Array.from({ length: n }, word);
		if (classic) opening.toLowerCase().split(' ').forEach((w, i) => i < n && (words[i] = w));
		return cap(words.join(' '));
	}
	const sentences = (k: number) => Array.from({ length: k }, sentence);
	if (kind === 'sentences') {
		const out = sentences(n);
		if (classic && out.length) out[0] = opening + ', ' + out[0]![0]!.toLowerCase() + out[0]!.slice(1);
		return out.join(' ');
	}
	const paras = Array.from({ length: n }, () => sentences(4 + Math.floor(r() * 3)));
	if (classic && paras.length) paras[0]![0] = opening + ', ' + paras[0]![0]![0]!.toLowerCase() + paras[0]![0]!.slice(1);
	return paras.map((p) => p.join(' ')).join('\n\n');
}

/** Ready picture sizes for mockups: [width, height, what for]. */
export const PICTURE_SIZES: [number, number, string][] = [[1920, 1080, 'Full HD'], [1200, 630, 'Link preview'], [1080, 1080, 'Square post'], [1080, 1920, 'Story'], [800, 600, '4:3'], [400, 400, 'Avatar']];

/** A placeholder picture: its size written in the middle (or `label`), a cross corner to corner, as SVG. */
export function placeholderSvg(w: number, h: number, ground: string, ink: string, label = ''): string {
	const words = label.trim() || `${w} × ${h}`;
	const size = Math.max(10, Math.round(Math.min(w / (words.length * 0.62), h / 4)));
	const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${ground}"/><path d="M0 0L${w} ${h}M${w} 0L0 ${h}" stroke="${ink}" stroke-opacity="0.25" stroke-width="${Math.max(1, Math.round(Math.min(w, h) / 300))}"/><text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="700" font-size="${size}" fill="${ink}">${esc(words)}</text></svg>`;
}
