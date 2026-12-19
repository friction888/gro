// Google fonts on the page (style's Fonts, letter): asked for once per page, through gro (/api/fonts), never from
// Google. The stylesheet is put on the page; its text is given back (the weights it has, the files to put in a file).

const loaded = new Map<string, Promise<string>>();
export function loadFont(name: string): Promise<string> {
	if (!loaded.has(name))
		loaded.set(
			name,
			fetch(`/api/fonts?family=${encodeURIComponent(name)}`)
				.then((r) => (r.ok ? r.text() : ''))
				.catch(() => '')
				.then((css) => {
					if (css) document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
					return css;
				})
		);
	return loaded.get(name)!;
}

/** The font's file at a weight (the nearest block to it) as an @font-face rule with the file written in, so an SVG
 * carries its letters with it; '' when the font could not be had. */
export async function fontFaceIn(name: string, weight: number): Promise<string> {
	const css = await loadFont(name);
	const blocks = [...css.matchAll(/@font-face\s*{[^}]*}/g)].map((m) => m[0]);
	const at = (b: string) => Number(b.match(/font-weight:\s*(\d+)/)?.[1] ?? 400);
	const block = blocks.sort((a, b) => Math.abs(at(a) - weight) - Math.abs(at(b) - weight))[0];
	const url = block?.match(/url\(([^)]+)\)/)?.[1];
	if (!url) return '';
	try {
		const blob = await (await fetch(url)).blob();
		const data = await new Promise<string>((ok) => {
			const r = new FileReader();
			r.onload = () => ok(String(r.result));
			r.readAsDataURL(blob);
		});
		return `@font-face{font-family:'${name}';font-weight:${weight};src:url(${data}) format('woff2');}`;
	} catch {
		return '';
	}
}
