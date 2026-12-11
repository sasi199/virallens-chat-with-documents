import type { DocumentVersion, ProcessingStatus, UserDocument } from "@/types/api";

/** The newest upload. It may still be processing, or have failed. */
export function latestVersion(document: UserDocument): DocumentVersion {
  return document.versions[0];
}

/** The version that answers questions, if any is ready. */
export function currentVersion(document: UserDocument): DocumentVersion | undefined {
  return document.versions.find(({ isCurrent }) => isCurrent);
}

export function isBusy(status: ProcessingStatus): boolean {
  return status === "PENDING" || status === "PROCESSING";
}

export function anyBusy(documents: UserDocument[] = []): boolean {
  return documents.some((document) => isBusy(latestVersion(document).status));
}
