export type FormState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;

// What was typed, to fill the form again after an error. Never the password.
export const keep = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([k, v]) => k !== 'password' && typeof v === 'string')) as Record<string, string>;
