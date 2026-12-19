import { error, json } from '@sveltejs/kit';
import { hostname } from 'node:os';
import { getConnection } from '#lib/server/connections.js';
import { dockerAction, dockerPorts } from '#lib/server/services/docker.js';
import { endProgram, hostPorts } from '#lib/server/ports.js';

// Ports for the module. GET /api/ports?c=<Docker connection id, optional>&host=1 → the server's container ports
// and, with host=1, the ports open on the machine gro runs on. POST { c, id, action: 'stop' | 'start' } stops or
// starts a container (Close and Start on the tile; the Docker proxy itself is refused). POST { action: 'end', port,
// pid } ends one of the owner's own programs holding a port on this machine (Close on its rows).
export async function GET({ url }) {
	if (process.env.GRO_TEST === '1') error(404, 'No ports (test)'); // the browser tests stub this route
	const id = url.searchParams.get('c');
	const c = id ? getConnection(id) : undefined;
	if (id && (!c || c.kind !== 'docker')) error(404, 'Pick a Docker connection in Edit.');
	let docker = null, problem = '';
	if (c) {
		try {
			docker = await dockerPorts(c);
		} catch (e) {
			problem = e instanceof Error ? e.message : 'Docker did not answer.';
		}
	}
	const host = url.searchParams.get('host') === '1' ? { name: (process.env.HOST_ROOT ? '' : hostname()) || 'this machine', ports: hostPorts() } : null;
	return json({ docker, host, problem });
}

export async function POST({ request }) {
	if (process.env.GRO_TEST === '1') error(404, 'No ports (test)');
	const body = await request.json().catch(() => null);
	if (body?.action === 'end') {
		try {
			endProgram(Number(body.port), Number(body.pid));
			return json({ ok: true });
		} catch (e) {
			error(400, e instanceof Error ? e.message : 'That program could not be ended.');
		}
	}
	const c = getConnection(String(body?.c ?? ''));
	if (!c || c.kind !== 'docker') error(404, 'Pick a Docker connection in Edit.');
	if (body?.action !== 'stop' && body?.action !== 'start') error(400, 'Stop or start only.');
	const guarded = (await dockerPorts(c).catch(() => [])).some((p) => p.id === body.id && p.guard);
	if (guarded) error(400, 'gro does not stop the Docker proxy: it could not start anything again.');
	try {
		await dockerAction(c, String(body.id ?? ''), body.action);
		return json({ ok: true });
	} catch (e) {
		error(502, e instanceof Error ? e.message : 'Docker did not answer.');
	}
}
