// A module's script as the browser runs it (owner, 2026-10-27): JavaScript as written, TypeScript with its type words
// taken out by Sucrase (loaded only when a TypeScript module runs; types are not checked). Shared by Advanced and
// sealed-off modules.
import type { Code } from '#lib/modules/simple.js';

export async function scriptOf(code: Code): Promise<string> {
	if (code.lang !== 'ts') return code.js;
	const { transform } = await import('sucrase');
	return transform(code.js, { transforms: ['typescript'], disableESTransforms: true }).code;
}
