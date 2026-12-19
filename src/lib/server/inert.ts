// Headers for anything gro passes on that it did not make (an outside page, a picture, an icon, a dropped file):
// opened on its own at gro's address it runs nothing (sandboxed, no scripts) and is taken as the type given, never
// guessed (security review, 2026-11-22). Reading it with fetch or showing it in an <img> is unchanged.
export const INERT = { 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'x-content-type-options': 'nosniff' } as const;
