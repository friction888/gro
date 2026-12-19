// Spotify (owner's calls, 2026-10-16; Spotify.svelte, gro's side in src/lib/server/spotify.ts): what is playing on the
// owner's Spotify (on any device), play/pause, previous and next, the device's volume, and the last 10 playlists or
// albums played from, a click playing one again. Spotify's Web API, through gro's server; the owner's own app on
// Spotify's developer site (its Client ID in Settings → Connections) and one login (PKCE: no secret). Controls need
// Spotify Premium. Pure.

export type NowPlaying = {
	playing: boolean;
	title: string;
	artists: string;
	album: string;
	cover: string;
	/** ms */
	progress: number;
	duration: number;
	device: string;
	/** 0–100, or null when the device cannot be turned up or down from here. */
	volume: number | null;
	/** Spotify's address of the song, for "open in Spotify". */
	url: string;
};
export type Recent = { uri: string; kind: 'playlist' | 'album' | 'artist'; id: string; name: string; image: string };

/** What gro asks to see and do: what plays and on which device, change it, and what was played lately. */
export const SCOPES = ['user-read-playback-state', 'user-modify-playback-state', 'user-read-currently-playing', 'user-read-recently-played', 'playlist-read-private'];
export const RECENT = 10;

/** Spotify sends the login back only to https, or to http on 127.0.0.1 ("localhost" is refused): gro's own address
 * made into that, or '' when gro is reached over plain http on another address (then the owner pastes it instead). */
export function redirectFor(origin: string): string {
	let u: URL;
	try {
		u = new URL(origin);
	} catch {
		return '';
	}
	if (u.hostname === 'localhost') u.hostname = '127.0.0.1';
	if (u.protocol === 'https:' || u.hostname === '127.0.0.1' || u.hostname === '[::1]') return `${u.origin}/api/spotify/callback`;
	return '';
}
/** When gro cannot take the login back itself: Spotify sends it to this address, where nothing answers; the owner
 * copies that page's address into gro. */
export const PASTE_REDIRECT = 'http://127.0.0.1:8888/callback';

export const authorizeUrl = (clientId: string, redirect: string, challenge: string, state: string) =>
	`https://accounts.spotify.com/authorize?${new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: redirect, code_challenge_method: 'S256', code_challenge: challenge, state, scope: SCOPES.join(' ') })}`;

/** The code and state from the address Spotify sent the owner to, pasted whole. */
export function readPasted(text: string): { code: string; state: string } | null {
	try {
		const q = new URL(text.trim()).searchParams;
		const [code, state] = [q.get('code') ?? '', q.get('state') ?? ''];
		return code && state ? { code, state } : null;
	} catch {
		return null;
	}
}

import { str } from '#lib/modules/str.js';
/** The smallest picture at least `px` wide, else the largest. */
export function picture(images: unknown, px = 300): string {
	const list = (Array.isArray(images) ? images : []).filter((i: any) => str(i?.url)) as { url: string; width?: number }[];
	const sorted = [...list].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
	return (sorted.find((i) => (i.width ?? 0) >= px) ?? sorted.at(-1))?.url ?? '';
}

/** GET /me/player (null when nothing is playing anywhere: Spotify answers 204). A podcast episode counts too. */
export function readPlayback(json: any): NowPlaying | null {
	const item = json?.item;
	if (!item) return null;
	const show = item.type === 'episode';
	return {
		playing: !!json.is_playing,
		title: str(item.name),
		artists: show ? str(item.show?.name) : (Array.isArray(item.artists) ? item.artists : []).map((a: any) => str(a?.name)).filter(Boolean).join(', '),
		album: show ? '' : str(item.album?.name),
		cover: picture(show ? item.images : item.album?.images),
		progress: Number(json.progress_ms) || 0,
		duration: Number(item.duration_ms) || 0,
		device: str(json.device?.name),
		volume: json.device?.supports_volume === false || typeof json.device?.volume_percent !== 'number' ? null : json.device.volume_percent,
		url: str(item.external_urls?.spotify)
	};
}

/** GET /me/player/recently-played: the playlists, albums and artists played from, newest first, each once. */
export function recentContexts(json: any, n = RECENT): Pick<Recent, 'uri' | 'kind' | 'id'>[] {
	const out: Pick<Recent, 'uri' | 'kind' | 'id'>[] = [];
	for (const it of Array.isArray(json?.items) ? json.items : []) {
		const m = /^spotify:(playlist|album|artist):([A-Za-z0-9]+)$/.exec(str(it?.context?.uri));
		if (!m || out.some((o) => o.uri === m[0])) continue;
		out.push({ uri: m[0], kind: m[1] as Recent['kind'], id: m[2]! });
		if (out.length >= n) break;
	}
	return out;
}

/** "1:05", "12:40". */
export const clock = (ms: number) => {
	const s = Math.max(0, Math.floor(ms / 1000));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** A cover through gro, only from Spotify's picture hosts. */
export const SPOTIFY_PICTURES = /^https:\/\/([a-z0-9-]+\.)?(scdn\.co|spotifycdn\.com)\//;
export const coverUrl = (src: string) => (SPOTIFY_PICTURES.test(src) ? `/api/spotify?img=${encodeURIComponent(src)}` : '');
