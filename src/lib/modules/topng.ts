// A picture as a PNG, for saving and for Send to… (the page's work: it needs a canvas).
export const canvasPng = (c: HTMLCanvasElement) => new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));

/** An SVG file drawn at its own size; `smooth` false keeps pixel art's squares sharp. */
export async function svgPng(svg: string, smooth = true): Promise<Blob | null> {
	const img = new Image();
	img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
	await img.decode();
	const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
	const g = c.getContext('2d')!;
	g.imageSmoothingEnabled = smooth;
	g.drawImage(img, 0, 0);
	URL.revokeObjectURL(img.src);
	return canvasPng(c);
}
