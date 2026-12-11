"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api/api-error";
import { createChat } from "@/services/chat.service";

interface AskButtonProps {
  documentId: string;
  onError: (message: string | undefined) => void;
}

/** Starts a chat about one document. */
export function AskButton({ documentId, onError }: AskButtonProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function ask() {
    setBusy(true);
    onError(undefined);
    try {
      router.push(`/chat/${(await createChat([documentId])).id}`);
    } catch (reason) {
      onError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button onClick={() => void ask()} disabled={busy}>
      {busy ? "Opening…" : "Ask"}
    </Button>
  );
}
