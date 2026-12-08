import { useEffect, useId, useState } from "react";
import { t } from "../../i18n";
import { formatIpMask, parseIpMask } from "../../domain/addressing";

/**
 * One "IP / mask" input ("192.168.1.1/24") for the inspector and the addressing table. It commits
 * on blur or Enter; an invalid value stays in the field with a message and is not saved.
 */
export function IpMaskInput({
  ip,
  mask,
  label,
  disabled = false,
  flagged = false,
  className,
  placeholder = "192.168.1.10/24",
  onCommit,
}: {
  ip: string;
  mask: string;
  label: string;
  disabled?: boolean;
  /** Marked invalid from outside (addressing checks), in addition to the format check. */
  flagged?: boolean;
  className?: string;
  /** An example shown in an empty field; the addressing table shows none. */
  placeholder?: string;
  onCommit: (value: { ip: string; mask: string }) => void;
}) {
  const value = formatIpMask(ip, mask);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState(false);
  const errorId = useId();
  useEffect(() => {
    setDraft(value);
    setError(false);
  }, [value]);
  const commit = () => {
    if (draft.trim() === value) {
      setError(false);
      return;
    }
    const parsed = parseIpMask(draft);
    if (!parsed) {
      setError(true);
      return;
    }
    setError(false);
    onCommit(parsed);
  };
  return (
    <>
      <input
        className={className}
        aria-label={label}
        aria-invalid={error || flagged || undefined}
        aria-describedby={error ? errorId : undefined}
        title={error ? t("Format attendu : 192.168.1.10/24") : undefined}
        inputMode="decimal"
        maxLength={40}
        spellCheck={false}
        placeholder={placeholder}
        value={draft}
        disabled={disabled}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            setDraft(value);
            setError(false);
          }
        }}
      />
      {error && (
        <span id={errorId} className="ip-mask-error" role="alert">
          {t("Format attendu : 192.168.1.10/24")}
        </span>
      )}
    </>
  );
}
