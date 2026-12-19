/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
// Works offline (TODO 17): gro's own files are kept from the start; everything else it reads (the dashboard,
// icons, a module's data) comes from the server when it can be reached and from the last copy when not.
// Saving still needs the server: the page says so when a save fails. SvelteKit registers this file itself.
import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `gro-${version}`;
const OWN = new Set([...immutable, ...assets].map((f) => '/' + f.path.replace(/^\//, ''))); // gro's own files: they never change under the same version

const PICTURES = /^\/api\/(icon$|icons\/|images\/)/;

// A new version takes over at once (skipWaiting, claim): otherwise it waits for every gro tab to close, which for
// gro as the new-tab page is never, and the old one kept serving its old files (the sprout icon, 2026-10-15).
sw.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll([...OWN])).then(() => sw.skipWaiting())));

sw.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => sw.clients.claim())));

sw.addEventListener('fetch', (e) => {
	const url = new URL(e.request.url);
	// Only reading, only gro itself; downloads (backup, extension) always go to the server.
	if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname === '/api/backup' || url.pathname === '/api/extension') return;
	e.respondWith(
		(async () => {
			const cache = await caches.open(CACHE);
			if (OWN.has(url.pathname)) return (await cache.match(url.pathname)) ?? fetch(e.request);
			// Icons and pictures (owner, 2026-12-10: icons still took 5-10 s): one seen before shows at once from here,
			// looked up again behind it. They never wait for a free connection to gro, which a browser keeps to six:
			// slow answers from the internet could hold all six.
			if (PICTURES.test(url.pathname)) {
				const kept = await cache.match(e.request);
				const fresh = fetch(e.request).then((res) => (res.ok && cache.put(e.request, res.clone()), res));
				if (kept) return e.waitUntil(fresh.catch(() => {})), kept;
				return fresh;
			}
			try {
				const res = await fetch(e.request);
				if (res.ok) cache.put(e.request, res.clone());
				return res;
			} catch (err) {
				// The page itself is one page at any address.
				const kept = (await cache.match(e.request)) ?? (e.request.mode === 'navigate' ? await cache.match('/') : undefined);
				if (kept) return kept;
				throw err;
			}
		})()
	);
});
