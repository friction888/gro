// GitHub, gro's side (owner, 2026-11-02; rules in src/lib/modules/github.ts): your repos, notifications and the
// activity on repos you watch, with a personal access token (a connection of kind `github`). Look only.
import { serviceFetch, type Connection } from '#lib/server/connections.js';
import { countPrs, readActivity, readBuild, readNotes, readRepos, type Build, type GitHubInfo } from '#lib/modules/github.js';

async function ask(c: Connection, path: string): Promise<any> {
	const res = await serviceFetch(`https://api.github.com${path}`, { headers: { authorization: `Bearer ${c.secret}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'gro' } }).catch(() => {
		throw new Error('GitHub did not answer.');
	});
	if (res.status === 401) throw new Error('GitHub did not accept the token.');
	if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') throw new Error('Too many questions to GitHub this hour; it answers again soon.');
	if (!res.ok) throw Object.assign(new Error(`GitHub answered ${res.status}.`), { status: res.status });
	return res.json();
}

const logins = new Map<string, string>();
async function login(c: Connection) {
	if (!logins.has(c.id + c.secret)) logins.set(c.id + c.secret, String((await ask(c, '/user')).login));
	return logins.get(c.id + c.secret)!;
}

/** Your repos (`names`, or the 8 most lately pushed), your unread notifications and the latest activity. A view that
 * the token may not read (notifications need a classic token) comes back empty, with why in `missing`. */
export async function githubInfo(c: Connection, names: string[]): Promise<GitHubInfo & { missing: string[] }> {
	const me = await login(c);
	const missing: string[] = [];
	const soft = <T>(p: Promise<T>, empty: T, what: string) => p.catch((e) => (missing.push(`${what}: ${e.message}`), empty));
	const list = names.length ? await Promise.all(names.map((n) => soft(ask(c, `/repos/${n}`), null, n))).then((l) => l.filter(Boolean)) : await ask(c, '/user/repos?sort=pushed&per_page=8&affiliation=owner');
	const full = (list as { full_name: string }[]).map((r) => r.full_name);
	const [prs, builds, notes, events] = await Promise.all([
		full.length ? soft(ask(c, `/search/issues?q=${encodeURIComponent(`is:pr is:open ${full.map((n) => `repo:${n}`).join(' ')}`)}&per_page=100`), { items: [] }, 'Pull requests') : { items: [] },
		Promise.all(full.map(async (n) => [n, readBuild(await ask(c, `/repos/${n}/actions/runs?per_page=1`).catch(() => null))] as [string, Build])),
		soft(ask(c, '/notifications?per_page=30'), [], 'Notifications'),
		soft(ask(c, `/users/${encodeURIComponent(me)}/received_events?per_page=40`), [], 'Activity')
	]);
	return { login: me, repos: readRepos(list, countPrs(prs), Object.fromEntries(builds)), notes: readNotes(notes), activity: readActivity(events), missing };
}
