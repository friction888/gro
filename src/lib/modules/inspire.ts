// Inspiration (owner, 2026-10-29): a picture a day, with its main colours worked out on the page. Pictures (owner:
// "more graphical"): Graphic design and Old graphic design (two big Are.na channels, designers' boards), the owner's
// own Are.na channel, or Wikimedia Commons' Picture of the Day; all free, no key, through gro's server. Here:
// where to ask, which picture a day (or a Reload) gets, and the answers read. Pure, tested.

export type Source = 'design' | 'old' | 'photo' | 'own';
/** The two Are.na channels offered (looked up 2026-10-29: about 11,000 and 700 blocks). */
export const CHANNELS: Record<'design' | 'old', string> = { design: 'graphic-design-rvbh_juj1ds', old: 'old-graphic-design' };

/** An Are.na channel's slug from its address (are.na/someone/a-channel) or the slug itself. */
export function arenaSlug(input: unknown): string {
	const s = String(input ?? '').trim();
	const m = s.match(/are\.na\/[^/?#]+\/([^/?#]+)/);
	const slug = m ? m[1]! : s;
	return /^[a-z0-9_-]+$/i.test(slug) ? slug : '';
}
/** How many blocks a channel holds (ask once a day), and ten of them from a place in it. */
export const arenaChannelUrl = (slug: string) => `https://api.are.na/v2/channels/${slug}?per=0`;
export const arenaPageUrl = (slug: string, index: number) => `https://api.are.na/v2/channels/${slug}/contents?per=10&page=${Math.floor(index / 10) + 1}`;
export const arenaLength = (answer: unknown) => Math.max(0, Number((answer as any)?.length) || 0);

/** A name worth showing: a file's name (image-1440.jpg) is not one. */
const named = (s: unknown) => {
	const w = words(s);
	return /\.(jpe?g|png|gif|webp|avif)$/i.test(w) ? '' : w;
};

/** The first picture in a page of blocks, from the one at `index` on (some blocks are words or links). */
export function readArena(answer: unknown, index = 0): Potd | null {
	const blocks: any[] = (answer as any)?.contents ?? [];
	const from = index % 10;
	const b = [...blocks.slice(from), ...blocks.slice(0, from)].find((x) => x?.image?.display?.url || x?.image?.large?.url);
	if (!b) return null;
	return {
		src: b.image.large?.url || b.image.display.url,
		page: `https://www.are.na/block/${b.id}`,
		title: named(b.title || b.generated_title),
		artist: named(b.source?.provider?.name).replace(/^https?:\/\/(www\.)?/, ''),
		licence: 'via Are.na'
	};
}

/** Which picture: a number from 0 to 1, the same all day (from the day's name), or a Reload's for the rest of it. */
export function seedFor(pick: unknown, now: number): number {
	try {
		const p = JSON.parse(String(pick ?? ''));
		if (p?.on === utcDay(now) && typeof p.seed === 'number' && p.seed >= 0 && p.seed < 1) return p.seed;
	} catch {}
	let h = 2166136261;
	for (const c of utcDay(now)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
	return (h >>> 0) / 2 ** 32;
}

/** A day's picture (by UTC, as Commons names its days), up to 1600 px wide, with its credits. */
export function potdUrl(day: string): string {
	return `https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&generator=images&titles=Template:Potd/${day}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1600`;
}

/** A day's name as Commons uses it, 'YYYY-MM-DD' (UTC). */
export const utcDay = (at: number) => new Date(at).toISOString().slice(0, 10);

/** Another day's picture (Reload): any day from 2010 up to yesterday. `r`: a random number, 0 to 1. */
export function randomDay(now: number, r = Math.random()): string {
	const first = Date.UTC(2010, 0, 1);
	const days = Math.floor((now - first) / 86_400_000) - 1;
	return utcDay(first + Math.floor(r * days) * 86_400_000);
}

/** The Photo of the day to show: today's, or after a Reload a day picked by its seed, for the rest of the day. */
export function dayShown(pick: unknown, now: number): string {
	try {
		const p = JSON.parse(String(pick ?? ''));
		if (p?.on === utcDay(now) && typeof p.seed === 'number') return randomDay(now, p.seed);
	} catch {}
	return utcDay(now);
}

/** Words only: a credit or description from Commons comes as a little HTML. */
export const words = (html: unknown) =>
	String(html ?? '')
		.replace(/<[^>]*>/g, ' ')
		.replace(/&amp;/g, '&')
		.replace(/&quot;/g, '"')
		.replace(/&#0?39;/g, "'")
		.replace(/&nbsp;/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

export type Potd = { src: string; page: string; title: string; artist: string; licence: string };

/** The picture from the answer, or null when the day has none (yet). */
export function readPotd(answer: unknown): Potd | null {
	const pages: any[] = (answer as any)?.query?.pages ?? [];
	const page = pages.find((p) => p?.imageinfo?.[0]?.thumburl || p?.imageinfo?.[0]?.url);
	if (!page) return null;
	const info = page.imageinfo[0];
	const meta = info.extmetadata ?? {};
	return {
		src: info.thumburl || info.url,
		page: info.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title ?? '')}`,
		title: words(meta.ObjectName?.value) || String(page.title ?? '').replace(/^File:/, '').replace(/\.[a-z]+$/i, ''),
		artist: words(meta.Artist?.value),
		licence: words(meta.LicenseShortName?.value)
	};
}
