import type { ProcessingStatus } from "@/types/api";

import { isBusy } from "./versions";

const statuses: Record<ProcessingStatus, { label: string; style: string }> = {
  PENDING: { label: "Waiting", style: "text-warning" },
  PROCESSING: { label: "Processing", style: "text-warning" },
  READY: { label: "Ready", style: "text-accent" },
  FAILED: { label: "Failed", style: "text-danger" },
};

export function StatusBadge({ status }: { status: ProcessingStatus }) {
  const { label, style } = statuses[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-current px-2.5 py-0.5 text-xs font-medium ${style}`}
    >
      <span
        aria-hidden
        className={`size-1.5 rounded-full bg-current ${isBusy(status) ? "animate-pulse" : ""}`}
      />
      {label}
    </span>
  );
}
