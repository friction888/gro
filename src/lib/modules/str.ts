// Reading services' answers: a string, or '' for anything else. Pure.
export const str = (v: unknown) => (typeof v === 'string' ? v : '');
