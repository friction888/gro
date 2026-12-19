// The page's way into gro's picture store (src/lib/server/images.ts): a picture (a file's bytes, or a data:
// address) kept on gro's server, and its address back. If the server cannot take it, the data: address is kept
// as it was (the server moves it out on the next save anyway).
export async function keepPicture(picture: Blob | string): Promise<string> {
	const blob = typeof picture === 'string' ? await (await fetch(picture)).blob() : picture;
	const res = await fetch('/api/images', { method: 'POST', headers: { 'content-type': blob.type || 'image/png' }, body: blob }).catch(() => null);
	if (res?.ok) return (await res.json()).url;
	return typeof picture === 'string' ? picture : await new Promise<string>((ok) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.readAsDataURL(blob); });
}
