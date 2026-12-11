"use client";

import Link from "next/link";

import { Page } from "@/components/layout/page";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState, ErrorNote, LoadingList } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { useResource } from "@/hooks/use-resource";
import { formatDate } from "@/lib/format";
import { deleteChat, listChats } from "@/services/chat.service";

export function ChatList() {
  const { data: chats, error, reload } = useResource(listChats);

  return (
    <Page
      title="Chats"
      actions={
        <ButtonLink href="/chat/new">
          <Icon name="plus" className="size-4" />
          New chat
        </ButtonLink>
      }
    >
      <ErrorNote message={error} onRetry={reload} />
      {!chats && !error && <LoadingList />}
      {chats?.length === 0 && (
        <EmptyState title="No chats yet">
          Start a chat to ask questions about your documents.
        </EmptyState>
      )}
      <ul className="space-y-3">
        {chats?.map(({ id, title, updatedAt, documents }) => (
          <li key={id}>
            <Card className="flex flex-wrap items-center gap-4 transition hover:border-accent">
              <div className="min-w-0 flex-1 basis-56">
                <Link
                  href={`/chat/${id}`}
                  className="font-medium break-words underline-offset-4 hover:underline"
                >
                  {title ?? "New chat"}
                </Link>
                <p className="mt-1 text-sm break-words text-muted">
                  {formatDate(updatedAt)}
                  {documents.length > 0 &&
                    `, about ${documents.map((document) => document.title).join(", ")}`}
                </p>
              </div>
              <ConfirmButton
                label="Delete"
                title="Delete this chat?"
                description="Its questions and answers will be permanently deleted. Your documents are kept."
                onConfirm={async () => {
                  await deleteChat(id);
                  reload();
                }}
              />
            </Card>
          </li>
        ))}
      </ul>
    </Page>
  );
}
