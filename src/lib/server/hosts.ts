// Which site names gro answers to (security review #5, 2026-11-23: DNS rebinding). A web page can point a name of its
// own at gro's home address and then talk to gro as if it were gro; answering only to names that can only be the
// home network's closes that. Pure.

/** Names a public site cannot own: addresses, one-word names (`nas`), and the home-network and Tailscale endings. */
const HOME = /^(localhost|[a-z0-9-]+|[\d.]+|\[[0-9a-f:.]+\]|.+\.(localhost|local|lan|home|internal|home\.arpa|ts\.net))$/i;

/**
 * True when gro may answer a request for `host` (the Host header, with or without its port). `extra`: the
 * `GRO_HOSTS` setting, names separated by commas, for a name of the owner's own (gro.example.com behind a proxy).
 */
export function knownHost(host: string | null, extra = ''): boolean {
	if (!host) return false;
	const name = host.replace(/:\d+$/, '').toLowerCase();
	const own = extra.split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
	return HOME.test(name) || own.includes(name);
}
