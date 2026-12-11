"use client";

import Link from "next/link";
import { useState, type DragEvent } from "react";

import { Page } from "@/components/layout/page";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { usePolling } from "@/hooks/use-polling";
import { useResource } from "@/hooks/use-resource";
import { errorMessage } from "@/lib/api/api-error";
import { formatSize } from "@/lib/format";
import { listDocuments, uploadDocument } from "@/services/document.service";
import type { UserDocument } from "@/types/api";

import { ACCEPTED_FILES, fileProblem } from "./file-rules";
import { StatusBadge } from "./status-badge";
import { isBusy, latestVersion } from "./versions";

interface Upload {
  key: string;
  file: File;
  percent: number;
  error?: string;
  /** Set once the file has been uploaded. */
  document?: UserDocument;
}

export function UploadForm() {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const { data, reload } = useResource(listDocuments);

  /** The newest known state of an uploaded document. */
  const refreshed = (document?: UserDocument) =>
    data?.documents.find(({ id }) => id === document?.id) ?? document;

  const processing = uploads.some(({ document }) => {
    const known = refreshed(document);
    return known !== undefined && isBusy(latestVersion(known).status);
  });
  usePolling(processing, reload);

  function update(key: string, change: Partial<Upload>) {
    setUploads((all) => all.map((item) => (item.key === key ? { ...item, ...change } : item)));
  }

  async function add(files: File[]) {
    const added = files.map((file): Upload => ({
      key: crypto.randomUUID(),
      file,
      percent: 0,
      error: fileProblem(file),
    }));
    setUploads((all) => [...added, ...all]);

    for (const { key, file, error } of added) {
      if (error) continue;
      try {
        const document = await uploadDocument(file, (percent) => update(key, { percent }));
        update(key, { percent: 100, document });
      } catch (reason) {
        update(key, { error: errorMessage(reason) });
      }
    }
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void add([...event.dataTransfer.files]);
  }

  return (
    <Page title="Upload documents" description="PDF, DOCX or TXT, up to 10 MB each">
      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
        className={`block cursor-pointer rounded-lg border-2 border-dashed px-6 py-20 text-center transition focus-within:outline-2 focus-within:outline-accent hover:border-accent ${dragging ? "border-accent bg-accent-soft" : "border-border bg-surface"}`}
      >
        <Icon name="upload" className="mx-auto mb-3 size-8 text-accent" />
        <span className="font-medium text-accent">Choose files</span>
        <span className="text-muted"> or drop them here</span>
        <input
          type="file"
          multiple
          accept={ACCEPTED_FILES}
          className="sr-only"
          onChange={(event) => {
            void add([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
      </label>

      <ul className="mt-6 space-y-3" aria-live="polite">
        {uploads.map((upload) => (
          <UploadRow key={upload.key} upload={upload} document={refreshed(upload.document)} />
        ))}
      </ul>
    </Page>
  );
}

function UploadRow({ upload, document }: { upload: Upload; document?: UserDocument }) {
  const { file, percent, error } = upload;
  const version = document && latestVersion(document);
  const problem = error ?? version?.errorMessage;
  return (
    <li>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 break-all">
            {document ? (
              <Link
                href={`/documents/${document.id}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                {file.name}
              </Link>
            ) : (
              <span className="font-medium">{file.name}</span>
            )}
            <span className="ml-2 text-sm text-muted">{formatSize(file.size)}</span>
          </p>
          {version && (
            <span className="flex items-center gap-3">
              <StatusBadge status={version.status} />
              {version.status === "READY" && (
                <ButtonLink href="/chat/new" variant="secondary">
                  Ask
                </ButtonLink>
              )}
            </span>
          )}
          {!version && !error && (
            <span className="text-sm text-muted">
              {percent === 100 ? "Saving…" : `Uploading ${percent}%`}
            </span>
          )}
        </div>
        {!version && !error && (
          <progress
            value={percent}
            max={100}
            aria-label={`Upload of ${file.name}`}
            className="mt-3 h-1.5 w-full accent-accent"
          />
        )}
        {problem && <p className="mt-2 text-sm text-danger">{problem}</p>}
      </Card>
    </li>
  );
}
