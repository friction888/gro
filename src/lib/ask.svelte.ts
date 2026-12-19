// gro's own "Are you sure?" (owner, 2026-10-06: the browser's confirm box did not look like gro). `ask` opens
// the one Confirm window (src/lib/Confirm.svelte, in the layout) and resolves true when its action is chosen.
export type Question = { title: string; text: string; action: string; danger: boolean; answer: (yes: boolean) => void };

export const asking = $state<{ now: Question | null }>({ now: null });

/** Ask before doing something; `danger`: it deletes or replaces (the action is drawn as a warning, Cancel gets
 * the keyboard focus). */
export function ask(title: string, text: string, action: string, danger = true): Promise<boolean> {
	asking.now?.answer(false);
	return new Promise((answer) => (asking.now = { title, text, action, danger, answer }));
}
