// When gro's server starts: pictures still written inside the dashboard or snapshots are moved to the picture
// store, then pictures nothing mentions any more are cleared out (src/lib/server/images.ts); and gro starts watching
// the owner's services for changes, and reading the news lists News tiles ask for.
import '#lib/server/dashboards.js';
import '#lib/server/snapshots.js';
import { liftStored, sweepImages } from '#lib/server/images.js';
import { startNews } from '#lib/server/news.js';
import { palettesToThemes, seedThemes } from '#lib/server/themes.js';
import { knownHost } from '#lib/server/hosts.js';
import type { Handle } from '@sveltejs/kit/hooks';

export const init = async () => {
	const moved = liftStored();
	if (moved) console.log(`gro: moved pictures out of ${moved} stored dashboard(s) and snapshot(s)`);
	const gone = sweepImages();
	if (gone) console.log(`gro: cleared ${gone} picture(s) nothing uses`);
	seedThemes();
	const themed = palettesToThemes();
	if (themed) console.log(`gro: made ${themed} saved palette(s) into themes`);
	startNews(); // News's biggest stories (src/lib/server/news.ts)
};

// Only the home network's names (security review #5): a request for any other name is refused, so a web page that
// points its own name at gro cannot use it. A name of the owner's own goes in GRO_HOSTS (README).
export const handle: Handle = ({ event, resolve }) =>
	knownHost(event.request.headers.get('host'), process.env.GRO_HOSTS ?? '') ? resolve(event) : new Response('gro does not answer to this name. Add it to GRO_HOSTS to use it.', { status: 403 });
