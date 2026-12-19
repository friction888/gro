// Reading a service again and again (code review #8, 2026-11-23): the home-lab tiles' one way to do it. gro is the
// new-tab page, so many tabs hold it: only a shown tab reads, and one shown again reads at once if its last read is
// older than `every`. Returns the stop, for an $effect to return.
export function poll(load: () => unknown, every: number): () => void {
	let last = 0;
	const run = (always = false) => {
		if (document.hidden || (!always && Date.now() - last < every - 50)) return;
		last = Date.now();
		void load();
	};
	const shown = () => run();
	run(true);
	const t = setInterval(() => run(true), every);
	document.addEventListener('visibilitychange', shown);
	return () => (clearInterval(t), document.removeEventListener('visibilitychange', shown));
}
