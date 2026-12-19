// gro's latest release on GitHub (src/lib/update.ts), for Settings → About's Check for update. `{ release: null }`
// when there is none yet. Asked again at most once an hour. Never the internet in browser tests (they stub this route).
import { error, json } from '@sveltejs/kit';
import { readRelease, REPO, type Release } from '#lib/update.js';

let kept: { at: number; release: Release | null } | null = null;

export async function GET() {
	if (process.env.GRO_TEST === '1') error(404, 'No update check (test)');
	if (kept && Date.now() - kept.at < 3600_000) return json({ release: kept.release });
	try {
		const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { signal: AbortSignal.timeout(8000), headers: { accept: 'application/vnd.github+json', 'user-agent': 'gro-dashboard' } });
		if (res.status !== 404 && !res.ok) throw new Error(`GitHub answered ${res.status}`);
		kept = { at: Date.now(), release: res.ok ? readRelease(await res.json()) : null };
		return json({ release: kept.release });
	} catch (e) {
		error(502, e instanceof Error ? e.message : 'GitHub could not be reached.');
	}
}
