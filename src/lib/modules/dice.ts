// Dice (owner, 2026-10-19: the role-playing set, tumbling on all three axes like a real die): the solids' corners
// and faces, and the turns that roll them. Dice.svelte draws them small and blows them up, so they look pixelated.
// Pure TypeScript.

export type V = [number, number, number];
/** A solid: its corners, and its faces as corners in order round each face (outward, counter-clockwise). */
export type Solid = { points: V[]; faces: number[][] };
/** A turn as a 3 × 3 matrix, row by row. */
export type M = number[];


const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => {
	const l = Math.hypot(...a) || 1;
	return [a[0] / l, a[1] / l, a[2] / l];
};

const PHI = (1 + Math.sqrt(5)) / 2;
/** Every sign of each coordinate given (0 stays 0), each corner once. */
const signs = (...vs: V[]) => {
	const out: V[] = [];
	for (const v of vs)
		for (const sx of v[0] ? [1, -1] : [1])
			for (const sy of v[1] ? [1, -1] : [1])
				for (const sz of v[2] ? [1, -1] : [1]) out.push([v[0] * sx, v[1] * sy, v[2] * sz]);
	return out;
};
/** The three turns of a corner round its coordinates (x, y, z → y, z, x → z, x, y). */
const cycles = (v: V): V[] => [v, [v[1], v[2], v[0]], [v[2], v[0], v[1]]];

function corners(sides: number): V[] {
	switch (sides) {
		case 4:
			return [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
		case 6:
			return signs([1, 1, 1]);
		case 8:
			return signs([1, 0, 0], [0, 1, 0], [0, 0, 1]);
		case 12:
			return [...signs([1, 1, 1]), ...signs(...cycles([0, 1 / PHI, PHI]))];
		case 20:
			return signs(...cycles([0, 1, PHI]));
		default: {
			// d10 (and d100): a pentagonal trapezohedron, its kites flat when the ring corners sit this far off the middle.
			const a = (1 - Math.cos(Math.PI / 5)) / (1 + Math.cos(Math.PI / 5));
			const ring = Array.from({ length: 10 }, (_, k): V => [Math.cos((k * Math.PI) / 5), Math.sin((k * Math.PI) / 5), k % 2 ? -a : a]);
			return [[0, 0, 1], [0, 0, -1], ...ring];
		}
	}
}

/** The solid for a die: its corners scaled to reach 1 from the middle, its faces found as the flat sides round them. */
export function solid(sides: number): Solid {
	const raw = corners(sides);
	const r = Math.max(...raw.map((p) => Math.hypot(...p)));
	const points = raw.map((p): V => [p[0] / r, p[1] / r, p[2] / r]);
	const faces: number[][] = [];
	const seen = new Set<string>();
	const n = points.length;
	for (let i = 0; i < n; i++)
		for (let j = i + 1; j < n; j++)
			for (let k = j + 1; k < n; k++) {
				let normal = cross(sub(points[j]!, points[i]!), sub(points[k]!, points[i]!));
				if (Math.hypot(...normal) < 1e-9) continue;
				normal = unit(normal);
				let d = dot(normal, points[i]!);
				if (d < 0) [normal, d] = [[-normal[0], -normal[1], -normal[2]], -d];
				// A side of the solid when no corner lies outside its plane.
				if (points.some((p) => dot(normal, p) > d + 1e-6)) continue;
				const on = points.map((p, m) => (Math.abs(dot(normal, p) - d) < 1e-6 ? m : -1)).filter((m) => m >= 0);
				const key = on.join(',');
				if (seen.has(key)) continue;
				seen.add(key);
				// In order round the face, counter-clockwise seen from outside.
				const c = on.reduce<V>((s, m) => [s[0] + points[m]![0] / on.length, s[1] + points[m]![1] / on.length, s[2] + points[m]![2] / on.length], [0, 0, 0]);
				const u = unit(sub(points[on[0]!]!, c));
				const w = cross(normal, u);
				on.sort((p, q) => Math.atan2(dot(sub(points[p]!, c), w), dot(sub(points[p]!, c), u)) - Math.atan2(dot(sub(points[q]!, c), w), dot(sub(points[q]!, c), u)));
				faces.push(on);
			}
	return { points, faces };
}

/** Each face's number, by face: 1 to the number of faces, opposite faces adding up to one more than that where the
 * solid has opposite faces (a d6's 1 faces its 6, as on a real die). */
export function numbers(s: Solid): number[] {
	const out: number[] = new Array(s.faces.length).fill(0);
	const normals = s.faces.map((f) => faceOf(s, f).normal);
	const total = s.faces.length + 1;
	let next = 1;
	normals.forEach((nm, i) => {
		if (out[i]) return;
		const across = normals.findIndex((o, j) => j !== i && !out[j] && dot(o, nm) < -0.999);
		out[i] = next;
		if (across >= 0) out[across] = total - next;
		next++;
		while (out.includes(next)) next++;
	});
	return out;
}

/** A face's middle and its outward direction. */
export function faceOf(s: Solid, f: number[]): { centre: V; normal: V } {
	const ps = f.map((i) => s.points[i]!);
	const centre = ps.reduce<V>((a, p) => [a[0] + p[0] / ps.length, a[1] + p[1] / ps.length, a[2] + p[2] / ps.length], [0, 0, 0]);
	return { centre, normal: unit(cross(sub(ps[1]!, ps[0]!), sub(ps[2]!, ps[0]!))) };
}

export const apply = (m: M, v: V): V => [m[0]! * v[0] + m[1]! * v[1] + m[2]! * v[2], m[3]! * v[0] + m[4]! * v[1] + m[5]! * v[2], m[6]! * v[0] + m[7]! * v[1] + m[8]! * v[2]];
export const times = (a: M, b: M): M => {
	const out: M = [];
	for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out.push(a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!);
	return out;
};
/** A turn of `angle` round `axis`. */
export function turn(axis: V, angle: number): M {
	const [x, y, z] = unit(axis);
	const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
	return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}

/** The turn that puts face `f` straight towards the viewer (+z), its number read straight on (owner, 2026-10-19). */
export function facing(s: Solid, f: number[]): M {
	const { normal } = faceOf(s, f);
	const axis = cross(normal, [0, 0, 1]);
	const angle = Math.acos(Math.max(-1, Math.min(1, normal[2])));
	const straight = Math.hypot(...axis) < 1e-9 ? (normal[2] > 0 ? turn([1, 0, 0], 0) : turn([1, 0, 0], Math.PI)) : turn(axis, angle);
	return straight;
}

/** A roll's result: 1 to `sides` (d100: 1 to 100). */
export const rollOf = (sides: number, random = Math.random) => 1 + Math.floor(random() * sides);
