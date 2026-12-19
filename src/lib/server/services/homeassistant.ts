// Home Assistant (owner's calls, 2026-10-11): the things (entities) the owner picks, read through a connection
// (the address and a long-lived access token, kept on gro's server). Readings are shown; lights and switches
// (plugs are switches) can be turned on or off, and nothing else can be changed from gro.
import { serviceFetch, type Connection } from '#lib/server/connections.js';

/** One entity as the module shows it. `unit`: for readings ("°C", "W"); `switchable`: a light or a switch. */
export type Entity = { id: string; name: string; state: string; unit: string; kind: string; switchable: boolean };

/** The kinds gro may switch: on/off and nothing more. */
export const SWITCHABLE = ['light', 'switch'];
export const canSwitch = (id: string) => SWITCHABLE.includes(id.split('.')[0]!) && /^[a-z_]+\.[a-z0-9_]+$/.test(id);

/** Home Assistant's state list (GET /api/states) read into entities, by name. */
export function readStates(list: unknown): Entity[] {
	if (!Array.isArray(list)) throw new Error('Home Assistant gave no list of things.');
	return list
		.filter((s) => typeof s?.entity_id === 'string')
		.map((s): Entity => ({
			id: s.entity_id,
			name: String(s.attributes?.friendly_name ?? s.entity_id),
			state: String(s.state ?? ''),
			unit: String(s.attributes?.unit_of_measurement ?? ''),
			kind: s.entity_id.split('.')[0],
			switchable: canSwitch(s.entity_id)
		}))
		.sort((a, b) => a.name.localeCompare(b.name));
}

const root = (c: Connection) => c.url.replace(/\/+$/, '');
async function ask(c: Connection, path: string, init: RequestInit = {}) {
	if (!c.secret) throw new Error('Add a long-lived access token to the connection (your profile in Home Assistant → Security).');
	const res = await serviceFetch(`${root(c)}${path}`, { ...init, headers: { authorization: `Bearer ${c.secret}`, 'content-type': 'application/json' } }).catch(() => {
		throw new Error(`Home Assistant did not answer at ${root(c)}. Is the address right (usually port 8123)?`);
	});
	if (res.status === 401) throw new Error('Home Assistant did not accept the token. Make a new long-lived access token.');
	if (!res.ok) throw new Error(`Home Assistant answered ${res.status} at ${root(c)}${path}.`);
	return res.json().catch(() => {
		throw new Error(`That address does not answer like Home Assistant: ${root(c)}.`);
	});
}

/** Every entity through one connection. */
export const haStates = async (c: Connection) => readStates(await ask(c, '/api/states'));

/** Turn a light or switch on or off. Anything else is refused. */
export async function haSwitch(c: Connection, id: string, on: boolean) {
	if (!canSwitch(id)) throw new Error('gro only switches lights and switches.');
	await ask(c, `/api/services/${id.split('.')[0]}/turn_${on ? 'on' : 'off'}`, { method: 'POST', body: JSON.stringify({ entity_id: id }) });
}
