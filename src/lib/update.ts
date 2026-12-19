// Check for update (owner, 2026-11-18): gro asks GitHub for its latest release (`/api/update`) and says whether a newer
// version is out. Pure.

/** gro's repository, where releases and their images are published. */
export const REPO = 'friction888/gro';

export type Release = { version: string; notes: string; url: string };

/** `v1.2.3` or `1.2.3` as three numbers; anything after them (`-beta`) is ignored. */
const parts = (v: string) => (v.replace(/^v/, '').match(/^(\d+)\.(\d+)\.(\d+)/)?.slice(1) ?? ['0', '0', '0']).map(Number);

/** Whether `latest` is a newer version than `current`. */
export function isNewer(latest: string, current: string): boolean {
	const [a, b] = [parts(latest), parts(current)];
	for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i]! > b[i]!;
	return false;
}

/** GitHub's latest-release answer read; null when it isn't one. */
export function readRelease(j: unknown): Release | null {
	const r = j as { tag_name?: unknown; body?: unknown; html_url?: unknown };
	if (typeof r?.tag_name !== 'string' || !parts(r.tag_name).some((n) => n > 0)) return null;
	const url = typeof r.html_url === 'string' && r.html_url.startsWith('https://github.com/') ? r.html_url : `https://github.com/${REPO}/releases`;
	return { version: r.tag_name.replace(/^v/, ''), notes: typeof r.body === 'string' ? r.body.trim().slice(0, 2000) : '', url };
}
