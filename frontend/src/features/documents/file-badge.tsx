/** The kind of file, from its name. */
export function FileBadge({ fileName }: { fileName: string }) {
  const extension = fileName.split(".").pop()?.toUpperCase();
  return (
    <span
      aria-hidden
      className="grid h-12 w-10 shrink-0 place-items-center rounded-sm rounded-tr-xl border border-border bg-background text-[0.65rem] font-semibold text-muted"
    >
      {extension}
    </span>
  );
}
