import { Suspense, type ReactNode } from "react";

import { AppNav } from "@/components/layout/app-nav";
import { Logo } from "@/components/layout/logo";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { AuthProvider } from "@/features/auth/auth-provider";

/** Pages that need a signed-in user. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <aside className="border-b border-border bg-surface px-5 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0 lg:px-4">
        <div className="flex h-14 items-center lg:h-20 lg:px-3">
          <Logo href="/dashboard" />
        </div>
        <ButtonLink href="/chat/new" className="mb-5 hidden! lg:inline-flex!">
          <Icon name="plus" />
          New chat
        </ButtonLink>
        {/* The current path is not known when dynamic pages are prerendered. */}
        <Suspense>
          <AppNav />
        </Suspense>
      </aside>
      {/* Leaves room for the navigation bar at the bottom of narrow screens. */}
      <div className="flex min-w-0 flex-1 flex-col pb-16 lg:pb-0">
        <AuthProvider>{children}</AuthProvider>
      </div>
    </div>
  );
}
