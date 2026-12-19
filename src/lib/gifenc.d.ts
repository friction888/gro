// gifenc (owner OK 2026-10-30, for motion's GIFs) ships without types: the three calls gro uses.
declare module 'gifenc' {
	export function GIFEncoder(): { writeFrame(index: Uint8Array, w: number, h: number, opts: { palette: number[][]; delay?: number; repeat?: number }): void; finish(): void; bytes(): Uint8Array };
	export function quantize(rgba: Uint8ClampedArray, max: number): number[][];
	export function applyPalette(rgba: Uint8ClampedArray, palette: number[][]): Uint8Array;
}
