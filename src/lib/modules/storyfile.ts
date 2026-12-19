// story's files and drawing (owner, 2026-10-30), shared by its three kinds (StoryTool, ComicBoard, PlotBoard): a
// drawing as a picture for a canvas, a canvas page made and kept as a JPEG, the PDF downloaded, and what draw's Free
// reads and writes when it draws one drawing of a story.
import type { FreeDrawing } from '#lib/modules/free.js';
import { freeFile } from '#lib/modules/free.js';
import { pdfPages } from '#lib/modules/poster.js';

/** An A4 page in points, standing and lying down, and how much finer a canvas is drawn (200 dpi). */
export const A4: [number, number] = [595.28, 841.89];
export const A4_WIDE: [number, number] = [841.89, 595.28];
export const K = 200 / 72;
/** The files' ink; their paper is white. */
export const INK = '#111111';

const photoData = async (src?: string) => {
	if (!src) return undefined;
	const blob = await fetch(src).then((r) => r.blob()).catch(() => null);
	return blob ? await new Promise<string>((ok) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.readAsDataURL(blob); }) : undefined;
};

/** A drawing (its photo too) as a picture to draw on a canvas. */
export async function drawingImage(d: FreeDrawing, px = 1200) {
	const img = new Image();
	img.src = URL.createObjectURL(new Blob([freeFile(d, await photoData(d.photo), px)], { type: 'image/svg+xml' }));
	await img.decode().catch(() => {});
	return img;
}

/** A page `size` points big: drawn by `paint` in points on white, kept as a JPEG for `pdfPages`. */
export async function canvasPage(size: [number, number], paint: (g: CanvasRenderingContext2D) => Promise<void> | void) {
	const c = Object.assign(document.createElement('canvas'), { width: Math.round(size[0] * K), height: Math.round(size[1] * K) });
	const g = c.getContext('2d')!;
	g.scale(K, K);
	g.fillStyle = '#ffffff';
	g.fillRect(0, 0, size[0], size[1]);
	g.fillStyle = INK;
	g.strokeStyle = INK;
	await paint(g);
	const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
	return blob ? { jpeg: new Uint8Array(await blob.arrayBuffer()), px: c.width, py: c.height } : null;
}

/** The pages as a PDF, downloaded as `<name>.pdf`. */
export function downloadPdf(pages: ({ jpeg: Uint8Array; px: number; py: number } | null)[], size: [number, number], name: string) {
	const pdf = pdfPages(pages.filter((p) => p !== null), size[0], size[1]) as Uint8Array<ArrayBuffer>;
	const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' })), download: `${name.replace(/[^\p{L}\p{N}-]+/gu, '-')}.pdf` });
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** The page's font, for the files. */
export const pageFont = () => getComputedStyle(document.body).fontFamily || 'sans-serif';

/** What draw's Free (`single`) reads and writes to draw one drawing: it as the only one, the colours shared. */
export const drawingIn = (d: FreeDrawing, values: Record<string, unknown>, set: (key: string, value: string) => void, keep: (d: FreeDrawing) => void) => ({
	values: { free: JSON.stringify([d]), freeAt: '0', colours: values.colours },
	set: (key: string, value: string) => {
		if (key === 'free') keep((JSON.parse(value) as FreeDrawing[])[0]!);
		else if (key === 'colours') set('colours', value);
	}
});
