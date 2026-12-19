import { error, text } from '@sveltejs/kit';
import { jobName } from '#lib/modules/backups.js';
import { checkIn, forgetJob, keyMatches } from '#lib/server/backups.js';

// A backup job checking in when it finishes (owner, 2026-11-02): GET (or POST with a JSON type; SvelteKit 3 refuses an empty POST) /api/backups/<job>?key=<gro’s key>, with
// &status=fail when it failed and &note=… if wanted. GET too, so the shortest curl works. DELETE (gro's own page,
// the same key): that job's check-ins forgotten.
function checkin(params: { job: string }, url: URL) {
	const job = jobName(params.job);
	if (!job || job !== params.job) error(400, 'A job name is small letters, digits, - and _.');
	if (!keyMatches(url.searchParams.get('key') ?? '')) error(403, 'Wrong or missing key: copy the address from the Backups tile’s Edit.');
	const status = (url.searchParams.get('status') ?? 'ok').toLowerCase();
	if (!['ok', 'fail', 'failed', 'error'].includes(status)) error(400, 'status is ok or fail.');
	checkIn(job, status === 'ok', url.searchParams.get('note') ?? '');
	return text(`OK, ${job}: ${status === 'ok' ? 'worked' : 'failed'}\n`);
}
export const GET = ({ params, url }) => checkin(params, url);
export const POST = ({ params, url }) => checkin(params, url);
export function DELETE({ params, url }) {
	if (!keyMatches(url.searchParams.get('key') ?? '')) error(403, 'Wrong or missing key.');
	forgetJob(jobName(params.job));
	return new Response(null, { status: 204 });
}
