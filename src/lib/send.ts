// A POST or DELETE with nothing in it. SvelteKit 3 refuses one with no content type unless its Origin is gro's own,
// and over plain http it never is (adapter-node takes the address to be https). A JSON type passes, and another
// site cannot send one without the browser asking gro first, so the protection holds.
export const send = (url: string, method: 'POST' | 'DELETE') =>
	fetch(url, { method, headers: { 'content-type': 'application/json' } });
