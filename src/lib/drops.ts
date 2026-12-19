// LAN drop, the page's side (owner's calls, 2026-10-12; gro's side in src/lib/server/drops.ts): send text or a
// file, list and remove drops, shared by the tile (LanDrop.svelte) and the phone page (/drop).

import { send } from '#lib/send.js';

export type Drop = { id: string; kind: 'text' | 'file'; name: string; type: string; size: number; text: string | null; source: 'desktop' | 'phone'; created: number; expires: number };
export const MAX_FILE = 200 * 1024 * 1024;

export async function listDrops(): Promise<{ drops: Drop[]; phone: string[] }> {
	const res = await fetch('/api/drops');
	if (!res.ok) throw new Error('gro could not be reached.');
	return res.json();
}

export async function sendText(text: string, source: Drop['source'], keep: number) {
	const res = await fetch('/api/drops', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, source, keep }) });
	if (!res.ok) throw new Error((await res.json().catch(() => null))?.message ?? 'It could not be sent.');
}

/** A file, with how far it has got (0 to 1) for the progress bar. */
export function sendFile(file: File, source: Drop['source'], keep: number, progress: (done: number) => void): Promise<void> {
	if (file.size > MAX_FILE) return Promise.reject(new Error('That file is bigger than 200 MB.'));
	const q = new URLSearchParams({ name: file.name, type: file.type, source, keep: String(keep) });
	return new Promise((ok, fail) => {
		const x = new XMLHttpRequest();
		x.open('POST', `/api/drops?${q}`);
		// As bytes: a text/plain body would look like a form posted from another site, which SvelteKit refuses. The
		// real type travels in `q`.
		x.setRequestHeader('content-type', 'application/octet-stream');
		x.upload.onprogress = (e) => e.lengthComputable && progress(e.loaded / e.total);
		x.onload = () => {
			if (x.status < 300) return ok();
			let message = '';
			try {
				message = JSON.parse(x.responseText).message;
			} catch {
				// not gro's own answer
			}
			fail(new Error(message || 'It could not be sent.'));
		};
		x.onerror = () => fail(new Error('gro could not be reached.'));
		x.send(file);
	});
}

export const removeDrop = (id: string) => send(`/api/drops/${id}`, 'DELETE');

/** "gone in 5 h", "gone in 20 min". */
export function left(expires: number, now: number) {
	const min = Math.max(0, Math.round((expires - now) / 60_000));
	return min >= 90 ? `gone in ${Math.round(min / 60)} h` : `gone in ${Math.max(1, min)} min`;
}

/** The address a phone opens: this page's own, unless it is this computer only (localhost), then gro's address on
 * the home network; or the owner's own, set in Edit. */
export function phoneUrl(own: string, phone: string[], here: Location = location) {
	if (own.trim()) return own.trim().replace(/\/+$/, '') + '/drop';
	const local = /^(localhost|127\.|\[::1\])/.test(here.hostname);
	return `${local && phone[0] ? phone[0] : here.origin}/drop`;
}
