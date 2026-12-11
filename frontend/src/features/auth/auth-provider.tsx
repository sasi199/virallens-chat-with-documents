"use client";

import { createContext, useContext, type ReactNode } from "react";

import { ErrorNote, Loading } from "@/components/ui/feedback";
import { useResource } from "@/hooks/use-resource";
import { getCurrentUser } from "@/services/auth.service";
import type { User } from "@/types/api";

const UserContext = createContext<User | null>(null);

/** The signed-in user. Only works inside AuthProvider. */
export function useUser(): User {
  const user = useContext(UserContext);
  if (!user) throw new Error("useUser must be used inside AuthProvider");
  return user;
}

/**
 * Shows its children only to a signed-in user. The API client sends everyone else to the login
 * page. This is for convenience: the API itself protects the data.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { data: user, error, reload } = useResource(getCurrentUser);

  if (user) return <UserContext value={user}>{children}</UserContext>;
  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8">
      {error ? <ErrorNote message={error} onRetry={reload} /> : <Loading />}
    </div>
  );
}
