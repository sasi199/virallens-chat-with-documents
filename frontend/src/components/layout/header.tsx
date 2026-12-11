import type { ReactNode } from "react";

import { Logo } from "./logo";

/** Top bar of the public pages. */
export function Header({ children }: { children?: ReactNode }) {
  return (
    <header className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-4 px-5">
      <Logo href="/" />
      {children}
    </header>
  );
}
