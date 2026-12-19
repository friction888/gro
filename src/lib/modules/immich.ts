// Immich (owner, 2026-10-26; from Homarr's list): photos from an album (or at random from the whole library) slowly
// changing in a tile, read on gro's server (src/lib/server/services/immich.ts) with an API key. Immich's answers read
// here. Pure.

/** A photo: its id, when it was taken (ISO), and where, when Immich knows. */
export type Photo = { id: string; taken: string; place: string };
export type ImmichInfo = { base: string; album: string; photos: Photo[] };

import { str } from '#lib/modules/str.js';

/** The album whose name is `name` (case and spaces not minding), or null. */
export function pickAlbum(albums: unknown, name: string): { id: string; name: string } | null {
	const want = name.trim().toLowerCase();
	const a = (Array.isArray(albums) ? albums : []).find((x: any) => str(x?.albumName).trim().toLowerCase() === want);
	return a ? { id: str(a.id), name: str(a.albumName) } : null;
}

/** Immich's assets (an album's, or a random handful): photos only, not videos. */
export function readPhotos(assets: unknown): Photo[] {
	return (Array.isArray(assets) ? assets : [])
		.filter((a: any) => a?.id && (a.type ?? 'IMAGE') === 'IMAGE' && !a.isTrashed)
		.map((a: any): Photo => ({
			id: str(a.id),
			taken: str(a.exifInfo?.dateTimeOriginal) || str(a.fileCreatedAt) || str(a.localDateTime),
			place: [str(a.exifInfo?.city), str(a.exifInfo?.country)].filter(Boolean).join(', ')
		}));
}

/** The next photo to show: the one after `at`, round and round; `shuffle` for a random order (`rand` for tests). */
export function shuffled<T>(list: T[], rand = Math.random): T[] {
	const a = [...list];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[a[i], a[j]] = [a[j]!, a[i]!];
	}
	return a;
}

/** Where a photo opens in Immich's own web app. */
export const photoLink = (base: string, id: string) => `${base.replace(/\/+$/, '')}/photos/${encodeURIComponent(id)}`;
