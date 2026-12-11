"use client";

import Link from "next/link";
import { useState } from "react";

import { Page } from "@/components/layout/page";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, ErrorNote, LoadingList } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { usePolling } from "@/hooks/use-polling";
import { useResource } from "@/hooks/use-resource";
import { formatDate } from "@/lib/format";
import { listDocuments } from "@/services/document.service";
import type { ProcessingStatus, UserDocument } from "@/types/api";

import { DocumentActions } from "./document-actions";
import { FileBadge } from "./file-badge";
import { StatusBadge } from "./status-badge";
import { anyBusy, currentVersion, isBusy, latestVersion } from "./versions";

const filters = {
  All: () => true,
  Ready: (status: ProcessingStatus) => status === "READY",
  Processing: isBusy,
  Failed: (status: ProcessingStatus) => status === "FAILED",
};

type Filter = keyof typeof filters;

const filterNames = Object.keys(filters) as Filter[];

export function DocumentList() {
  const { data, error, reload } = useResource(listDocuments);
  usePolling(anyBusy(data?.documents) || Boolean(data?.pendingDeletions.length), reload);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const shown = data?.documents.filter(
    (document) =>
      document.title.toLowerCase().includes(search.trim().toLowerCase()) &&
      filters[filter](latestVersion(document).status),
  );

  return (
    <Page
      title="Documents"
      actions={
        <ButtonLink href="/documents/upload">
          <Icon name="upload" className="size-4" />
          Upload documents
        </ButtonLink>
      }
    >
      <ErrorNote message={error} onRetry={reload} />
      {!data && !error && <LoadingList />}
      {data && data.documents.length === 0 && (
        <EmptyState
          title="No documents yet"
          action={<ButtonLink href="/documents/upload">Upload your first document</ButtonLink>}
        >
          Upload a PDF, Word or text file to start asking questions.
        </EmptyState>
      )}
      {data && data.documents.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <label className="relative min-w-0 flex-1 basis-60">
            <span className="sr-only">Search documents</span>
            <Icon
              name="search"
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name"
              className="w-full rounded-md border border-border bg-surface py-2 pr-3 pl-9 focus-visible:outline-2 focus-visible:outline-accent"
            />
          </label>
          <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-1">
            {filterNames.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === filter}
                onClick={() => setFilter(name)}
                className="min-h-10 rounded-md px-3 text-sm text-muted transition hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent aria-pressed:bg-accent-soft aria-pressed:font-medium aria-pressed:text-accent"
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      )}
      {shown?.length === 0 && data && data.documents.length > 0 && (
        <EmptyState title="No matching documents">Try another name or status.</EmptyState>
      )}
      <ul className="space-y-3">
        {shown?.map((document) => (
          <DocumentRow key={document.id} document={document} onChange={reload} />
        ))}
      </ul>
      {data && data.pendingDeletions.length > 0 && (
        <section className="mt-8">
          <h2 className="font-medium">Being deleted</h2>
          <p className="mb-3 text-sm text-muted">
            These are already hidden from chats. Some of their data could not be removed yet, so
            ViralLens keeps trying.
          </p>
          <ul className="space-y-1 text-sm">
            {data.pendingDeletions.map(({ id, title, reason }) => (
              <li key={id} className="break-words">
                {title}
                {reason && <span className="text-muted"> – {reason}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}

interface DocumentRowProps {
  document: UserDocument;
  onChange: () => void;
}

function DocumentRow({ document, onChange }: DocumentRowProps) {
  const latest = latestVersion(document);
  const current = currentVersion(document);
  return (
    <li>
      <Card className="flex flex-wrap items-center gap-4 transition hover:border-accent">
        <FileBadge fileName={latest.fileName} />
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link
              href={`/documents/${document.id}`}
              className="font-medium break-all underline-offset-4 hover:underline"
            >
              {document.title}
            </Link>
            <StatusBadge status={latest.status} />
          </div>
          <p className="mt-1 text-sm text-muted">
            Version {latest.versionNumber} (latest), uploaded {formatDate(latest.uploadedAt)}
            {current &&
              current.id !== latest.id &&
              `. Answers still use version ${current.versionNumber}`}
          </p>
          {isBusy(latest.status) && (
            <p className="mt-1 text-sm text-warning">
              Reading the file. This page updates by itself.
            </p>
          )}
          {latest.errorMessage && <p className="mt-1 text-sm text-danger">{latest.errorMessage}</p>}
        </div>
        <DocumentActions document={document} onChanged={onChange} onDeleted={onChange} />
      </Card>
    </li>
  );
}
