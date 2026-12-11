export const ACCEPTED_FILES = ".pdf,.docx,.txt";

// The API enforces its own limit (MAX_UPLOAD_MB). This one only gives faster feedback.
const MAX_MB = 10;

/** Why a file cannot be uploaded, or undefined if it looks fine. */
export function fileProblem(file: File): string | undefined {
  const extension = `.${file.name.split(".").pop()?.toLowerCase()}`;
  if (!ACCEPTED_FILES.split(",").includes(extension)) {
    return "Only PDF, DOCX and TXT files are supported";
  }
  if (file.size === 0) return "The file is empty";
  if (file.size > MAX_MB * 1024 * 1024) return `Files can be up to ${MAX_MB} MB`;
  return undefined;
}
