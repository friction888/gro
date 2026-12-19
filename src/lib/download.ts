// Handing the owner a file made on the page (a PNG, SVG, GIF, video…): one way for every tool (code review,
// 2026-11-22; it was written out seven times).

/** Save `blob` as `name` through the browser's own download. */
export function download(blob: Blob, name: string) {
	const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
