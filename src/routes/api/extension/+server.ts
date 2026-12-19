import { zip } from '#lib/server/zip.js';

// The browser extension, as a .zip to unpack and load in Brave (Settings → Browser). gro's own
// address is written into it, so it needs no setting up.
const files = import.meta.glob(['/extension/*', '!/extension/*.png'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
// Its icons (toolbar and right-click menu), as pictures: read whole, not as text.
const icons = import.meta.glob('/extension/*.png', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;

// GET /api/extension?origin=http://homeserver:4760
// `origin`: the address the browser reaches gro at (Settings sends its own). The server cannot tell for sure
// itself (behind a proxy, or http taken for https), so it only falls back to its own guess.
export function GET({ url }) {
	const asked = url.searchParams.get('origin') ?? '';
	const gro = /^https?:\/\/[^/?#\s]+$/.test(asked) ? asked : url.origin;
	const out: Record<string, string | Buffer> = {};
	for (const [file, text] of Object.entries(files)) out['gro-extension/' + file.split('/').pop()] = text.replaceAll('__GRO__', gro);
	for (const [file, data] of Object.entries(icons)) out['gro-extension/' + file.split('/').pop()] = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
	return new Response(new Uint8Array(zip(out)), {
		headers: { 'content-type': 'application/zip', 'content-disposition': 'attachment; filename="gro-extension.zip"' }
	});
}
