// Bookmark icons (owner's call): Simple Icons first (about 3,300 brand logos, free for any use, one colour
// so they can take the palette's colours), then the site's own icon, then the letter gro draws today.
// Pure TypeScript: gro's server does the fetching (src/lib/server/icons.ts).

/** The site a bookmark points at, without www: "https://kit.svelte.dev/docs" → "kit.svelte.dev". */
export function siteOf(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
	} catch {
		return '';
	}
}

/**
 * Names to try at Simple Icons, best first: the second-level name, then the whole host without dots.
 * "kit.svelte.dev" → svelte, kitsveltedev; "github.com" → github; "news.ycombinator.com" → ycombinator.
 */
export function brandNames(site: string): string[] {
	const parts = site.split('.').filter(Boolean);
	if (!parts.length) return [];
	// Two-part endings like .co.uk: the name is one step further left.
	const endsShort = parts.length > 2 && parts.at(-2)!.length <= 3 && parts.at(-1)!.length <= 3;
	const name = parts[parts.length - (endsShort ? 3 : 2)] ?? parts[0]!;
	return [...new Set([name, parts.join('')].filter((n) => /^[a-z0-9]+$/.test(n)))];
}

/** Where Simple Icons serves one logo, in `colour` (a hex colour without the #). */
export const simpleIconUrl = (name: string, colour: string) => `https://cdn.simpleicons.org/${name}/${colour.replace('#', '')}`;

/** Sites already asked about, so ten bookmarks on one site cost one question (browser side). */
const asked = new Map<string, Promise<string | null>>();

/**
 * Where a bookmark's icon is, or null when that site has none. Asked once per site and colour; gro's server
 * has the picture itself (/api/icon).
 */
export function iconUrl(site: string, colour: string, dark: boolean): Promise<string | null> {
	const url = `/api/icon?site=${encodeURIComponent(site)}&colour=${colour.replace('#', '')}${dark ? '&dark=1' : ''}`;
	let known = asked.get(url);
	if (!known) {
		// A plain GET, not HEAD: the browser keeps it a day, so the <img> after it and every new tab reuse it
		// (speed review, 2026-11-22).
		known = fetch(url)
			.then((r) => (r.ok ? url : null))
			.catch(() => null);
		asked.set(url, known);
	}
	return known;
}

export type PageIcon = { href: string; size: number; dark: boolean };

/**
 * The icons a page declares (`<link rel="icon">`), best first: bigger is better, and an icon marked for dark
 * backgrounds is kept separately so the right one can be picked per palette.
 */
export function iconsInPage(html: string, pageUrl: string): PageIcon[] {
	const links = html.slice(0, 200_000).match(/<link\b[^>]*>/gi) ?? [];
	const out: PageIcon[] = [];
	for (const tag of links) {
		const attr = (name: string) => tag.match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))?.slice(2).find(Boolean) ?? '';
		const rel = attr('rel').toLowerCase();
		if (!/\b(icon|apple-touch-icon|shortcut icon|mask-icon)\b/.test(rel)) continue;
		const href = attr('href');
		if (!href) continue;
		const sizes = attr('sizes').toLowerCase();
		const size = sizes === 'any' ? 1000 : Math.max(0, ...(sizes.match(/\d+/g) ?? ['0']).map(Number));
		const media = attr('media').toLowerCase();
		if (/prefers-color-scheme:\s*light/.test(media)) out.push({ href: full(href, pageUrl), size, dark: false });
		else out.push({ href: full(href, pageUrl), size: rel.includes('apple') ? Math.max(size, 180) : size, dark: /prefers-color-scheme:\s*dark/.test(media) });
	}
	return out.sort((a, b) => b.size - a.size);
}

/** An icon address made absolute against the page it was found on. */
function full(href: string, pageUrl: string): string {
	try {
		return new URL(href, pageUrl).href;
	} catch {
		return '';
	}
}

/** The icon to use on a tile: one marked for dark backgrounds when the tile is dark, else the biggest. */
export function pickIcon(icons: PageIcon[], tileIsDark: boolean): string | null {
	const wanted = icons.filter((i) => i.dark === tileIsDark);
	return (wanted[0] ?? icons[0])?.href ?? null;
}
