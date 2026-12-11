"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Page } from "@/components/layout/page";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, ErrorNote, Loading } from "@/components/ui/feedback";
import { anyBusy } from "@/features/documents/versions";
import { usePolling } from "@/hooks/use-polling";
import { useResource } from "@/hooks/use-resource";
import { errorMessage } from "@/lib/api/api-error";
import { createChat } from "@/services/chat.service";
import { listDocuments } from "@/services/document.service";

import { DocumentPicker } from "./document-picker";

export function NewChat() {
  const router = useRouter();
  const { data, error, reload } = useResource(listDocuments);
  usePolling(anyBusy(data?.documents), reload);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [startError, setStartError] = useState<string>();

  // A document may be deleted after it was selected here.
  const available = selected.filter((id) => data?.documents.some((item) => item.id === id));

  async function start() {
    setBusy(true);
    setStartError(undefined);
    try {
      router.push(`/chat/${(await createChat(available)).id}`);
    } catch (reason) {
      setStartError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page title="New chat" description="Choose the documents to ask about">
      <ErrorNote message={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && data.documents.length === 0 && (
        <EmptyState
          title="No documents yet"
          action={<ButtonLink href="/documents/upload">Upload documents</ButtonLink>}
        >
          Upload a document first, then come back to ask about it.
        </EmptyState>
      )}
      {data && data.documents.length > 0 && (
        <Card className="max-w-2xl space-y-5">
          <DocumentPicker documents={data.documents} selected={available} onChange={setSelected} />
          <ErrorNote message={startError} />
          <Button onClick={() => void start()} disabled={busy || available.length === 0}>
            {busy ? "Starting…" : "Start chat"}
          </Button>
        </Card>
      )}
    </Page>
  );
}
