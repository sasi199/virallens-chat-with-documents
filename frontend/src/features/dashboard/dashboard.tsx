"use client";

import Link from "next/link";

import { Page } from "@/components/layout/page";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, ErrorNote, LoadingList } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { useUser } from "@/features/auth/auth-provider";
import { FileBadge } from "@/features/documents/file-badge";
import { StatusBadge } from "@/features/documents/status-badge";
import { anyBusy, isBusy, latestVersion } from "@/features/documents/versions";
import { usePolling } from "@/hooks/use-polling";
import { useResource } from "@/hooks/use-resource";
import { formatDate } from "@/lib/format";
import { listChats } from "@/services/chat.service";
import { listDocuments } from "@/services/document.service";

const RECENT = 5;

export function Dashboard() {
  const user = useUser();
  const { data, error, reload } = useResource(listDocuments);
  usePolling(anyBusy(data?.documents), reload);

  return (
    <Page
      title={user.name ? `Hello, ${user.name}` : "Dashboard"}
      actions={
        <>
          <ButtonLink href="/documents/upload" variant="secondary">
            <Icon name="upload" className="size-4" />
            Upload documents
          </ButtonLink>
          <ButtonLink href="/chat/new">
            <Icon name="plus" className="size-4" />
            Start new chat
          </ButtonLink>
        </>
      }
    >
      <ErrorNote message={error} onRetry={reload} />
      {!data && !error && <LoadingList />}
      {data && <Overview documents={data.documents} />}
    </Page>
  );
}

function Overview({ documents }: Pick<Awaited<ReturnType<typeof listDocuments>>, "documents">) {
  const statuses = documents.map((document) => latestVersion(document).status);
  const counts = [
    { label: "Total documents", value: documents.length },
    { label: "Processing", value: statuses.filter(isBusy).length },
    { label: "Completed", value: statuses.filter((status) => status === "READY").length },
    { label: "Failed", value: statuses.filter((status) => status === "FAILED").length },
  ];

  return (
    <>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {counts.map(({ label, value }) => (
          <div key={label} className="rounded-lg border border-border bg-surface px-5 py-4">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-3xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-10 grid gap-8 lg:grid-cols-5">
        <section className="min-w-0 lg:col-span-3">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-lg font-medium">Recent documents</h2>
            {documents.length > RECENT && (
              <Link href="/documents" className="text-sm font-medium text-accent underline">
                See all
              </Link>
            )}
          </div>
          {documents.length === 0 ? (
            <EmptyState
              title="No documents yet"
              action={<ButtonLink href="/documents/upload">Upload your first document</ButtonLink>}
            >
              Upload a PDF, Word or text file to start asking questions.
            </EmptyState>
          ) : (
            <Card className="p-0!">
              <ul className="divide-y divide-border">
                {documents.slice(0, RECENT).map((document) => (
                  <li key={document.id} className="flex items-center gap-4 px-5 py-3">
                    <FileBadge fileName={latestVersion(document).fileName} />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/documents/${document.id}`}
                        className="block truncate font-medium underline-offset-4 hover:underline"
                      >
                        {document.title}
                      </Link>
                      <p className="text-sm text-muted">{formatDate(document.createdAt)}</p>
                    </div>
                    <StatusBadge status={latestVersion(document).status} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </section>
        <RecentChats />
      </div>
    </>
  );
}

function RecentChats() {
  const { data: chats, error } = useResource(listChats);
  return (
    <section className="min-w-0 lg:col-span-2">
      <h2 className="mb-3 text-lg font-medium">Recent chats</h2>
      <ErrorNote message={error} />
      {chats?.length === 0 && (
        <p className="text-sm text-muted">Your questions and answers will appear here.</p>
      )}
      <ul className="space-y-2">
        {chats?.slice(0, RECENT).map(({ id, title, updatedAt }) => (
          <li key={id}>
            <Link
              href={`/chat/${id}`}
              className="flex items-start gap-3 rounded-md px-3 py-2.5 transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Icon name="chat" className="mt-0.5 size-5 text-muted" />
              <span className="min-w-0">
                <span className="line-clamp-2 font-medium break-words">{title ?? "New chat"}</span>
                <span className="text-sm text-muted">{formatDate(updatedAt)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
