// Speed test (owner, 2026-11-02): the internet's speed, from Speedtest Tracker (a self-hosted app that tests on a
// schedule and keeps the results), read by gro's server with an API token (src/lib/server/services/speedtest.ts).
// Pure: its answers read, the averages, and the history as chart lines.

/** One test: when (ms), download and upload in bits a second, ping in ms; `ok` false for a failed test. */
export type Result = { at: number; down: number; up: number; ping: number; server: string; ok: boolean };
export type SpeedInfo = { latest: Result | null; history: Result[] };

const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : Number(x) || 0);

/** A result as Speedtest Tracker gives it (`download_bits`, else `download` in bytes a second, as Ookla's). */
export function readResult(raw: unknown): Result | null {
	const r = raw as Record<string, any> | null;
	if (!r || typeof r !== 'object') return null;
	const at = Date.parse(String(r.created_at ?? r.data?.timestamp ?? ''));
	if (!Number.isFinite(at)) return null;
	const bits = (b: unknown, bytes: unknown) => (num(b) > 0 ? num(b) : num(bytes) * 8);
	const down = bits(r.download_bits, r.download);
	const up = bits(r.upload_bits, r.upload);
	const status = String(r.status ?? 'completed').toLowerCase();
	return { at, down, up, ping: Math.round(num(r.ping) * 10) / 10, server: String(r.data?.server?.name ?? r.data?.server?.location ?? ''), ok: status === 'completed' && down > 0 };
}

/** A list of results (`data`, or a bare list), oldest first. */
export const readResults = (raw: unknown): Result[] =>
	(Array.isArray((raw as { data?: unknown })?.data) ? (raw as { data: unknown[] }).data : Array.isArray(raw) ? raw : [])
		.map(readResult)
		.filter((r): r is Result => r !== null)
		.sort((a, b) => a.at - b.at);

/** The averages of the tests that worked. */
export function averages(list: Result[]): { down: number; up: number; ping: number } | null {
	const ok = list.filter((r) => r.ok);
	if (!ok.length) return null;
	const avg = (f: (r: Result) => number) => ok.reduce((a, r) => a + f(r), 0) / ok.length;
	return { down: avg((r) => r.down), up: avg((r) => r.up), ping: Math.round(avg((r) => r.ping) * 10) / 10 };
}

/** The history as two lines (download, upload) in a `w` × `h` box, from `from` to `to` (ms), the top the fastest
 * test; failed tests left out (the line jumps over them), and where they were, for marks. */
export function chart(list: Result[], from: number, to: number, w: number, h: number): { down: string; up: string; failed: number[]; top: number } {
	const ok = list.filter((r) => r.ok && r.at >= from && r.at <= to);
	const top = Math.max(1, ...ok.map((r) => Math.max(r.down, r.up)));
	const x = (t: number) => Math.round(((t - from) / Math.max(1, to - from)) * w * 10) / 10;
	const y = (v: number) => Math.round((h - (v / top) * h) * 10) / 10;
	const line = (f: (r: Result) => number) => ok.map((r, i) => `${i ? 'L' : 'M'}${x(r.at)} ${y(f(r))}`).join('');
	return { down: line((r) => r.down), up: line((r) => r.up), failed: list.filter((r) => !r.ok && r.at >= from && r.at <= to).map((r) => x(r.at)), top };
}

/** A speed in bits a second, short: 940 Mbit/s, 1.2 Gbit/s, 85.3 Mbit/s. */
export function speed(bits: number): string {
	const units = ['bit/s', 'kbit/s', 'Mbit/s', 'Gbit/s'];
	let i = 0;
	while (bits >= 1000 && i < units.length - 1) (bits /= 1000), i++;
	return `${bits.toLocaleString('en-GB', { maximumFractionDigits: bits >= 100 ? 0 : 1 })} ${units[i]}`;
}
