import { currentVersion } from "@/features/documents/versions";
import type { UserDocument } from "@/types/api";

interface DocumentPickerProps {
  documents: UserDocument[];
  selected: string[];
  disabled?: boolean;
  onChange: (selected: string[]) => void;
}

export function DocumentPicker({ documents, selected, disabled, onChange }: DocumentPickerProps) {
  function toggle(id: string, checked: boolean) {
    onChange(checked ? [...selected, id] : selected.filter((item) => item !== id));
  }

  return (
    <fieldset disabled={disabled}>
      <legend className="sr-only">Documents to search</legend>
      <ul className="space-y-1">
        {documents.map((document) => {
          const ready = currentVersion(document) !== undefined;
          const checked = selected.includes(document.id);
          return (
            <li key={document.id}>
              <label className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-background has-disabled:cursor-default has-disabled:opacity-60">
                <input
                  type="checkbox"
                  checked={checked}
                  // A selected document can always be removed.
                  disabled={!ready && !checked}
                  onChange={(event) => toggle(document.id, event.target.checked)}
                  className="size-4 shrink-0 accent-accent"
                />
                <span className="min-w-0 wrap-anywhere">
                  {document.title}
                  {!ready && <span className="text-sm text-muted"> (not ready yet)</span>}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
