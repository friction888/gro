// Drawing a Lottie layer's frames for motion (owner, 2026-11-02): lottie-web's light SVG player (no expressions, so
// a file runs no code), loaded only once a Lottie layer is there. Each file (with its colours) is played once, out of
// sight, and its frames handed to motion.ts as SVG (`lottieDraw`).
import { recolour, type LottieData } from '#lib/modules/lottiefile.js';
import { lottieDraw, lottieKey } from '#lib/modules/motion.js';

const pending = new Map<string, Promise<void>>();
const live = new Map<string, () => void>();
let host: HTMLElement | undefined;

/** Starts drawing a Lottie layer's file, unless it already is; resolves once its frames can be had. */
export function prepare(d: LottieData): Promise<void> {
	const key = lottieKey(d);
	if (lottieDraw.has(key)) return Promise.resolve();
	if (!pending.has(key)) pending.set(key, load(d, key).finally(() => pending.delete(key)));
	return pending.get(key)!;
}

async function load(d: LottieData, key: string) {
	const [file, { default: lottie }] = await Promise.all([fetch(d.src).then((r) => (r.ok ? r.json() : Promise.reject(new Error('The Lottie file is gone.')))), import('lottie-web/build/player/lottie_light')]);
	host ??= Object.assign(document.body.appendChild(document.createElement('div')), { ariaHidden: 'true' });
	host.style.cssText = 'position: fixed; left: -100000px; top: 0; pointer-events: none';
	const box = host.appendChild(document.createElement('div'));
	box.style.cssText = `width: ${d.w}px; height: ${d.h}px`;
	const anim = lottie.loadAnimation({ container: box, renderer: 'svg', loop: false, autoplay: false, animationData: recolour(file, d.colours) });
	if (!anim.isLoaded) await new Promise<void>((ok) => anim.addEventListener('DOMLoaded', () => ok()));
	const svg = box.querySelector('svg')!;
	// Its frames are counted from its first.
	lottieDraw.set(key, (f) => (anim.goToAndStop(f - d.ip, true), svg.innerHTML));
	live.set(key, () => (anim.destroy(), box.remove()));
}

/** Every file no longer in use put away (`keep`: the keys of the Lottie layers there are). */
export function release(keep: Set<string> = new Set()) {
	for (const [key, stop] of live) {
		if (keep.has(key)) continue;
		stop();
		live.delete(key);
		lottieDraw.delete(key);
	}
}
