import { useEffect, useRef, useState, type ReactNode } from "react";
import { t } from "../../i18n";

/**
 * A toolbar button opening a small menu above it (a <details>): « Plus d'actions » of the
 * diagram, « Affichage » of the floor plans. A click outside, Escape or focus leaving it closes it.
 */
export function ToolMenu({
  label,
  icon,
  children,
  active = false,
  className = "",
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
  active?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  // A click outside closes the menu; a button inside that becomes disabled must not.
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as globalThis.Node)) ref.current.open = false;
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);
  return (
    // <details> is interactive; the rule does not know its toggle and focus events.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <details
      ref={ref}
      className={`tool-menu ${active ? "has-active" : ""} ${className}`}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      onBlur={(event) => {
        // Keyboard focus leaving the menu closes it; focus lost to nothing (disabled button) does not.
        const next = event.relatedTarget as globalThis.Node | null;
        if (next && !event.currentTarget.contains(next)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.currentTarget.open = false;
      }}
    >
      <summary title={t(label)} aria-label={t(label)}>
        {icon}
      </summary>
      <div className="tool-menu-content">{children}</div>
    </details>
  );
}
