"use client";

import { useRef, useState, type ChangeEvent } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Icon } from "@/components/ui/icon";
import { errorMessage } from "@/lib/api/api-error";
import { deleteDocument, replaceDocument, retryVersion } from "@/services/document.service";
import type { UserDocument } from "@/types/api";

import { AskButton } from "./ask-button";
import { ACCEPTED_FILES, fileProblem } from "./file-rules";
import { currentVersion, latestVersion } from "./versions";

interface DocumentActionsProps {
  document: UserDocument;
  /** Called when the document may have changed on the server. */
  onChanged: () => void;
  onDeleted: () => void;
}

/** Ask, retry, replace and delete, for one document. */
export function DocumentActions({ document, onChanged, onDeleted }: DocumentActionsProps) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"retry" | "replace">();
  const [error, setError] = useState<string>();
  const latest = latestVersion(document);

  async function run(action: "retry" | "replace", request: () => Promise<unknown>) {
    setBusy(action);
    setError(undefined);
    try {
      await request();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(undefined);
      // Also after an error, which may mean that what is shown here is out of date.
      onChanged();
    }
  }

  async function replace(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const problem = fileProblem(file);
    setError(problem);
    if (problem) return;

    await run("replace", () => replaceDocument(document.id, file));
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <input
          ref={input}
          type="file"
          accept={ACCEPTED_FILES}
          onChange={(event) => void replace(event)}
          aria-label={`New version of ${document.title}`}
          hidden
        />
        {currentVersion(document) && <AskButton documentId={document.id} onError={setError} />}
        {latest.status === "FAILED" && (
          <Button
            variant={currentVersion(document) ? "secondary" : "primary"}
            onClick={() => void run("retry", () => retryVersion(document.id, latest.id))}
            disabled={busy !== undefined}
          >
            <Icon name="retry" className="size-4" />
            {busy === "retry" ? "Retrying…" : "Retry"}
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => input.current?.click()}
          disabled={busy !== undefined}
        >
          {busy === "replace" ? "Uploading…" : "Replace"}
        </Button>
        <ConfirmButton
          label="Delete"
          title={`Delete “${document.title}”?`}
          description="All versions will be permanently deleted, and answers that quote this document will be removed from your chats."
          onConfirm={async () => {
            await deleteDocument(document.id);
            onDeleted();
          }}
        />
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
