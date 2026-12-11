export class ApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    /** HTTP status, or undefined when the server could not be reached. */
    public readonly status?: number,
    /** Messages by field name, for validation errors. */
    public readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** A message that can be shown to the user. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again";
}
