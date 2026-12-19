// A module's own window (Palettes, Vector Sketch) is moved to the end of <body>: out of its tile, so pressing,
// dragging or right-clicking in it never reaches the tile (which would start a drag or open its menu).
export function toBody(node: HTMLElement) {
	document.body.appendChild(node);
	return { destroy: () => node.remove() };
}

/** Moved into another element (a creative tool's saving into its window's title row), once everything is on the page
 * (the element may be bound only after this one is made); taken out again when gone. */
export function into(node: HTMLElement, target: (() => HTMLElement | undefined) | undefined) {
	let gone = false;
	queueMicrotask(() => !gone && target?.()?.appendChild(node));
	return { destroy: () => ((gone = true), node.remove()) };
}
