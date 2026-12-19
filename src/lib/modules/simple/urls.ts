// Links and pictures made safe, and which pictures are the owner's own.

/** Text made safe to put in HTML. */
export const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Only web addresses are allowed as links (no javascript: and the like). */
export const safeUrl = (s: string) => {
	try {
		const u = new URL(s);
		return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
	} catch {
		return '';
	}
};

/** A picture gro keeps: in its picture store (/api/images/…) or, from before, written in as data. Nothing else
 * (no other address) is shown as an own picture. */
/** `/plus.svg`: gro's own "+" (static/plus.svg), for the Plus modules that became an Icon / Logo / Pic (2026-10-21). */
export const isPicture = (s: unknown) => typeof s === 'string' && (s.startsWith('data:image/') || /^\/api\/images\/[0-9a-f-]{32,36}$/.test(s) || s === '/plus.svg');

/** A bookmark's icon is a picture of the owner's own, from a file or a web address ('picture'). */
export const ownPicture = (v: Record<string, unknown>) => v.iconSource === 'icon' || v.iconSource === 'file' || v.iconSource === 'picture';
/** A one-colour icon from a set: it takes the icon colour (an app icon or a picture keeps its own). */
export const monoIcon = (v: Record<string, unknown>) => (v.iconSource === 'icon' || v.face === 'icon') && v.iconMono === true; // a bookmark's Icon, or Icon / Logo / Pic's
