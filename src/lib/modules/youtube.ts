// YouTube (owner's calls, 2026-10-14; YouTube.svelte, YouTubeField.svelte, gro's side in src/lib/server/youtube.ts):
// the newest videos from the owner's channels, Shorts and live streams left out. Each channel's videos come from
// its free feed of long videos only (playlist UULF…, the channel id's "UC" swapped), no account or key. Channels
// are found by name, @handle or link from YouTube's own pages. Pure.

export type Channel = { id: string; name: string; handle?: string; avatar?: string };
export type Video = { id: string; title: string; channel: string; time: number };

export const REFRESH = 30 * 60 * 1000; // ms
export const MAX_VIDEOS = 30;
/** Hidden videos kept: the oldest go first (they have long left the channels' feeds by then). */
export const MAX_HIDDEN = 500;

const isId = (s: unknown): s is string => typeof s === 'string' && /^UC[\w-]{22}$/.test(s);
export const isVideoId = (s: unknown): s is string => typeof s === 'string' && /^[\w-]{11}$/.test(s);

export function readChannels(raw: unknown): Channel[] {
	try {
		const list = JSON.parse(String(raw || '[]'));
		return Array.isArray(list) ? list.filter((c) => isId(c?.id)).map((c) => ({ ...c, name: String(c.name || c.id) })) : [];
	} catch {
		return [];
	}
}
export function readHidden(raw: unknown): string[] {
	try {
		const list = JSON.parse(String(raw || '[]'));
		return Array.isArray(list) ? list.filter(isVideoId) : [];
	} catch {
		return [];
	}
}
/** The hidden list with one more, the newest last. */
export const hide = (hidden: string[], id: string) => [...hidden.filter((h) => h !== id), id].slice(-MAX_HIDDEN);

/** A channel's long videos only: no Shorts, no live streams. */
export const feedUrl = (id: string) => `https://www.youtube.com/feeds/videos.xml?playlist_id=UULF${id.slice(2)}`;
export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
/** The player, from `start` seconds; it reports where it is (`enablejsapi`), so it can carry on big or small. */
/** YouTube's own buttons hidden (`controls=0`): gro draws its bar under the video, laid out as youtube.com's
 * (owner, 2026-11-24; the embed had volume top right and fullscreen above the timeline). */
export const embedUrl = (id: string, start = 0, origin = '') =>
	`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&controls=0&iv_load_policy=3&enablejsapi=1${start ? `&start=${Math.floor(start)}` : ''}${origin ? `&origin=${encodeURIComponent(origin)}` : ''}`;

const decode = (s: string) =>
	s.replace(/&(amp|lt|gt|quot|apos|#39|#x27);/g, (_, e: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", '#x27': "'" })[e] ?? '');

/** The videos in a channel's feed. */
export function readVideos(xml: string, channel: string): Video[] {
	return (xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? []).flatMap((x) => {
		const id = x.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1];
		const title = decode(x.match(/<title>([^<]*)<\/title>/)?.[1] ?? '').trim();
		const time = Date.parse(x.match(/<published>([^<]+)<\/published>/)?.[1] ?? '');
		return isVideoId(id) && title ? [{ id, title, channel, time: Number.isNaN(time) ? 0 : time }] : [];
	});
}

/** Every channel's videos together, newest first, without hidden ones or repeats, at most `max`. */
export function merge(lists: Video[][], hidden: string[], max = MAX_VIDEOS): Video[] {
	const gone = new Set(hidden);
	const seen = new Set<string>();
	return lists
		.flat()
		.filter((v) => !gone.has(v.id) && !seen.has(v.id) && seen.add(v.id))
		.sort((a, b) => b.time - a.time)
		.slice(0, max);
}

/** What was typed, as a page to read: a channel's own page (a link, an @handle, a channel id) or a search. */
export function channelPage(typed: string): string {
	const s = typed.trim();
	if (/^UC[\w-]{22}$/.test(s)) return `https://www.youtube.com/channel/${s}`;
	if (/^@[\w.-]+$/.test(s)) return `https://www.youtube.com/${s}`;
	const link = s.match(/^(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/((?:@[\w.-]+)|(?:channel\/UC[\w-]{22})|(?:c\/[\w.-]+)|(?:user\/[\w.-]+))/i);
	if (link) return `https://www.youtube.com/${link[1]}`;
	return `https://www.youtube.com/results?search_query=${encodeURIComponent(s)}&sp=EgIQAg%253D%253D`; // channels only
}

/** The channel a channel page is about. */
export function readChannelPage(html: string): Channel[] {
	const id = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/)?.[1];
	const name = decode(html.match(/<meta property="og:title" content="([^"]*)"/)?.[1] ?? '');
	const avatar = html.match(/<meta property="og:image" content="(https:\/\/yt3\.[\w.]+\/[^"]+)"/)?.[1];
	const handle = html.match(/"canonicalBaseUrl":"\/(@[\w.-]+)"/)?.[1];
	return id ? [{ id, name: name || id, ...(handle && { handle }), ...(avatar && { avatar }) }] : [];
}

/** The channels on a search page (YouTube puts the @handle where the subscribers were). */
export function readSearch(html: string, max = 6): Channel[] {
	const raw = html.match(/var ytInitialData = (\{.*?\});<\/script>/s)?.[1];
	if (!raw) return [];
	let data: unknown;
	try {
		data = JSON.parse(raw);
	} catch {
		return [];
	}
	const found: Channel[] = [];
	(function walk(o: unknown) {
		if (!o || typeof o !== 'object' || found.length >= max) return;
		const c = (o as { channelRenderer?: Record<string, any> }).channelRenderer;
		if (c) {
			if (isId(c.channelId)) {
				const thumb = c.thumbnail?.thumbnails?.at(-1)?.url as string | undefined;
				const handle = String(c.navigationEndpoint?.browseEndpoint?.canonicalBaseUrl ?? '').replace(/^\//, '');
				found.push({ id: c.channelId, name: String(c.title?.simpleText ?? c.channelId), ...(handle.startsWith('@') && { handle }), ...(thumb && { avatar: thumb.startsWith('//') ? `https:${thumb}` : thumb }) });
			}
			return;
		}
		for (const v of Object.values(o)) walk(v);
	})(data);
	return found;
}

/** A channel picture's address, allowed only from YouTube's own picture servers. */
export const isAvatar = (url: string) => /^https:\/\/yt3\.(ggpht|googleusercontent)\.com\//.test(url);

/** A video's length from its watch page ("lengthSeconds":"634"), in seconds; null if the page has none. */
export function readLength(html: string): number | null {
	const m = html.match(/"lengthSeconds":"(\d+)"/);
	return m ? Number(m[1]) : null;
}

/** A length as YouTube writes it on a thumbnail: "4:05", "12:34", "1:02:03"; '' for none (or a live stream's 0). */
export function lengthText(s: number | null | undefined): string {
	if (!s) return '';
	const [h, m, sec] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
	const two = (n: number) => String(n).padStart(2, '0');
	return h ? `${h}:${two(m)}:${two(sec)}` : `${m}:${two(sec)}`;
}
