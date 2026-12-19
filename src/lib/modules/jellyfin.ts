// Jellyfin (owner, 2026-10-26; from Homarr's list): what plays now and what was added last, read on gro's server
// (src/lib/server/services/jellyfin.ts) from the owner's Jellyfin with an API key. Jellyfin's answers read here. Pure.

/** Something playing now: on whose device, how far in (0 to 1), paused or not; `image`: the item whose poster shows
 * (an episode's series). */
export type Playing = { id: string; title: string; detail: string; user: string; device: string; progress: number; paused: boolean; image: string };
/** Something added lately: a movie, or a series with its new episodes put together. */
export type Added = { id: string; title: string; detail: string; image: string };
export type JellyfinInfo = { server: string; serverId: string; base: string; playing: Playing[]; latest: Added[] };

import { str } from '#lib/modules/str.js';
const pad = (n: unknown) => String(Number(n) || 0).padStart(2, '0');

/** "S01E04 · The Name" for an episode, the year for a movie, else nothing. */
function detailOf(item: any): string {
	if (item?.Type === 'Episode') return `S${pad(item.ParentIndexNumber)}E${pad(item.IndexNumber)}${item.Name ? ` · ${item.Name}` : ''}`;
	return item?.ProductionYear ? String(item.ProductionYear) : '';
}

/** Jellyfin's sessions: only those playing something, a series' episode under the series' name. */
export function readSessions(json: unknown): Playing[] {
	return (Array.isArray(json) ? json : [])
		.filter((s: any) => s?.NowPlayingItem?.Id)
		.map((s: any): Playing => {
			const item = s.NowPlayingItem;
			const length = Number(item.RunTimeTicks) || 0;
			const at = Number(s.PlayState?.PositionTicks) || 0;
			return {
				id: str(item.Id),
				title: str(item.SeriesName) || str(item.Name),
				detail: detailOf(item),
				user: str(s.UserName),
				device: str(s.DeviceName) || str(s.Client),
				progress: length ? Math.min(1, Math.max(0, at / length)) : 0,
				paused: !!s.PlayState?.IsPaused,
				image: item.Type === 'Episode' ? str(item.SeriesId) || str(item.Id) : str(item.Id)
			};
		});
}

/** Jellyfin's latest added (episodes of one series already put together by Jellyfin): newest first. */
export function readLatest(json: unknown): Added[] {
	return (Array.isArray(json) ? json : [])
		.filter((i: any) => i?.Id && i?.Name)
		.map((i: any): Added => {
			const episode = i.Type === 'Episode';
			const many = Number(i.ChildCount) || 0;
			return {
				id: episode ? str(i.SeriesId) || str(i.Id) : str(i.Id),
				title: episode ? str(i.SeriesName) || str(i.Name) : str(i.Name),
				detail: i.Type === 'Series' ? (many > 1 ? `${many} new episodes` : 'New episode') : detailOf(i),
				image: episode ? str(i.SeriesId) || str(i.Id) : str(i.Id)
			};
		});
}

/** Where an item opens in Jellyfin's own web app. */
export const itemLink = (base: string, id: string, serverId = '') => `${base.replace(/\/+$/, '')}/web/#/details?id=${encodeURIComponent(id)}${serverId ? `&serverId=${encodeURIComponent(serverId)}` : ''}`;
