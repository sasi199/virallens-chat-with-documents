"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon } from "@/components/ui/icon";

const links = [
  { href: "/dashboard", label: "Dashboard", icon: "home" },
  { href: "/documents", label: "Documents", icon: "file" },
  { href: "/chat", label: "Chat", icon: "chat" },
  { href: "/profile", label: "Profile", icon: "user" },
] as const;

/** A column in the sidebar on wide screens, a bar at the bottom on narrow ones. */
export function AppNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 flex border-t border-border bg-surface lg:static lg:flex-col lg:gap-1 lg:border-0"
    >
      {links.map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname.startsWith(href) ? "page" : undefined}
          className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs text-muted transition hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent aria-[current]:font-medium aria-[current]:text-accent lg:h-11 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:rounded-md lg:px-3 lg:text-sm lg:hover:bg-background lg:aria-[current]:bg-accent-soft"
        >
          <Icon name={icon} />
          {label}
        </Link>
      ))}
    </nav>
  );
}
