// Icon sets to pick a bookmark's icon from (owner's call): Lucide and Phosphor (line icons, installed), brand
// logos (Simple Icons, installed) and Dashboard Icons (app icons: only their names are kept here, each
// picture is fetched from jsDelivr when it is shown or picked). Search runs over names and tags. Own (owner,
// 2026-10-28): the icons drawn in draw's Icon mode on any dashboard, read fresh on each search.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { icons as phosphorIcons } from '@phosphor-icons/core';
import { iconSvg, mono as oneInk, readOwnIcons } from '#lib/modules/ownicons.js';
import dashboard from '#lib/server/dashboard-icons.json';
import { readIcons, toSvg, oneColour, ICON } from '#lib/modules/sketch.js';
import { db } from '#lib/server/db.js';
import { fetchBytes } from '#lib/server/fetcher.js';

export const SETS = ['own', 'lucide', 'phosphor', 'brands', 'apps'] as const;
export type IconSet = (typeof SETS)[number];
export const WEIGHTS = ['thin', 'light', 'regular', 'bold', 'fill', 'duotone'] as const;
export type Weight = (typeof WEIGHTS)[number];
/** One colour, so it takes the icon colour setting; app icons keep their own colours. */
export const mono = (set: IconSet) => set !== 'apps';

type Entry = { set: IconSet; name: string; label: string; keys: string; mono?: boolean; svg?: string };

const require = createRequire(import.meta.url);
const lucideDir = dirname(require.resolve('lucide-static/package.json'));
const phosphorDir = dirname(dirname(require.resolve('@phosphor-icons/core/regular/acorn.svg')));
const brandsDir = dirname(require.resolve('simple-icons/icons/github.svg'));

let index: Entry[] | undefined;
/** Every icon of every set, read once. */
function all(): Entry[] {
	if (index) return index;
	const lucideTags = JSON.parse(readFileSync(join(lucideDir, 'tags.json'), 'utf8')) as Record<string, string[]>;
	const brands = JSON.parse(readFileSync(join(brandsDir, '..', 'data', 'simple-icons.json'), 'utf8')) as { title: string; slug: string; aliases?: { aka?: string[] } }[];
	const entry = (set: IconSet, name: string, label: string, more: string[] = []): Entry => ({ set, name, label, keys: [name, label, ...more].join(' ').toLowerCase() });
	index = [
		...Object.entries(lucideTags).map(([name, tags]) => entry('lucide', name, name, tags)),
		...phosphorIcons.map((i) => entry('phosphor', i.name, i.name, [...i.tags, ...i.categories])),
		...brands.map((b) => entry('brands', b.slug, b.title, b.aliases?.aka ?? [])),
		...(dashboard as [string, string, string[]][]).map(([name, , aliases]) => entry('apps', name, name, aliases))
	];
	return index;
}

/** Own: every icon saved as a gro icon in draw's Icon mode (owner, 2026-10-29; drafts stay out), on every dashboard (an ikon module from before
 * draw too, until it is saved again as draw); one in one colour takes the
 * icon colour like Lucide's. Its name is its id. */
function own(): Entry[] {
	const rows = db.prepare('SELECT data FROM dashboards').all() as { data: string }[];
	return rows.flatMap((r) => {
		let modules: { config?: { simple?: { template?: string; values?: Record<string, unknown> } } }[] = [];
		try {
			modules = JSON.parse(r.data).modules ?? [];
		} catch {}
		return modules
			.flatMap((m) => {
				const { template, values } = m.config?.simple ?? {};
				return template === 'sketch' && values?.icons ? readIcons(values.icons) : template === 'ikon' ? readIcons(values?.drawings) : [];
			})
			.filter((d) => d.saved && d.shapes.length)
			.map((d) => ({ set: 'own' as const, name: d.id!, label: d.name || 'Own icon', keys: `${d.name ?? ''} own`.toLowerCase(), mono: oneColour(d), svg: toSvg(d, ICON) }))
			.concat(
				// Any drawing saved as an icon with Icon on (owner, 2026-11-16; ownicons.ts).
				modules.flatMap((m) => (m.config?.simple?.template === 'sketch' ? readOwnIcons(m.config.simple.values?.ownIcons) : [])).map((i) => ({ set: 'own' as const, name: i.id, label: i.name || 'Own icon', keys: `${i.name} own`.toLowerCase(), mono: oneInk(i), svg: iconSvg(i, ICON) }))
			);
	});
}

/** The first of `candidates` (an image, a service, a container name) that is an app icon's name, ignoring
 * case and hyphens ("pihole" is pi-hole). Aliases are not used: some are too general ("server"). */
export function appIconFor(candidates: string[]): string | null {
	const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
	const names = (dashboard as [string, string, string[]][]).map(([n]) => n);
	for (const c of candidates.map(flat).filter((c) => c.length > 1)) {
		const hit = names.find((n) => flat(n) === c);
		if (hit) return hit;
	}
	return null;
}

/** Icons whose names or tags hold every word of `q`, best first (the name itself, then names starting
 * with it); with no words, the first few of each set. At most `limit`. */
export function search(q: string, set: IconSet | 'all' = 'all', limit = 96): { set: IconSet; name: string; label: string; mono: boolean }[] {
	const words = q.toLowerCase().split(/\s+/).filter(Boolean);
	const pool = [...own(), ...all()].filter((e) => set === 'all' || e.set === set);
	if (!words.length) {
		const each = set === 'all' ? Math.ceil(limit / SETS.length) : limit;
		return SETS.flatMap((s) => pool.filter((e) => e.set === s).slice(0, each)).slice(0, limit).map(({ set, name, label, mono: m }) => ({ set, name, label, mono: m ?? mono(set) }));
	}
	const rank = (e: Entry) => (e.name === words.join('-') || e.label.toLowerCase() === words.join(' ') ? 0 : e.name.startsWith(words[0]!) ? 1 : 2);
	return pool
		.filter((e) => words.every((w) => e.keys.includes(w)))
		.sort((a, b) => rank(a) - rank(b) || a.name.length - b.name.length)
		.slice(0, limit)
		.map(({ set, name, label, mono: m }) => ({ set, name, label, mono: m ?? mono(set) }));
}

/** One icon's picture, or null when there is no such icon. Only names from the sets' own lists are read,
 * so a name can never point anywhere else on disk. */
export async function icon(set: IconSet, name: string, weight: Weight = 'regular'): Promise<{ type: string; body: Buffer } | null> {
	const found = (set === 'own' ? own() : all()).find((e) => e.set === set && e.name === name);
	if (!found) return null;
	if (found.svg) return { type: 'image/svg+xml', body: Buffer.from(found.svg) };
	const svg = (file: string) => ({ type: 'image/svg+xml', body: readFileSync(file) });
	if (set === 'lucide') return svg(join(lucideDir, 'icons', `${name}.svg`));
	if (set === 'phosphor') return svg(join(phosphorDir, weight, weight === 'regular' ? `${name}.svg` : `${name}-${weight}.svg`));
	if (set === 'brands') return svg(join(brandsDir, `${name}.svg`));
	// An app icon: fetched from jsDelivr (a copy of the Dashboard Icons repository). Never in the browser tests.
	if (process.env.GRO_TEST === '1') return null;
	const base = (dashboard as [string, string, string[]][]).find(([n]) => n === name)![1];
	const got = await fetchBytes(`https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/${base}/${name}.${base}`, 2 * 1024 * 1024);
	return got && got.status < 400 ? { type: base === 'svg' ? 'image/svg+xml' : 'image/png', body: got.body } : null;
}
