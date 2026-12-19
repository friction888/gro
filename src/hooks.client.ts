import type { HandleClientError } from '@sveltejs/kit/hooks';

// Errors on the page go to gro's server, written to data/errors.log (src/routes/api/errors; owner, 2026-11-16), so a
// bug that comes and goes leaves a trace. Each message once per page, at most 20 a page: an error in a loop never
// floods the server.
const sent = new Set<string>();
function report(message: string, stack: string | undefined, where: string) {
	if (sent.has(message) || sent.size >= 20) return;
	sent.add(message);
	const body = JSON.stringify({ message, stack, where, page: location.pathname + location.search });
	fetch('/api/errors', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {});
}
const words = (e: unknown) => (e instanceof Error ? e.message : String(e));

addEventListener('error', (e) => report(e.message || words(e.error), e.error?.stack, `${e.filename || '?'}:${e.lineno}`));
addEventListener('unhandledrejection', (e) => report(words(e.reason), (e.reason as Error | undefined)?.stack, 'promise'));

// SvelteKit 3 hands every error here, 404s included; only unexpected ones go to the log, as before.
export const handleError: HandleClientError = ({ kind, error }) => {
	if (kind === 'unknown') report(words(error), (error as Error | undefined)?.stack, 'sveltekit');
};
