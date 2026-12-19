import { clearThemes } from '#lib/server/themes.js';
import { saveChannels } from '#lib/server/youtube.js';
import { clearBoards } from '#lib/server/boards.js';
import { clearOwn } from '#lib/server/mymodules.js';
import { clearCheckins } from '#lib/server/backups.js';
import { logout as forgetSpotify } from '#lib/server/spotify.js';
import { logout as forgetGoogle } from '#lib/server/google.js';
import { clearConnections } from '#lib/server/connections.js';
import { error, json } from '@sveltejs/kit';
import { ZodError } from 'zod';
import { migrateDashboard } from '#lib/migrate.js';
import { dashboardExists, loadDashboard, resetDashboards, saveDashboard } from '#lib/server/dashboards.js';
import { autoSnapshot, clearSnapshots } from '#lib/server/snapshots.js';

// One dashboard: GET /api/dashboard?d=<id> ("home" when not given), PUT stores the one sent (its own id).
// Automatic snapshots are taken when a dashboard is opened or saved and one is due, of what was stored before
// (Settings → Snapshots). Not in the browser tests, which count snapshots of their own.
const auto = (id: string) => process.env.GRO_TEST !== '1' && autoSnapshot(id);

export function GET({ url }) {
	const id = url.searchParams.get('d') || 'home';
	if (!dashboardExists(id)) error(404, 'There is no such dashboard.');
	auto(id);
	return json(loadDashboard(id));
}

export async function PUT({ request }) {
	try {
		const body = await request.json();
		const id = String(body?.id ?? '');
		if (!dashboardExists(id)) error(404, 'There is no such dashboard.');
		auto(id);
		// A page loaded before an update may still send the old version: brought up to date like stored data.
		return json(saveDashboard(migrateDashboard(body)));
	} catch (e) {
		if (e instanceof ZodError || e instanceof SyntaxError) error(400, 'Not a valid dashboard');
		throw e;
	}
}

// Only for the browser tests (GRO_TEST=1): start each test from the default dashboard and no snapshots.
export function DELETE() {
	if (process.env.GRO_TEST !== '1') error(404);
	// Never the real database, even with GRO_TEST set by mistake (security review, 2026-11-22).
	if ((process.env.DATABASE_PATH ?? 'data/gro.db').endsWith('gro.db')) error(403, 'Not on gro.db.');
	resetDashboards();
	clearSnapshots();
	clearConnections();
	saveChannels([]);
	forgetSpotify();
	forgetGoogle();
	clearThemes();
	clearBoards();
	clearOwn();
	clearCheckins();
	return new Response(null, { status: 204 });
}
