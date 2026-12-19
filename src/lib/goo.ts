// Gooey: a jelly wobble when a dragged module is let go. Owner's call: Gooey Max (slime strings
// between modules) was tried in spikes/goo/ and in the app, and removed as too much.

/** Squash and stretch that dies out. `amp` is the largest stretch at Gooey 50 (0.03 = 3%). */
export const JELLY = { ms: 700, amp: 0.03, hz: 4.5 };

/** Scale (x, y) at `ms` after letting go, or null once the wobble is over. `strength` is Gooey, 0 to 100. */
export function jelly(ms: number, strength = 50): [number, number] | null {
	if (ms >= JELLY.ms) return null;
	const a = (JELLY.amp * strength) / 50 * Math.exp(-ms / (JELLY.ms / 4)) * Math.sin((2 * Math.PI * JELLY.hz * ms) / 1000);
	return [1 + a, 1 - a];
}
