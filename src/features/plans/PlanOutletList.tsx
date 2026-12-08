import { Plus } from "lucide-react";
import type { PlanOutlet } from "../../domain/model";
import type { OutletKind } from "../../domain/planOutlets";
import { t } from "../../i18n";
import { OutletSymbol, outletCaption } from "./PlanOutletMark";

const sections: { kind: OutletKind; title: string; hint: string; add: string; empty: string }[] = [
  {
    kind: "power",
    title: "Prises électriques",
    hint: "Cliquez +, puis le long d’un mur : la prise s’y colle.",
    add: "Poser une prise électrique",
    empty: "Aucune prise électrique sur ce plan.",
  },
  {
    kind: "network",
    title: "Prises réseau",
    hint: "Cliquez +, puis le long d’un mur : la prise s’y colle.",
    add: "Poser une prise réseau",
    empty: "Aucune prise réseau sur ce plan.",
  },
];

/**
 * The wall outlets of the active plan in the side panel, under the access points: one section per
 * kind, whose + button puts outlets with a click along a wall (pressed again, it stops), and whose
 * rows open an outlet's settings.
 */
export function PlanOutletList({
  outlets,
  placing,
  readOnly,
  selectedId,
  onPlace,
  onSelect,
}: {
  outlets: PlanOutlet[];
  /** The kind being put on the plan, if any. */
  placing?: OutletKind;
  readOnly: boolean;
  selectedId: string;
  onPlace: (kind: OutletKind) => void;
  onSelect: (id: string) => void;
}) {
  return (
    <>
      {sections.map((section) => {
        const own = outlets.filter((outlet) => outlet.kind === section.kind);
        return (
          <div key={section.kind}>
            <div className="plan-side-section plan-side-section-heading">
              <span>
                <strong>{t(section.title)}</strong>
                <small>{t(section.hint)}</small>
              </span>
              <button
                type="button"
                className={`icon-button ${placing === section.kind ? "active" : ""}`}
                disabled={readOnly}
                aria-label={t(section.add)}
                aria-pressed={placing === section.kind}
                title={t(section.add)}
                onClick={() => onPlace(section.kind)}
              >
                <Plus size={16} />
              </button>
            </div>
            <div className="space-inventory plan-inventory">
              {own.map((outlet) => (
                <button
                  key={outlet.id}
                  type="button"
                  className={`inventory-device plan-inventory-device plan-outlet-row plan-outlet is-${outlet.kind} ${outlet.ups ? "is-ups" : ""} ${selectedId === outlet.id ? "is-selected" : ""}`}
                  aria-pressed={selectedId === outlet.id}
                  onClick={() => onSelect(outlet.id)}
                >
                  <span className="plan-outlet-row-symbol" aria-hidden="true">
                    <OutletSymbol kind={outlet.kind} />
                  </span>
                  <span className="inventory-copy">
                    <strong>{outletCaption(outlet) || "—"}</strong>
                    <small>{outlet.kind === "power" ? t(outlet.ups ? "Prise électrique ondulée" : "Prise électrique") : t("Prise réseau")}</small>
                  </span>
                </button>
              ))}
              {!own.length && <p className="space-empty">{t(section.empty)}</p>}
            </div>
          </div>
        );
      })}
    </>
  );
}
