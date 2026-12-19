import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

process.env.DATABASE_PATH = ':memory:'; // never the real gro.db
let r: typeof import('./route');
let conns: typeof import('../connections');
beforeAll(async () => {
	r = await import('./route');
	conns = await import('../connections');
});
afterEach(() => {
	vi.useRealTimers();
	delete process.env.GRO_TEST;
});

const status = (f: () => unknown) => {
	try {
		f();
	} catch (e) {
		return e as { status: number; body: { message: string } };
	}
};

describe('service routes', () => {
	it('connection: 404 under GRO_TEST, for another kind, or none', () => {
		const c = conns.saveConnection({ kind: 'pihole', url: 'http://pi' });
		expect(r.connection(c.id, 'pihole', 'Pi-hole').id).toBe(c.id);
		expect(r.connection(c.id, ['docker', 'pihole'], 'x').id).toBe(c.id);
		expect(status(() => r.connection(c.id, 'docker', 'Docker'))).toMatchObject({ status: 404, body: { message: 'Pick a Docker connection in Edit.' } });
		expect(status(() => r.connection(undefined, 'immich', 'Immich', 'an Immich'))?.body.message).toBe('Pick an Immich connection in Edit.');
		process.env.GRO_TEST = '1';
		expect(status(() => r.connection(c.id, 'pihole', 'Pi-hole'))).toMatchObject({ status: 404, body: { message: 'No Pi-hole (test)' } });
	});

	it('cache: kept for its time per key, read anew when not used or dropped', async () => {
		vi.useFakeTimers();
		const kept = r.cache<number>(10_000);
		let n = 0;
		const read = async () => ++n;
		expect(await kept.get('a', read)).toBe(1);
		expect(await kept.get('a', read)).toBe(1);
		expect(await kept.get('b', read)).toBe(2);
		vi.advanceTimersByTime(10_000);
		expect(await kept.get('a', read)).toBe(3);
		expect(await kept.get('a', read, false)).toBe(4);
		kept.drop('a');
		expect(await kept.get('a', read)).toBe(5);
	});

	it('answer: a failure is a 502 with the service words, else the fallback', async () => {
		expect(await r.answer('x', async () => 7)).toBe(7);
		await expect(r.answer('x', () => Promise.reject(new Error('refused')))).rejects.toMatchObject({ status: 502, body: { message: 'refused' } });
		await expect(r.answer('Docker did not answer.', () => Promise.reject('?'))).rejects.toMatchObject({ status: 502, body: { message: 'Docker did not answer.' } });
	});
});
