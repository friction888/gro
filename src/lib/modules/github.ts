// GitHub (owner, 2026-11-02): what's new on your repos, with a token of yours (a connection, read by gro's server,
// src/lib/server/services/github.ts). Three views: your repos (open pull requests and issues, the last build, stars,
// when pushed), your unread notifications, and the activity on the repos you watch (your own included). Pure:
// GitHub's answers read, links made, each event in words.

export type Build = 'passing' | 'failing' | 'running' | '';
export type Repo = { name: string; url: string; private: boolean; stars: number; prs: number; issues: number; pushed: number; build: Build };
export type Note = { title: string; kind: string; repo: string; reason: string; at: number; url: string };
export type Happening = { who: string; text: string; repo: string; at: number; url: string };
export type GitHubInfo = { login: string; repos: Repo[]; notes: Note[]; activity: Happening[] };

const time = (s: unknown) => Date.parse(String(s ?? '')) || 0;
import { str } from '#lib/modules/str.js';

/** Your repos (`/user/repos`), with how many open pull requests each has (from a search of them) and its last build. */
export function readRepos(raw: unknown, prs: Record<string, number>, builds: Record<string, Build>): Repo[] {
	return (Array.isArray(raw) ? raw : []).flatMap((r) => {
		if (!r || typeof r !== 'object' || typeof r.full_name !== 'string') return [];
		const p = prs[r.full_name] ?? 0;
		return [{ name: r.full_name, url: str(r.html_url) || `https://github.com/${r.full_name}`, private: !!r.private, stars: Number(r.stargazers_count) || 0, prs: p, issues: Math.max(0, (Number(r.open_issues_count) || 0) - p), pushed: time(r.pushed_at), build: builds[r.full_name] ?? '' }];
	});
}

/** Open pull requests counted by repo, from a search (`/search/issues`, its `items`). */
export function countPrs(raw: unknown): Record<string, number> {
	const out: Record<string, number> = {};
	for (const it of (raw as { items?: unknown[] })?.items ?? []) {
		const repo = str((it as { repository_url?: unknown }).repository_url).replace(/^https:\/\/api\.github\.com\/repos\//, '');
		if (repo) out[repo] = (out[repo] ?? 0) + 1;
	}
	return out;
}

/** A repo's last build from its Actions runs (`workflow_runs`): passing, failing, running, or '' with none. */
export function readBuild(raw: unknown): Build {
	const run = (raw as { workflow_runs?: { status?: string; conclusion?: string | null }[] })?.workflow_runs?.[0];
	if (!run) return '';
	if (run.status !== 'completed') return 'running';
	return run.conclusion === 'success' || run.conclusion === 'skipped' || run.conclusion === 'neutral' ? 'passing' : 'failing';
}

/** GitHub's API address of an issue, pull request, commit or release as its page; the repo's page else. */
export function pageOf(api: string, repo: string): string {
	const m = api.match(/^https:\/\/api\.github\.com\/repos\/([^/]+\/[^/]+)\/(issues|pulls|commits)\/([^/]+)$/);
	if (m) return `https://github.com/${m[1]}/${m[2] === 'pulls' ? 'pull' : m[2] === 'commits' ? 'commit' : 'issues'}/${m[3]}`;
	return `https://github.com/${repo}`;
}

const REASONS: Record<string, string> = { review_requested: 'review asked', mention: 'mentioned', team_mention: 'team mentioned', assign: 'assigned', author: 'yours', comment: 'commented', ci_activity: 'build', state_change: 'changed', subscribed: 'watching', security_alert: 'security' };
/** Your unread notifications (`/notifications`), newest first. */
export function readNotes(raw: unknown): Note[] {
	return (Array.isArray(raw) ? raw : [])
		.flatMap((n) => {
			if (!n?.subject || !n.repository?.full_name) return [];
			const repo = String(n.repository.full_name);
			return [{ title: str(n.subject.title), kind: str(n.subject.type), repo, reason: REASONS[n.reason] ?? str(n.reason).replace(/_/g, ' '), at: time(n.updated_at), url: pageOf(str(n.subject.url), repo) }];
		})
		.sort((a, b) => b.at - a.at);
}

/** What happened (`/users/<login>/received_events`), each in words, newest first; kinds that say little left out. */
export function readActivity(raw: unknown): Happening[] {
	return (Array.isArray(raw) ? raw : []).flatMap((e) => {
		const repo = str(e?.repo?.name);
		const who = str(e?.actor?.display_login ?? e?.actor?.login);
		const p = e?.payload ?? {};
		const base = { who, repo, at: time(e?.created_at) };
		const it = (x: { number?: number; title?: string; html_url?: string } | undefined, word: string) => (x ? { ...base, text: `${p.action ?? ''} ${word} #${x.number}: ${x.title ?? ''}`.trim(), url: str(x.html_url) || `https://github.com/${repo}` } : null);
		const one = (() => {
			switch (e?.type) {
				case 'PushEvent': {
					const n = Number(p.size ?? p.commits?.length) || 0;
					const branch = str(p.ref).replace(/^refs\/heads\//, '');
					return { ...base, text: `pushed ${n ? `${n} commit${n === 1 ? '' : 's'}` : ''} to ${branch}`.replace('  ', ' '), url: `https://github.com/${repo}/commits/${branch}` };
				}
				case 'IssuesEvent':
					return it(p.issue, 'issue');
				case 'PullRequestEvent':
					return it(p.pull_request, 'pull request');
				case 'IssueCommentEvent':
					return p.issue ? { ...base, text: `commented on #${p.issue.number}: ${p.issue.title ?? ''}`, url: str(p.comment?.html_url) || str(p.issue.html_url) } : null;
				case 'PullRequestReviewEvent':
					return p.pull_request ? { ...base, text: `reviewed #${p.pull_request.number}: ${p.pull_request.title ?? ''}`, url: str(p.review?.html_url) || str(p.pull_request.html_url) } : null;
				case 'ReleaseEvent':
					return p.release ? { ...base, text: `released ${p.release.name || p.release.tag_name}`, url: str(p.release.html_url) } : null;
				case 'WatchEvent':
					return { ...base, text: 'starred', url: `https://github.com/${repo}` };
				case 'ForkEvent':
					return { ...base, text: 'forked', url: str(p.forkee?.html_url) || `https://github.com/${repo}` };
				case 'CreateEvent':
					return p.ref_type === 'repository' ? { ...base, text: 'made the repo', url: `https://github.com/${repo}` } : { ...base, text: `made ${p.ref_type} ${p.ref}`, url: `https://github.com/${repo}` };
				default:
					return null;
			}
		})();
		return one ? [one] : [];
	});
}

/** Edit's repos: "owner/name" a line (or a GitHub link), or none for your most lately pushed. */
export const readRepoList = (text: unknown) =>
	[...new Set(String(text ?? '').split('\n').map((l) => l.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/+$/, '').replace(/\.git$/, '')).filter((l) => /^[\w.-]+\/[\w.-]+$/.test(l)))];
