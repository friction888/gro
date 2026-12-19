import { error, json } from '@sveltejs/kit';
import { createDashboard, dashboardExists, deleteDashboard, listDashboards, renameDashboard, shareSwitching } from '#lib/server/dashboards.js';
import { deleteDashboardSnapshots } from '#lib/server/snapshots.js';
import { clearBackground } from '#lib/server/background.js';

// Several dashboards (owner, 2026-10-12), for the Dashboards tile. GET → [{ id, name }] in order ("home" first).
// POST { name, from } makes one with the look of `from` (answered with the whole new dashboard); PATCH { id, name?,
// icon?, colour? } changes those (an empty icon or colour removes it); PATCH { switching, except } sets every other
// dashboard's Dashboards tiles to that animation; DELETE ?id= deletes one
// (not "home"), with its snapshots and background picture.
export const GET = () => json(listDashboards());

export async function POST({ request }) {
	const body = await request.json().catch(() => null);
	return json(createDashboard(String(body?.name ?? ''), String(body?.from ?? 'home')));
}

export async function PATCH({ request }) {
	const body = await request.json().catch(() => null);
	if (typeof body?.switching === 'string') {
		shareSwitching(body.switching, String(body.except ?? ''), Number.isInteger(body.speed) && body.speed >= 1 && body.speed <= 10 ? body.speed : undefined);
		return json(listDashboards());
	}
	const id = String(body?.id ?? '');
	if (!dashboardExists(id)) error(404, 'There is no such dashboard.');
	const opt = (k: string) => (typeof body?.[k] === 'string' ? body[k] : undefined);
	try {
		renameDashboard(id, opt('name'), opt('icon'), opt('colour'), opt('show'));
	} catch (e) {
		error(400, e instanceof Error ? e.message : 'That is not a colour gro has.');
	}
	return json(listDashboards());
}

export function DELETE({ url }) {
	const id = url.searchParams.get('id') ?? '';
	if (id === 'home') error(400, 'Home is always there; rename it instead.');
	if (!dashboardExists(id)) error(404, 'There is no such dashboard.');
	deleteDashboard(id);
	deleteDashboardSnapshots(id);
	clearBackground(id);
	return json(listDashboards());
}
