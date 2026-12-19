import { error } from '@sveltejs/kit';
import { getConnection, type Connection } from '#lib/server/connections.js';

// The steps every service route (/api/pihole, /api/docker…) shares.

// The owner's connection with this id, if it is one of these kinds. Under GRO_TEST every service route answers 404:
// the browser tests stub them. `pick` is how the Edit hint names it ("a Pi-hole").
export function connection(id: unknown, kinds: string | string[], name: string, pick = `a ${name}`): Connection {
	if (process.env.GRO_TEST === '1') error(404, `No ${name} (test)`);
	const c = getConnection(String(id ?? ''));
	if (!c || !([] as string[]).concat(kinds).includes(c.kind)) error(404, `Pick ${pick} connection in Edit.`);
	return c;
}

// Answers kept `ms` milliseconds per key, so a few tiles or tabs cost one request. `use` false reads anew.
export function cache<T>(ms: number) {
	const kept = new Map<string, { at: number; value: T }>();
	return {
		async get(key: string, read: () => Promise<T>, use = true): Promise<T> {
			const hit = kept.get(key);
			if (use && hit && Date.now() - hit.at < ms) return hit.value;
			const value = await read();
			kept.set(key, { at: Date.now(), value });
			return value;
		},
		drop(key: string) {
			kept.delete(key);
		}
	};
}

// The service's own words when it fails, as a 502; `failed` when it gave none.
export async function answer<T>(failed: string, work: () => Promise<T>): Promise<T> {
	try {
		return await work();
	} catch (e) {
		error(502, e instanceof Error ? e.message : failed);
	}
}
