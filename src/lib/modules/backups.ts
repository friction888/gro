// Backups (owner, 2026-11-02): how each backup job went, told to gro by the job itself. At its end a backup script
// (Borg, borgmatic, restic, Kopia, rsync, anything) calls gro's check-in address: OK, or failed. gro keeps the last
// check-ins of each job (src/lib/server/backups.ts); the tile shows each job, when it last checked in, and whether it
// is OK, failed, or late (no check-in within its own "every", a day unless said). Pure: the job list in Edit read,
// each job's state, and the ready-made lines to paste into a script.

export type Checkin = { at: number; ok: boolean; note: string };
export type JobLog = { job: string; checkins: Checkin[] };
export type JobState = 'ok' | 'failed' | 'late' | 'never';

/** A job's name as gro keeps it: small letters, digits, - and _, at most 40. */
export const jobName = (s: string) =>
	s.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

const UNIT: Record<string, number> = { h: 1, d: 24, w: 168 };
/** Edit's list: a job a line, its name and how often it runs ("nightly 1d", "db 6h", "photos 1w"); a day when not
 * said. Empty: every job that has checked in, a day each. */
export function readJobs(text: unknown): { job: string; hours: number }[] {
	return String(text ?? '')
		.split('\n')
		.flatMap((line) => {
			const m = line.trim().match(/^(.+?)(?:\s+(\d+(?:\.\d+)?)\s*([hdw]))?$/i);
			const job = m ? jobName(m[1]!) : '';
			return job ? [{ job, hours: m![2] ? Math.max(0.25, Number(m![2]) * UNIT[m![3]!.toLowerCase()]!) : 24 }] : [];
		});
}

/** A job now: failed when its last check-in said so, late when the last one is older than `hours` (and a little), OK
 * else; never without a check-in. */
export function stateOf(checkins: Checkin[], hours: number, now: number): JobState {
	const last = checkins[0];
	if (!last) return 'never';
	if (!last.ok) return 'failed';
	// A tenth more than its time (at least half an hour), so a job that runs a bit slow is not called late.
	return now - last.at > hours * 3_600_000 * 1.1 + 1_800_000 ? 'late' : 'ok';
}

/** What the tile lists: the jobs in Edit in their order, or every job that has checked in (newest first). */
export function jobsToShow(logs: JobLog[], text: unknown): { job: string; hours: number; checkins: Checkin[] }[] {
	const listed = readJobs(text);
	const byJob = new Map(logs.map((l) => [l.job, l.checkins]));
	if (listed.length) return listed.map((j) => ({ ...j, checkins: byJob.get(j.job) ?? [] }));
	return [...logs].sort((a, b) => (b.checkins[0]?.at ?? 0) - (a.checkins[0]?.at ?? 0)).map((l) => ({ job: l.job, hours: 24, checkins: l.checkins }));
}

/** The check-in address for a job, OK or failed. */
export const checkinUrl = (base: string, job: string, key: string, ok = true) => `${base.replace(/\/+$/, '')}/api/backups/${job}?key=${key}${ok ? '' : '&status=fail'}`;

/** Lines to paste: for any script (OK when the backup worked, failed when not) and for borgmatic's hooks. */
export function snippets(base: string, job: string, key: string): { label: string; text: string }[] {
	const [ok, fail] = [checkinUrl(base, job, key), checkinUrl(base, job, key, false)];
	const call = (u: string) => `curl -fsS -m 10 --retry 3 "${u}"`;
	return [
		{ label: 'At the end of a backup script', text: `if YOUR-BACKUP-COMMAND; then\n  ${call(ok)}\nelse\n  ${call(fail)}\nfi` },
		{ label: 'borgmatic (in its config)', text: `after_backup:\n  - ${call(ok)}\non_error:\n  - ${call(fail)}` },
		{ label: 'Just the address (OK)', text: ok }
	];
}
