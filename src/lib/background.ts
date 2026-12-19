// A dashboard's background picture (owner's call, 2026-10-01), for the Settings window and the Settings tile's quick
// settings (2026-10-16): a file is shrunk here (at most 2560 px wide, as JPEG) before gro's server keeps it; an
// address is fetched by the server. Each answers with the picture's new value for the look, or a problem in words.

import { send } from '#lib/send.js';

type Got = { set: string } | { problem: string };

async function shrink(file: File): Promise<Blob> {
	const img = await createImageBitmap(file);
	const s = Math.min(1, 2560 / img.width);
	const c = new OffscreenCanvas(Math.round(img.width * s), Math.round(img.height * s));
	c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
	return c.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
}

const at = (dashboard: string) => `/api/background?d=${encodeURIComponent(dashboard)}`;

async function got(r: Response | null): Promise<Got> {
	if (!r?.ok) return { problem: (await r?.json().catch(() => null))?.message ?? 'The picture could not be kept.' };
	return { set: (await r.json()).set };
}

export async function pictureFromFile(dashboard: string, file: File): Promise<Got> {
	const blob = await shrink(file).catch(() => null);
	if (!blob) return { problem: 'That is not a picture gro can use.' };
	return got(await fetch(at(dashboard), { method: 'PUT', headers: { 'content-type': blob.type }, body: blob }).catch(() => null));
}

export async function pictureFromUrl(dashboard: string, url: string): Promise<Got> {
	return got(await fetch(at(dashboard), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }) }).catch(() => null));
}

export const removePicture = (dashboard: string) => send(at(dashboard), 'DELETE').catch(() => null);
