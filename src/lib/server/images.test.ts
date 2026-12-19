import { beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_PATH = ':memory:'; // never the real gro.db
process.env.GRO_TEST = '1'; // the tests' small starting dashboard, no pictures of its own
let d: typeof import('./dashboards');
let s: typeof import('./snapshots');
let b: typeof import('./backup');
let im: typeof import('./images');
beforeAll(async () => {
	d = await import('./dashboards');
	s = await import('./snapshots');
	b = await import('./backup');
	im = await import('./images');
});

describe('board pictures', () => {
	it('are kept apart, cleared out once nothing mentions them, and travel in the export file', () => {
		const used = im.putImage('image/webp', Buffer.from([1, 2, 3]));
		const inSnapshot = im.putImage('image/webp', Buffer.from([4]));
		const unused = im.putImage('image/webp', Buffer.from([5]));
		const dash = d.loadDashboard();
		d.saveDashboard({ ...dash, name: `uses /api/images/${used}` });
		s.createSnapshot({ ...dash, name: `older, uses /api/images/${inSnapshot}` }, 'Old');
		expect(im.sweepImages()).toBe(1); // only the one nothing mentions
		expect(im.getImage(unused)).toBeUndefined();
		expect([...im.getImage(used)!.data]).toEqual([1, 2, 3]);
		expect(im.getImage(inSnapshot)).toBeDefined(); // a snapshot can bring that board back

		const file = JSON.parse(JSON.stringify(b.exportAll()));
		expect(file.images.map((i: { id: string }) => i.id).sort()).toEqual([used, inSnapshot].sort());
		b.importAll({ ...file, images: [...file.images, { id: 'new-one', type: 'image/png', data: Buffer.from([9]).toString('base64') }] });
		expect([...im.getImage('new-one')!.data]).toEqual([9]);
	});
});

describe('pictures taken out of the dashboard', () => {
	const pic = `data:image/webp;base64,${Buffer.alloc(2000, 7).toString('base64')}`;
	it('moves big ones into the store, the same picture once, also inside module code; small ones stay', () => {
		const tiny = 'data:image/png;base64,iVBORw0KGgo=';
		const lifted = im.liftPictures({ a: pic, b: { c: `<img src="${pic}">` }, d: tiny });
		expect(lifted.a).toMatch(/^\/api\/images\/[0-9a-f]{32}$/);
		expect(lifted.b.c).toBe(`<img src="${lifted.a}">`); // the same picture, the same address
		expect(lifted.d).toBe(tiny);
		expect(im.getImage(lifted.a.split('/').pop()!)!.type).toBe('image/webp');
	});
	it('on save and snapshot, and in what was stored before', () => {
		const dash = d.loadDashboard();
		const withPic = structuredClone(dash);
		(withPic.modules[1]!.config as { simple: { values: Record<string, unknown> } }).simple.values.iconPicture = pic; // a bookmark's own picture
		const saved = d.saveDashboard(withPic);
		expect(JSON.stringify(saved)).not.toContain('data:image');
		expect(JSON.stringify(d.loadDashboard())).toContain('/api/images/');
		const info = s.createSnapshot({ ...dash, name: pic }, 'With a picture');
		expect(JSON.stringify(s.listSnapshots().find((x) => x.id === info.id))).not.toContain('data:image');
		expect(im.liftStored()).toBe(0); // nothing left inside
	});
});
