import { useEffect, useId, useState } from "react";
import { Plus } from "lucide-react";
import { t } from "../../../i18n";
import type { DevicePanelProps } from "./types";

const NOTES_MAX_LENGTH = 300;
/** Characters left from which the counter turns orange. */
const NEAR_LIMIT = 30;

/**
 * Device notes, limited to 300 characters (a longer paste is cut by the field). A discreet counter
 * shows while editing; notes saved before the limit stay readable and can only be shortened.
 * Without a note the field folds into one "Ajouter une note" line, so it takes no room.
 */
export function DeviceNotes({ d, update }: Pick<DevicePanelProps, "d" | "update">) {
  const value = [d.notes, d.extra].filter(Boolean).join("\n\n");
  const [draft, setDraft] = useState(value);
  const [editing, setEditing] = useState(false);
  // Opened by hand on a device with no note; another device starts folded again.
  const [opened, setOpened] = useState(false);
  const id = useId();
  useEffect(() => setDraft(value), [value]);
  useEffect(() => setOpened(false), [d.id]);
  const length = draft.length;
  const level = length >= NOTES_MAX_LENGTH ? "is-full" : length >= NOTES_MAX_LENGTH - NEAR_LIMIT ? "is-near" : "";
  if (!value && !opened)
    return (
      <button type="button" className="notes-add" onClick={() => setOpened(true)}>
        <Plus size={14} aria-hidden="true" />
        {t("Ajouter une note")}
      </button>
    );
  return (
    <label className="field notes-field">
      <span>{t("Notes")}</span>
      <textarea
        rows={3}
        // Opened from "Ajouter une note": ready to type.
        autoFocus={!value}
        aria-label={t("Notes")}
        aria-describedby={editing ? `${id}-count` : undefined}
        maxLength={NOTES_MAX_LENGTH}
        value={draft}
        onFocus={() => setEditing(true)}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          setEditing(false);
          if (draft !== value) update({ notes: draft, extra: "" });
          // Left empty: folded again.
          if (!draft.trim()) setOpened(false);
        }}
      />
      {editing && (
        <small id={`${id}-count`} className={`notes-counter ${level}`}>
          {length}/{NOTES_MAX_LENGTH}
          <span className="sr-only"> {t("caractères")}</span>
        </small>
      )}
    </label>
  );
}
