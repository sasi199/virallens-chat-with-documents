"use client";

import { useState } from "react";

import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorNote } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { useUser } from "@/features/auth/auth-provider";
import { errorMessage } from "@/lib/api/api-error";
import { formatDate } from "@/lib/format";
import { logout } from "@/services/auth.service";

export function Profile() {
  const user = useUser();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function signOut() {
    setBusy(true);
    setError(undefined);
    try {
      await logout();
      // A full page load discards everything this user could see.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    } catch (reason) {
      setError(errorMessage(reason));
      setBusy(false);
    }
  }

  const details = [
    ["Name", user.name ?? "–"],
    ["Email", user.email],
    ["Member since", formatDate(user.createdAt)],
  ];

  return (
    <Page title="Profile">
      <Card className="max-w-lg">
        <div
          aria-hidden
          className="mb-5 grid size-16 place-items-center rounded-full bg-accent-soft text-2xl font-semibold text-accent"
        >
          {(user.name ?? user.email).charAt(0).toUpperCase()}
        </div>
        <dl className="space-y-4">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 space-y-3 border-t border-border pt-5">
          <ErrorNote message={error} />
          <Button variant="secondary" onClick={() => void signOut()} disabled={busy}>
            <Icon name="logout" className="size-4" />
            {busy ? "Logging out…" : "Log out"}
          </Button>
          <p className="text-sm text-muted">This logs you out on all your devices.</p>
        </div>
      </Card>
    </Page>
  );
}
