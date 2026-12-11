import type { ZodType } from 'zod';

import { AppError } from './app-error.js';

/** Returns the parsed value, or throws a 400 that names each invalid field. */
export function validate<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value ?? {});
  if (result.success) return result.data;

  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    fields[issue.path.join('.') || 'request'] ??= issue.message;
  }
  throw new AppError(400, 'VALIDATION_ERROR', Object.values(fields).join('. '), fields);
}
