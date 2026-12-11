"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ApiError } from "@/lib/api/api-error";
import { getHealth } from "@/services/health.service";

type Status =
  | { state: "loading" }
  | { state: "online"; environment: string }
  | { state: "offline"; message: string };

export function ApiStatus() {
  const [status, setStatus] = useState<Status>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getHealth(controller.signal)
      .then(({ environment }) => setStatus({ state: "online", environment }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setStatus({
          state: "offline",
          message: error instanceof ApiError ? error.message : "Unexpected error",
        });
      });

    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setStatus({ state: "loading" });
    setAttempt((current) => current + 1);
  }

  return (
    <Card className="flex items-center justify-between gap-4">
      <div aria-live="polite">
        <h2 className="font-medium">Backend status</h2>
        <p className="text-sm text-muted">
          {status.state === "loading" && "Checking connection…"}
          {status.state === "online" && `Connected (${status.environment})`}
          {status.state === "offline" && status.message}
        </p>
      </div>
      <Button variant="secondary" onClick={retry} disabled={status.state === "loading"}>
        Check again
      </Button>
    </Card>
  );
}
