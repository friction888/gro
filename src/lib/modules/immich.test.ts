import { describe, expect, it } from 'vitest';
import { photoLink, pickAlbum, readPhotos, shuffled } from './immich';

describe('Immich', () => {
	it('finds the album by its name, whatever its case', () => {
		const albums = [{ id: 'a1', albumName: 'Summer 2026' }, { id: 'a2', albumName: 'Cats' }];
		expect(pickAlbum(albums, ' summer 2026 ')).toEqual({ id: 'a1', name: 'Summer 2026' });
		expect(pickAlbum(albums, 'Dogs')).toBeNull();
	});

	it('keeps photos, not videos or deleted ones, with when and where', () => {
		const assets = [
			{ id: 'p1', type: 'IMAGE', exifInfo: { dateTimeOriginal: '2026-07-01T12:00:00Z', city: 'Göteborg', country: 'Sweden' } },
			{ id: 'v1', type: 'VIDEO' },
			{ id: 'p2', type: 'IMAGE', isTrashed: true },
			{ id: 'p3', fileCreatedAt: '2026-08-02T08:00:00Z' }
		];
		expect(readPhotos(assets)).toEqual([
			{ id: 'p1', taken: '2026-07-01T12:00:00Z', place: 'Göteborg, Sweden' },
			{ id: 'p3', taken: '2026-08-02T08:00:00Z', place: '' }
		]);
	});

	it('shuffles without losing any, and opens a photo in Immich', () => {
		expect(shuffled([1, 2, 3, 4], () => 0).sort()).toEqual([1, 2, 3, 4]);
		expect(photoLink('http://box:2283/', 'p1')).toBe('http://box:2283/photos/p1');
	});
});
