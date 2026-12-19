// Your own modules (owner, 2026-10-27): a module written in Advanced, saved under a name and an icon (My modules), placed
// as often as wanted (every copy runs the one code, each with its own settings), shared as a `.gro-module` file. One
// from someone else's file is `imported` and runs sealed off (SealedModule.svelte). Kept by gro's server
// (src/lib/server/mymodules.ts). The rules here are pure.
import { z } from 'zod';
import type { IconName } from '#lib/Icon.svelte';

/** The icons an own module can wear (gro's own line icons). */
export const OWN_ICONS: IconName[] = ['code', 'sparkle', 'star', 'heartbeat', 'globe', 'clock', 'calendar', 'note', 'image', 'play', 'box', 'house', 'pen', 'palette', 'book', 'send', 'activity', 'shield'];

const Code = z.object({ html: z.string().max(200_000), css: z.string().max(200_000), js: z.string().max(500_000), lang: z.enum(['js', 'ts']).optional() });
export const OwnModule = z.object({
	id: z.string().regex(/^[a-z0-9-]{1,60}$/),
	name: z.string().trim().min(1).max(40),
	icon: z.string().max(40).default('code'),
	description: z.string().max(300).default(''),
	code: Code,
	imported: z.boolean().default(false),
	created: z.number().default(0)
});
export type OwnModule = z.infer<typeof OwnModule>;

/** The icon to show: its own when gro has it, else the code mark. */
export const iconOf = (m: { icon: string }): IconName => ((OWN_ICONS as string[]).includes(m.icon) ? (m.icon as IconName) : 'code');

/** An own module as a `.gro-module` file: what it is, made to share (no id, nothing of the owner's). */
export function toFile(m: OwnModule): string {
	return JSON.stringify({ gro: 'module', version: 1, name: m.name, icon: m.icon, description: m.description, code: m.code }, null, '\t');
}

const File = z.object({ gro: z.literal('module'), version: z.literal(1), name: z.string().trim().min(1).max(40), icon: z.string().max(40).default('code'), description: z.string().max(300).default(''), code: Code });
/** A `.gro-module` file read: its name, icon, description and code. Throws when it is not one. */
export function fromFile(text: string): Pick<OwnModule, 'name' | 'icon' | 'description' | 'code'> {
	let json: unknown;
	try {
		json = JSON.parse(text);
	} catch {
		throw new Error('That is not a gro module file.');
	}
	const r = File.safeParse(json);
	if (!r.success) throw new Error('That is not a gro module file.');
	const { name, icon, description, code } = r.data;
	return { name, icon, description, code };
}

/** A file name for it: its name in lowercase letters, digits and dashes. */
export const fileName = (m: { name: string }) => `${m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'module'}.gro-module`;
