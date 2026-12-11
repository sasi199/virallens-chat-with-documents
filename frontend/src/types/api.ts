// Mirrors the backend's responses. The apps are independent, so keep both in sync.

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiFailure {
  success: false;
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface HealthStatus {
  status: "ok";
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface User {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
}

export type ProcessingStatus = "PENDING" | "PROCESSING" | "READY" | "FAILED";

export interface DocumentVersion {
  id: string;
  versionNumber: number;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  status: ProcessingStatus;
  errorMessage: string | null;
  pageCount: number | null;
  uploadedAt: string;
  /** True for the one version used to answer questions. */
  isCurrent: boolean;
}

export interface UserDocument {
  id: string;
  title: string;
  createdAt: string;
  /** Newest first. Never empty. */
  versions: DocumentVersion[];
}

export interface PendingDeletion {
  id: string;
  title: string;
  requestedAt: string;
  reason: string | null;
}

export interface DocumentList {
  documents: UserDocument[];
  pendingDeletions: PendingDeletion[];
}

export interface ChatSession {
  id: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
  documents: { id: string; title: string }[];
}

export interface Citation {
  marker: number;
  documentId: string;
  versionId: string;
  documentTitle: string;
  versionNumber: number;
  mimeType: string;
  pageNumber: number | null;
  passageNumber: number;
  quote: string;
}

export interface ChatMessage {
  id: string;
  role: "USER" | "ASSISTANT";
  kind: "question" | "answer" | "not_found" | "removed";
  content: string;
  createdAt: string;
  citations: Citation[];
}
