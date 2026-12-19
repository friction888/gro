// Downloads (owner, 2026-10-27): what qBittorrent, Transmission or SABnzbd is downloading, read on gro's server
// (src/lib/server/services/downloads.ts) and turned into one shape here. Pure, shared by the server and the page.

export type DownloadState = 'downloading' | 'stalled' | 'queued' | 'paused' | 'checking' | 'seeding' | 'done' | 'error';
/** `progress` 0–1, `down`/`up` bytes a second, `eta` seconds left (null: unknown). */
export type Download = { id: string; name: string; progress: number; down: number; up: number; eta: number | null; state: DownloadState; size: number };
export type DownloadsInfo = { app: string; down: number; up: number; paused: boolean; items: Download[] };

/** Not finished: what the tile shows unless set to All. */
export const unfinished = (d: Download) => d.state !== 'seeding' && d.state !== 'done';
/** Paused or stopped: Resume starts it again. */
export const isPaused = (d: Download) => d.state === 'paused';

/** Busy ones first (downloading, then stalled, checking, queued, paused), then the rest, each in the app's order. */
const ORDER: DownloadState[] = ['downloading', 'stalled', 'checking', 'queued', 'paused', 'error', 'seeding', 'done'];
const sorted = (items: Download[]) => items.map((d, i) => [d, i] as const).sort(([a, i], [b, j]) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || i - j).map(([d]) => d);
const num = (x: unknown) => (Number.isFinite(Number(x)) ? Number(x) : 0);

const QBIT: Record<string, DownloadState> = {
	downloading: 'downloading', forcedDL: 'downloading', metaDL: 'downloading', forcedMetaDL: 'downloading',
	stalledDL: 'stalled', queuedDL: 'queued', pausedDL: 'paused', stoppedDL: 'paused',
	checkingDL: 'checking', checkingUP: 'checking', checkingResumeData: 'checking', allocating: 'checking', moving: 'checking',
	uploading: 'seeding', forcedUP: 'seeding', stalledUP: 'seeding', queuedUP: 'seeding',
	pausedUP: 'done', stoppedUP: 'done', error: 'error', missingFiles: 'error'
};
/** qBittorrent's torrents (/api/v2/torrents/info) and its totals (/api/v2/transfer/info). */
export function readQbit(torrents: unknown, transfer: unknown): DownloadsInfo {
	const items = (Array.isArray(torrents) ? torrents : []).map((t): Download => ({
		id: String(t?.hash ?? ''),
		name: String(t?.name ?? ''),
		progress: Math.min(1, num(t?.progress)),
		down: num(t?.dlspeed),
		up: num(t?.upspeed),
		eta: num(t?.eta) > 0 && num(t?.eta) < 8640000 ? num(t?.eta) : null, // 8640000: qBittorrent's "never"
		state: QBIT[String(t?.state)] ?? 'queued',
		size: num(t?.size)
	}));
	const x = transfer as { dl_info_speed?: number; up_info_speed?: number } | null;
	return { app: 'qBittorrent', down: num(x?.dl_info_speed), up: num(x?.up_info_speed), paused: allPaused(items), items: sorted(items) };
}

const TRANSMISSION: DownloadState[] = ['paused', 'checking', 'checking', 'queued', 'downloading', 'seeding', 'seeding'];
/** Transmission's torrent-get answer. */
export function readTransmission(answer: unknown): DownloadsInfo {
	const list = (answer as { arguments?: { torrents?: unknown[] } } | null)?.arguments?.torrents;
	const items = (Array.isArray(list) ? list : []).map((t: any): Download => {
		const progress = Math.min(1, num(t?.percentDone));
		let state = TRANSMISSION[num(t?.status)] ?? 'queued';
		if (num(t?.error)) state = 'error';
		else if (state === 'paused' && progress >= 1) state = 'done';
		else if (state === 'downloading' && !num(t?.rateDownload) && !num(t?.peersSendingToUs)) state = 'stalled';
		return { id: String(t?.hashString ?? t?.id ?? ''), name: String(t?.name ?? ''), progress, down: num(t?.rateDownload), up: num(t?.rateUpload), eta: num(t?.eta) > 0 ? num(t?.eta) : null, state, size: num(t?.totalSize) };
	});
	return { app: 'Transmission', down: items.reduce((s, d) => s + d.down, 0), up: items.reduce((s, d) => s + d.up, 0), paused: allPaused(items), items: sorted(items) };
}

/** SABnzbd's time left, "1:02:03" or "2:01:02:03" (days first), in seconds. */
export function sabSeconds(text: unknown): number | null {
	const parts = String(text ?? '').split(':').map(Number);
	if (parts.length < 2 || parts.some((n) => !Number.isFinite(n))) return null;
	const s = parts.reduce((sum, n, i) => sum + n * [86400, 3600, 60, 1].slice(-parts.length)[i]!, 0);
	return s > 0 ? s : null;
}
/** SABnzbd's queue (mode=queue). Its speed is for the whole queue: it goes to the one downloading. */
export function readSab(answer: unknown): DownloadsInfo {
	const q = (answer as { queue?: any } | null)?.queue ?? {};
	const down = num(q.kbpersec) * 1024;
	const paused = q.paused === true || q.status === 'Paused';
	let first = true;
	const items = (Array.isArray(q.slots) ? q.slots : []).map((s: any): Download => {
		const st = String(s?.status ?? '');
		const state: DownloadState = st === 'Paused' || paused ? 'paused' : st === 'Downloading' && first ? 'downloading' : st === 'Checking' || st === 'Grabbing' || st === 'Fetching' ? 'checking' : 'queued';
		if (state === 'downloading') first = false;
		return { id: String(s?.nzo_id ?? ''), name: String(s?.filename ?? ''), progress: Math.min(1, num(s?.percentage) / 100), down: state === 'downloading' ? down : 0, up: 0, eta: state === 'paused' ? null : sabSeconds(s?.timeleft), state, size: num(s?.mb) * 1e6 };
	});
	return { app: 'SABnzbd', down, up: 0, paused, items: sorted(items) };
}

/** Everything unfinished is paused (and there is something): the tile's button says Resume all. */
function allPaused(items: Download[]) {
	const open = items.filter(unfinished);
	return open.length > 0 && open.every(isPaused);
}

/** Time left, short: "45 s", "12 min", "3 h 5 min", "2 d 4 h". */
export function left(s: number | null): string {
	if (s == null) return '';
	if (s < 60) return `${Math.round(s)} s`;
	if (s < 3600) return `${Math.round(s / 60)} min`;
	if (s < 86400) return `${Math.floor(s / 3600)} h${Math.round((s % 3600) / 60) ? ` ${Math.round((s % 3600) / 60)} min` : ''}`;
	return `${Math.floor(s / 86400)} d${Math.round((s % 86400) / 3600) ? ` ${Math.round((s % 86400) / 3600)} h` : ''}`;
}
