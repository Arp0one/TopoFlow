import { useEffect, useRef } from "react";
import { cableTypeLabel, dacHint, physicalCableColor } from "../../domain/cables";
import type { PhysicalLink } from "../../domain/model";
import { t } from "../../i18n";
import { useIsDarkTheme } from "../../shared/ui/useDarkTheme";

/** Small menu under the second port: the cable types both ports accept. */
export function CableChoice({
  anchor,
  options,
  onPick,
  onCancel,
}: {
  anchor: DOMRect;
  options: PhysicalLink["cableType"][];
  onPick: (type: PhysicalLink["cableType"]) => void;
  onCancel: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const cancel = useRef(onCancel);
  cancel.current = onCancel;
  useEffect(() => {
    menu.current?.querySelector("button")?.focus();
    const outside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) cancel.current();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancel.current();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const dark = useIsDarkTheme();
  const left = Math.min(anchor.left, window.innerWidth - 200);
  const top = anchor.bottom + 6 + 160 > window.innerHeight ? anchor.top - 6 - 34 * options.length - 34 : anchor.bottom + 6;
  return (
    <div ref={menu} className="cable-choice" role="menu" aria-label={t("Type de câble")} style={{ left, top }}>
      <span className="cable-choice-title">{t("Type de câble")}</span>
      {options.map((type) => (
        <button key={type} type="button" role="menuitem" title={type === "DAC / Twinax" ? t(dacHint) : undefined} onClick={() => onPick(type)}>
          <i style={{ background: physicalCableColor(type, dark) }} aria-hidden="true" />
          {t(cableTypeLabel(type))}
        </button>
      ))}
    </div>
  );
}
