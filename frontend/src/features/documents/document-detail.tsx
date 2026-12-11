"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";

import { Page } from "@/components/layout/page";
import { Card } from "@/components/ui/card";
import { ErrorNote, Loading } from "@/components/ui/feedback";
import { usePolling } from "@/hooks/use-polling";
import { useResource } from "@/hooks/use-resource";
import { formatDate, formatSize } from "@/lib/format";
import { fileUrl, getDocument } from "@/services/document.service";
import type { DocumentVersion } from "@/types/api";

import { DocumentActions } from "./document-actions";
import { FileBadge } from "./file-badge";
import { StatusBadge } from "./status-badge";
import { anyBusy, latestVersion } from "./versions";

export function DocumentDetail({ id }: { id: string }) {
  const router = useRouter();
  const load = useCallback((signal: AbortSignal) => getDocument(id, signal), [id]);
  const { data: document, error, reload } = useResource(load);
  usePolling(document !== undefined && anyBusy([document]), reload);

  if (!document) {
    return (
      <Page title="Document">
        {error ? <ErrorNote message={error} onRetry={reload} /> : <Loading />}
      </Page>
    );
  }

  const latest = latestVersion(document);

  return (
    <Page
      title={document.title}
      description={`Added ${formatDate(document.createdAt)}`}
      actions={
        <DocumentActions
          document={document}
          onChanged={reload}
          onDeleted={() => router.push("/documents")}
        />
      }
    >
      <ErrorNote message={error} />
      <h2 className="mb-3 text-lg font-medium">Versions</h2>
      <ul className="space-y-3">
        {document.versions.map((version) => (
          <VersionRow
            key={version.id}
            documentId={id}
            version={version}
            isLatest={version.id === latest.id}
          />
        ))}
      </ul>
    </Page>
  );
}

interface VersionRowProps {
  documentId: string;
  version: DocumentVersion;
  isLatest: boolean;
}

function VersionRow({ documentId, version, isLatest }: VersionRowProps) {
  const details = [
    version.fileName,
    formatSize(version.fileSizeBytes),
    version.pageCount && `${version.pageCount} ${version.pageCount === 1 ? "page" : "pages"}`,
    `uploaded ${formatDate(version.uploadedAt)}`,
  ].filter(Boolean);

  return (
    <li>
      <Card className="flex flex-wrap items-center gap-4">
        <FileBadge fileName={version.fileName} />
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="font-medium">
              Version {version.versionNumber}
              {isLatest && " (latest)"}
            </h3>
            <StatusBadge status={version.status} />
            {version.isCurrent && (
              <span className="text-sm font-medium text-accent">Used for answers</span>
            )}
          </div>
          <p className="mt-1 text-sm break-words text-muted">{details.join(", ")}</p>
          {version.errorMessage && (
            <p className="mt-1 text-sm text-danger">{version.errorMessage}</p>
          )}
        </div>
        <div className="flex gap-3">
          <a
            href={fileUrl(documentId, version.id)}
            target="_blank"
            rel="noreferrer"
            className="self-center text-sm font-medium text-accent underline underline-offset-4"
          >
            Open file
          </a>
        </div>
      </Card>
    </li>
  );
}
