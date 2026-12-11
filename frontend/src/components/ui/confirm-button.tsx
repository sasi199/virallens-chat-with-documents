"use client";

import { useRef, useState } from "react";

import { errorMessage } from "@/lib/api/api-error";

import { Button } from "./button";
import { ErrorNote } from "./feedback";

interface ConfirmButtonProps {
  label: string;
  title: string;
  description: string;
  onConfirm: () => Promise<void>;
}

/** A button for actions that cannot be undone. */
export function ConfirmButton({ label, title, description, onConfirm }: ConfirmButtonProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function confirm() {
    setBusy(true);
    setError(undefined);
    try {
      await onConfirm();
      dialog.current?.close();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="danger" onClick={() => dialog.current?.showModal()}>
        {label}
      </Button>
      <dialog
        ref={dialog}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-lg border border-border bg-surface p-6 text-foreground backdrop:bg-black/50"
      >
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-2 mb-5 text-sm text-muted">{description}</p>
        <ErrorNote message={error} />
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="secondary" onClick={() => dialog.current?.close()} disabled={busy}>
            Cancel
          </Button>
          <Button variant="dangerSolid" onClick={() => void confirm()} disabled={busy}>
            {busy ? "Working…" : label}
          </Button>
        </div>
      </dialog>
    </>
  );
}
