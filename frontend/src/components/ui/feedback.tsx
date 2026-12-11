import type { ReactNode } from "react";

import { Button } from "./button";

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <p role="status" className="flex items-center gap-3 py-8 text-sm text-muted">
      <span
        aria-hidden
        className="size-4 animate-spin rounded-full border-2 border-border border-t-accent"
      />
      {label}
    </p>
  );
}

/** Placeholder rows while a list loads. */
export function LoadingList() {
  return (
    <div role="status" className="animate-pulse space-y-3">
      <span className="sr-only">Loading…</span>
      {[0, 1, 2].map((row) => (
        <div key={row} className="h-24 rounded-lg border border-border bg-surface" />
      ))}
    </div>
  );
}

interface ErrorNoteProps {
  message?: string;
  onRetry?: () => void;
}

/** Renders nothing without a message. */
export function ErrorNote({ message, onRetry }: ErrorNoteProps) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-danger bg-danger/5 px-4 py-3 text-sm text-danger"
    >
      {message}
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className="rounded-lg border border-dashed border-border px-6 py-12 text-center">
      <p className="font-medium">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
