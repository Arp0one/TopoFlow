import { useEffect, useRef, useState } from "react";

/**
 * A table cell edited in place. It commits on blur or Enter, like the inspector fields, so typing
 * does not flood the undo history. `accept` returns the value to store, or undefined to refuse
 * it: the cell then stays marked until it is corrected or Escape brings the stored value back.
 */
export function Cell({
  value,
  label,
  disabled,
  onCommit,
  accept = (text) => text,
  placeholder,
  maxLength = 120,
  className = "",
  title,
}: {
  value: string;
  label: string;
  disabled: boolean;
  onCommit: (value: string) => void;
  accept?: (text: string) => string | undefined;
  placeholder?: string;
  maxLength?: number;
  className?: string;
  title?: string;
}) {
  const [draft, setDraft] = useState(value);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setDraft(value);
    setInvalid(false);
  }, [value]);
  // Escape blurs the field to leave it: that blur must not store what was typed.
  const cancelled = useRef(false);
  const commit = () => {
    if (cancelled.current) {
      cancelled.current = false;
      return;
    }
    const next = accept(draft.trim());
    setInvalid(next === undefined);
    if (next === undefined) return;
    setDraft(next);
    if (next !== value) onCommit(next);
  };
  return (
    <input
      className={`addressing-input ${className}`}
      aria-label={label}
      title={title}
      aria-invalid={invalid || undefined}
      maxLength={maxLength}
      spellCheck={false}
      placeholder={placeholder}
      value={draft}
      disabled={disabled}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          cancelled.current = true;
          setDraft(value);
          setInvalid(false);
          event.currentTarget.blur();
        }
      }}
    />
  );
}
