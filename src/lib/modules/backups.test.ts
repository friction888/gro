import { describe, expect, it } from 'vitest';
import { checkinUrl, jobName, jobsToShow, readJobs, snippets, stateOf } from './backups';

const H = 3_600_000;
const now = 1_800_000_000_000;

describe('Backups', () => {
	it('job names: plain, small, safe in an address', () => {
		expect(jobName('  Nightly Photos! ')).toBe('nightly-photos');
		expect(jobName('Säkerhet_1')).toBe('sakerhet_1');
		expect(jobName('../etc')).toBe('etc');
	});

	it("Edit's list: a name and how often, a day when not said", () => {
		expect(readJobs('nightly\ndb 6h\nPhotos 1w\n\nhalf 0.5d\nweird 0h')).toEqual([
			{ job: 'nightly', hours: 24 },
			{ job: 'db', hours: 6 },
			{ job: 'photos', hours: 168 },
			{ job: 'half', hours: 12 },
			{ job: 'weird', hours: 0.25 }
		]);
	});

	it('a job now: never, failed, OK, or late once well past its time', () => {
		expect(stateOf([], 24, now)).toBe('never');
		expect(stateOf([{ at: now - H, ok: false, note: '' }, { at: now - 2 * H, ok: true, note: '' }], 24, now)).toBe('failed');
		expect(stateOf([{ at: now - 25 * H, ok: true, note: '' }], 24, now)).toBe('ok');
		expect(stateOf([{ at: now - 28 * H, ok: true, note: '' }], 24, now)).toBe('late');
	});

	it('what shows: the listed jobs in order (one never seen too), else every job, newest first', () => {
		const logs = [{ job: 'a', checkins: [{ at: now - 5 * H, ok: true, note: '' }] }, { job: 'b', checkins: [{ at: now - H, ok: true, note: '' }] }];
		expect(jobsToShow(logs, 'b 6h\nc').map((j) => [j.job, j.hours, j.checkins.length])).toEqual([['b', 6, 1], ['c', 24, 0]]);
		expect(jobsToShow(logs, '').map((j) => j.job)).toEqual(['b', 'a']);
	});

	it('the check-in address and the lines to paste', () => {
		expect(checkinUrl('http://gro:3000/', 'db', 'k1')).toBe('http://gro:3000/api/backups/db?key=k1');
		expect(checkinUrl('http://gro:3000', 'db', 'k1', false)).toBe('http://gro:3000/api/backups/db?key=k1&status=fail');
		const s = snippets('http://gro', 'db', 'k1');
		expect(s[0]!.text).toContain('curl -fsS -m 10 --retry 3 "http://gro/api/backups/db?key=k1"');
		expect(s[1]!.text).toContain('on_error:');
	});
});
