import { describe, expect, it } from 'vitest';
import { countPrs, pageOf, readActivity, readBuild, readNotes, readRepoList, readRepos } from './github';

describe('GitHub', () => {
	it('repos: pull requests counted apart from issues, the build, stars, when pushed', () => {
		const prs = countPrs({ items: [{ repository_url: 'https://api.github.com/repos/me/gro' }, { repository_url: 'https://api.github.com/repos/me/gro' }, { repository_url: 'https://api.github.com/repos/me/x' }] });
		expect(prs).toEqual({ 'me/gro': 2, 'me/x': 1 });
		const repos = readRepos([{ full_name: 'me/gro', html_url: 'https://github.com/me/gro', private: true, stargazers_count: 12, open_issues_count: 5, pushed_at: '2026-11-02T10:00:00Z' }, { nope: 1 }], prs, { 'me/gro': 'failing' });
		expect(repos).toEqual([{ name: 'me/gro', url: 'https://github.com/me/gro', private: true, stars: 12, prs: 2, issues: 3, pushed: Date.parse('2026-11-02T10:00:00Z'), build: 'failing' }]);
	});

	it('the last build: passing, failing, running or none', () => {
		expect(readBuild({ workflow_runs: [{ status: 'completed', conclusion: 'success' }] })).toBe('passing');
		expect(readBuild({ workflow_runs: [{ status: 'completed', conclusion: 'failure' }] })).toBe('failing');
		expect(readBuild({ workflow_runs: [{ status: 'in_progress', conclusion: null }] })).toBe('running');
		expect(readBuild({ workflow_runs: [] })).toBe('');
	});

	it("notifications: GitHub's API links as pages, reasons in words, newest first", () => {
		expect(pageOf('https://api.github.com/repos/me/gro/pulls/12', 'me/gro')).toBe('https://github.com/me/gro/pull/12');
		expect(pageOf('https://api.github.com/repos/me/gro/issues/3', 'me/gro')).toBe('https://github.com/me/gro/issues/3');
		expect(pageOf('', 'me/gro')).toBe('https://github.com/me/gro');
		const notes = readNotes([
			{ reason: 'mention', updated_at: '2026-11-01T10:00:00Z', subject: { title: 'Old', type: 'Issue', url: 'https://api.github.com/repos/me/gro/issues/3' }, repository: { full_name: 'me/gro' } },
			{ reason: 'review_requested', updated_at: '2026-11-02T10:00:00Z', subject: { title: 'New', type: 'PullRequest', url: 'https://api.github.com/repos/me/gro/pulls/12' }, repository: { full_name: 'me/gro' } }
		]);
		expect(notes.map((n) => [n.title, n.reason, n.url])).toEqual([['New', 'review asked', 'https://github.com/me/gro/pull/12'], ['Old', 'mentioned', 'https://github.com/me/gro/issues/3']]);
	});

	it('activity in words, with links; kinds that say little left out', () => {
		const a = readActivity([
			{ type: 'PushEvent', actor: { display_login: 'me' }, repo: { name: 'me/gro' }, created_at: '2026-11-02T10:00:00Z', payload: { ref: 'refs/heads/main', size: 3 } },
			{ type: 'IssuesEvent', actor: { login: 'ann' }, repo: { name: 'me/gro' }, created_at: '2026-11-02T09:00:00Z', payload: { action: 'opened', issue: { number: 7, title: 'Bug', html_url: 'https://github.com/me/gro/issues/7' } } },
			{ type: 'ReleaseEvent', actor: { login: 'me' }, repo: { name: 'me/gro' }, created_at: '2026-11-02T08:00:00Z', payload: { release: { tag_name: 'v1.0', html_url: 'https://github.com/me/gro/releases/v1.0' } } },
			{ type: 'WatchEvent', actor: { login: 'bob' }, repo: { name: 'me/gro' }, created_at: '2026-11-02T07:00:00Z', payload: {} },
			{ type: 'GollumEvent', actor: { login: 'x' }, repo: { name: 'me/gro' }, payload: {} }
		]);
		expect(a.map((x) => `${x.who} ${x.text}`)).toEqual(['me pushed 3 commits to main', 'ann opened issue #7: Bug', 'me released v1.0', 'bob starred']);
		expect(a[1]!.url).toBe('https://github.com/me/gro/issues/7');
	});

	it("Edit's repos: owner/name a line, links too, each once", () => {
		expect(readRepoList('me/gro\nhttps://github.com/ann/tool.git\n\nnot a repo\nme/gro')).toEqual(['me/gro', 'ann/tool']);
	});
});
