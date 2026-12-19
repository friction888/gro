import { describe, expect, it } from 'vitest';
import { login, readHealth, readNotes, readRecent, readStorage } from './nextcloud';

describe('Nextcloud', () => {
	it('reads the key as username and app password', () => {
		expect(login('alex:abcde-fghij')).toEqual({ user: 'alex', password: 'abcde-fghij' });
		expect(login('alex')).toBeNull();
		expect(login(':x')).toBeNull();
	});

	it('reads storage, with no total when unlimited', () => {
		expect(readStorage({ ocs: { data: { quota: { used: 412e9, total: 1e12, quota: 1e12 } } } })).toEqual({ used: 412e9, total: 1e12 });
		expect(readStorage({ ocs: { data: { quota: { used: 5, total: 900, quota: -3 } } } })).toEqual({ used: 5, total: null });
	});

	it('reads recent files newest first, linked by file id', () => {
		const xml = `<?xml version="1.0"?><d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
<d:response><d:href>/remote.php/dav/files/alex/Documents/Old%20notes.md</d:href><d:propstat><d:prop><d:displayname>Old notes.md</d:displayname><d:getlastmodified>Mon, 05 Oct 2026 10:00:00 GMT</d:getlastmodified><oc:fileid>12</oc:fileid></d:prop></d:propstat></d:response>
<d:response><d:href>/remote.php/dav/files/alex/Photos/cat.jpg</d:href><d:propstat><d:prop><d:displayname>cat.jpg</d:displayname><d:getlastmodified>Sat, 10 Oct 2026 10:00:00 GMT</d:getlastmodified><oc:fileid>99</oc:fileid></d:prop></d:propstat></d:response>
</d:multistatus>`;
		const files = readRecent(xml, 'https://cloud.example');
		expect(files.map((f) => [f.name, f.path, f.link])).toEqual([
			['cat.jpg', '/Photos/cat.jpg', 'https://cloud.example/f/99'],
			['Old notes.md', '/Documents/Old notes.md', 'https://cloud.example/f/12']
		]);
	});

	it('reads server health and notifications', () => {
		const h = readHealth({ ocs: { data: { nextcloud: { system: { version: '30.0.1', freespace: 5e11, apps: { num_updates_available: 2 } }, storage: { num_users: 3 } }, activeUsers: { last24hours: 2 } } } });
		expect(h).toEqual({ version: '30.0.1', freeSpace: 5e11, users: 3, activeDay: 2, updates: 2 });
		const n = readNotes({ ocs: { data: [
			{ notification_id: 1, app: 'files_sharing', subject: 'Anna shared a file', message: '', datetime: '2026-10-09T10:00:00+00:00', link: 'https://cloud.example/f/3' },
			{ notification_id: 2, app: 'updatenotification', subject: 'Update for Calendar', message: '', datetime: '2026-10-11T08:00:00+00:00', link: 'javascript:alert(1)' }
		] } });
		expect(n.map((x) => [x.subject, x.link])).toEqual([['Update for Calendar', ''], ['Anna shared a file', 'https://cloud.example/f/3']]);
	});
});
