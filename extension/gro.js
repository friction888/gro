// Talking to gro. A copy downloaded from gro's Settings has gro's address written in; the one from
// Firefox's add-on site has none and asks for it once (the popup), kept in the browser's storage.
const WRITTEN = '__GRO__';

/** gro's address, as the owner typed it or as written in; '' when not set yet. */
export async function groAddress() {
	const { gro } = await chrome.storage.local.get('gro');
	return gro || (WRITTEN.startsWith('http') ? WRITTEN : '');
}

/** Keep gro's address (an origin, like http://homeserver:4760) and ask the browser to let the extension reach it.
 *  Called straight from a click: the browser allows the question only then. */
export function setGroAddress(origin) {
	const asked = chrome.permissions.request({ origins: [origin + '/*'] });
	chrome.storage.local.set({ gro: origin });
	return asked;
}

async function gro() {
	const at = await groAddress();
	if (!at) throw new Error('No address for gro yet.');
	return at;
}

/** Where a bookmark can go: the dashboard and every folder, folders inside folders after theirs. */
export async function places() {
	const r = await fetch((await gro()) + '/api/places');
	if (!r.ok) throw new Error('gro answered ' + r.status);
	return r.json();
}

/** Save a page to the dashboard or a folder (`path`). Returns what it was saved as; throws with gro's reason. */
export async function save(url, title, path) {
	const r = await fetch((await gro()) + '/api/bookmark', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ url, title, path })
	});
	const answer = await r.json().catch(() => ({}));
	if (!r.ok) throw new Error(answer.message || 'gro could not save it.');
	return answer.saved;
}
