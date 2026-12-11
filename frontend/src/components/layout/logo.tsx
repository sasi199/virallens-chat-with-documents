import Link from "next/link";

export function Logo({ href }: { href: "/" | "/dashboard" }) {
  return (
    <Link href={href} className="text-xl font-semibold tracking-tight">
      Viral<span className="rounded-sm bg-highlight px-0.5">Lens</span>
    </Link>
  );
}
