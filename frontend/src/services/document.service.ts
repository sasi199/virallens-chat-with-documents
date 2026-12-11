import { env } from "@/config/env";
import { apiClient } from "@/lib/api/client";
import type { DocumentList, UserDocument } from "@/types/api";

type DocumentData = { document: UserDocument };

export const listDocuments = (signal: AbortSignal) =>
  apiClient.get<DocumentList>("/documents", { signal });

export const getDocument = async (id: string, signal: AbortSignal) =>
  (await apiClient.get<DocumentData>(`/documents/${id}`, { signal })).document;

export const uploadDocument = async (file: File, onProgress: (percent: number) => void) => {
  const { documents } = await apiClient.upload<{ documents: UserDocument[] }>(
    "/documents",
    "files",
    file,
    onProgress,
  );
  return documents[0];
};

export const replaceDocument = (id: string, file: File) =>
  apiClient.upload<DocumentData>(`/documents/${id}/versions`, "file", file);

export const retryVersion = (id: string, versionId: string) =>
  apiClient.post<DocumentData>(`/documents/${id}/versions/${versionId}/retry`);

export const deleteDocument = (id: string) =>
  apiClient.delete<{ status: "deleted" | "cleanup_pending" }>(`/documents/${id}`);

/** Link to the original file. PDF viewers jump to the page in the fragment. */
export function fileUrl(documentId: string, versionId: string, pageNumber?: number | null) {
  const page = pageNumber ? `#page=${pageNumber}` : "";
  return `${env.apiUrl}/documents/${documentId}/versions/${versionId}/file${page}`;
}
