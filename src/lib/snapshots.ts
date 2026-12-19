// Taking a snapshot of the dashboard as it stands, from the Settings window or the Settings module.
export type SnapshotInfo = { id: string; name: string; createdAt: string };

/** The snapshot kept on gro's server; null when it could not be. */
export async function takeSnapshot(name: string, dashboard: unknown): Promise<SnapshotInfo | null> {
	const res = await fetch('/api/snapshots', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ name, dashboard })
	}).catch(() => null);
	return res?.ok ? ((await res.json()) as SnapshotInfo) : null;
}
